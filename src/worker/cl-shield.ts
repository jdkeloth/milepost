// TypeScript wrapper for Chee Loong CyberShield Edge inside Milepost Worker
const MERIDIAN_ORIGIN = "https://clappstudios-meridian.clappstudio.workers.dev";
const POLICY_CACHE_TTL_MS = 45_000;
const RATE_WINDOW_MS = 60_000;

export interface ShieldPolicy {
  policyVersion: number;
  defconLevel: "normal" | "elevated" | "lockdown";
  lockdownEnabled: boolean;
  readOnlyMode: boolean;
  lockdownMessage: string;
  wafMode: "enforce" | "monitor";
  rateLimitRpm: number;
  blockAiScrapers: boolean;
  blockExploitProbes: boolean;
  blockedFeatures: string[];
  blocklist: {
    countries: string[];
    asns: string[];
    ipHashes: string[];
    uaPatterns: string[];
    pathPatterns: string[];
  };
}

interface ShieldOptions {
  appKey: string;
  ingestKey: string;
  csp: string;
  maxBodyBytes?: number;
}

const policyCache = new Map<string, { fetchedAt: number; policy: ShieldPolicy }>();
const rateBuckets = new Map<string, { windowStart: number; count: number }>();

const EXPLOIT_PATH_PATTERNS = [
  /(?:^|\/)\.(?:env|git|svn|hg|htaccess|htpasswd|DS_Store|aws|ssh|npmrc|dockerenv)(?:$|\/|\.)/i,
  /(?:^|\/)(?:wp-admin|wp-login\.php|wp-config\.php|xmlrpc\.php|phpmyadmin|pma|adminer|cgi-bin|server-status|actuator\/env|phpinfo\.php)(?:$|\/)/i,
  /(?:\.\.%2f|\.\.%5c|%2e%2e\/|\.\.\/|\.\.\\)/i,
  /(?:\/etc\/passwd|\/proc\/self\/environ|\/windows\/win\.ini)/i,
];

const INJECTION_PATTERNS: Array<{ type: string; severity: string; rx: RegExp }> = [
  { type: "sqli", severity: "high", rx: /(?:\bunion\b[\s/+*]+\bselect\b|\bselect\b[\s/+*]+.+?\bfrom\b|\bdrop\b[\s/+*]+\btable\b|'\s*(?:or|and)\s*['"]?\d+['"]?\s*=\s*['"]?\d+|\bsleep\s*\(\s*\d+\s*\)|\bbenchmark\s*\()/i },
  { type: "xss", severity: "high", rx: /(?:<\s*script\b|javascript\s*:|on(?:error|load|mouseover|focus)\s*=|<\s*iframe\b[^>]*srcdoc)/i },
  { type: "jndi_rce", severity: "critical", rx: /\$\{(?:jndi|env|sys|java|lower|upper):/i },
  { type: "proto_pollution", severity: "high", rx: /(?:__proto__|constructor\s*\[?\s*["']?prototype|Object\.prototype)/i },
  { type: "cmd_injection", severity: "critical", rx: /(?:;\s*(?:cat|wget|curl|sh|bash|nc|python|perl)\s+|\|\s*(?:cat|sh|bash)\b|`[^`]{2,40}`)/i },
];

const SCANNER_UA_PATTERN =
  /\b(sqlmap|nikto|nuclei|acunetix|netsparker|wpscan|dirbuster|gobuster|ffuf|zgrab|masscan|nessus|openvas|hydra|metasploit|burpsuite|w3af|havij|commix|jaeles|dalfox)\b/i;

const AI_SCRAPER_UA_PATTERN =
  /\b(GPTBot|ClaudeBot|CCBot|Bytespider|Google-Extended|Applebot-Extended|PerplexityBot|Amazonbot|Meta-ExternalAgent|anthropic-ai|Omgilibot|Diffbot|Scrapy|HeadlessChrome|PhantomJS|SlimerJS|Playwright|Puppeteer|Selenium|WebDriver|python-requests|python-urllib|aiohttp|Go-http-client|libwww-perl|HTTrack|MJ12bot|AhrefsBot|SemrushBot|DotBot|DataForSeoBot)\b/i;

const DEFAULT_POLICY: ShieldPolicy = {
  policyVersion: 0,
  defconLevel: "normal",
  lockdownEnabled: false,
  readOnlyMode: false,
  lockdownMessage: "Security protection check in progress. Please try again shortly.",
  wafMode: "enforce",
  rateLimitRpm: 120,
  blockAiScrapers: false,
  blockExploitProbes: true,
  blockedFeatures: [],
  blocklist: { countries: [], asns: [], ipHashes: [], uaPatterns: [], pathPatterns: [] },
};

function quickHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

function getClientPrefix(request: Request): string {
  const raw = request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "edge";
  const ip = raw.split(",")[0].trim();
  return ip.includes(":") ? ip.split(":").slice(0, 3).join(":") : ip.split(".").slice(0, 3).join(".");
}

function decodeSafe(str: string): string {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

async function fetchCentralPolicy(appKey: string, meridian?: Fetcher): Promise<ShieldPolicy> {
  const now = Date.now();
  const cached = policyCache.get(appKey);
  if (cached && now - cached.fetchedAt < POLICY_CACHE_TTL_MS) {
    return cached.policy;
  }
  const req = new Request(`${MERIDIAN_ORIGIN}/api/v1/shield/policy?app=${encodeURIComponent(appKey)}`, {
    method: "GET",
    headers: { Accept: "application/json", "User-Agent": `CLCyberShieldEdge/1.0 (${appKey})` },
  });
  try {
    const res = meridian ? await meridian.fetch(req) : await fetch(req, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data = (await res.json()) as ShieldPolicy & { schema?: string };
      if (data && data.schema === "cl-cybershield/v1") {
        policyCache.set(appKey, { fetchedAt: now, policy: data });
        return data;
      }
    }
  } catch {
    // Fail open cleanly to cached or default policy
  }
  return cached?.policy ?? DEFAULT_POLICY;
}

function reportIncident(
  request: Request,
  meridian: Fetcher | undefined,
  ctx: { waitUntil(promise: Promise<unknown>): void } | undefined,
  info: {
    appKey: string;
    ingestKey: string;
    severity: string;
    threatType: string;
    actionTaken: string;
    evidence: string;
    matchedRuleValue?: string | null;
  }
): void {
  try {
    const url = new URL(request.url);
    const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
    const clientHash = quickHashHex(`${info.appKey}|${getClientPrefix(request)}`);
    const req = new Request(`${MERIDIAN_ORIGIN}/api/v1/shield/report`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CL-Shield-Internal": "1",
        "X-Meridian-Key": info.ingestKey,
      },
      body: JSON.stringify({
        appKey: info.appKey,
        platform: "web",
        severity: info.severity,
        threatType: info.threatType,
        actionTaken: info.actionTaken,
        routePath: url.pathname.slice(0, 120),
        countryCode: typeof cf.country === "string" ? cf.country : request.headers.get("CF-IPCountry"),
        colo: typeof cf.colo === "string" ? cf.colo : "EDGE",
        asnOrg: typeof cf.asOrganization === "string" ? cf.asOrganization : null,
        clientHash,
        evidence: info.evidence.slice(0, 240),
        matchedRuleValue: info.matchedRuleValue ?? null,
      }),
    });
    const p = meridian ? meridian.fetch(req) : fetch(req);
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(p.catch(() => {}));
    } else {
      void p.catch(() => {});
    }
  } catch {
    // Non-blocking
  }
}

function checkRateLimit(bucketKey: string, limitRpm: number): { exceeded: boolean; count: number } {
  const now = Date.now();
  if (rateBuckets.size > 4000) {
    for (const [k, v] of rateBuckets) {
      if (now - v.windowStart > RATE_WINDOW_MS) rateBuckets.delete(k);
    }
  }
  const cur = rateBuckets.get(bucketKey);
  if (!cur || now - cur.windowStart >= RATE_WINDOW_MS) {
    rateBuckets.set(bucketKey, { windowStart: now, count: 1 });
    return { exceeded: false, count: 1 };
  }
  cur.count += 1;
  return { exceeded: cur.count > limitRpm, count: cur.count };
}

function buildBlockedResponse(
  status: number,
  message: string,
  securityHeaders: Record<string, string>,
  isApi: boolean
): Response {
  if (isApi) {
    return new Response(JSON.stringify({ ok: false, error: message, shield: "cl-cybershield" }), {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...securityHeaders },
    });
  }
  const safeMsg = message.replace(/</g, "&lt;");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Chee Loong CyberShield</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#FAF7F2;color:#171614;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:24px}.card{max-width:480px;background:#fff;border:1px solid #DDD6C8;border-top:3px solid #1B4D3E;border-radius:8px;padding:28px 30px;box-shadow:0 12px 32px rgba(23,22,20,.06)}h1{margin:0 0 10px;font-size:22px;font-weight:600}p{margin:0;color:#5C5850;font-size:14px;line-height:1.6}.meta{margin-top:16px;font-size:11px;font-family:ui-monospace,monospace;color:#8B867C}</style></head><body><div class="card"><h1>Protected by Chee Loong CyberShield</h1><p>${safeMsg}</p><div class="meta">HTTP ${status} · Chee Loong App Studios Zero-Trust Edge</div></div></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...securityHeaders },
  });
}

export async function inspectMilepostShield(
  request: Request,
  meridian: Fetcher | undefined,
  ctx: { waitUntil(promise: Promise<unknown>): void } | undefined,
  options: ShieldOptions
): Promise<{ blockedResponse: Response | null; securityHeaders: Record<string, string>; policy: ShieldPolicy }> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const ua = request.headers.get("User-Agent") || "";
  const isApi = pathname.startsWith("/api/");
  const isInternalProbe = /CLMeridianEdgeProbe|CLCyberShieldAuditor|CLMeridianDiscovery/i.test(ua);

  const policy = await fetchCentralPolicy(options.appKey, meridian);
  const securityHeaders: Record<string, string> = {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "Content-Security-Policy": options.csp,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    "Permissions-Policy": "geolocation=(), camera=(), microphone=(), payment=(), usb=()",
    "X-CL-Shield": `active; app=${options.appKey}; defcon=${policy.defconLevel}; v=${policy.policyVersion}`,
  };

  if (pathname === "/.well-known/security.txt" && method === "GET") {
    const txt = [
      "Contact: mailto:jdkeloth@gmail.com",
      "Preferred-Languages: en",
      `Canonical: ${url.origin}/.well-known/security.txt`,
      "Policy: https://chee-loong-studios.clappstudio.workers.dev",
      "Expires: 2028-12-31T23:59:59.000Z",
    ].join("\n") + "\n";
    return {
      blockedResponse: new Response(txt, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400", ...securityHeaders },
      }),
      securityHeaders,
      policy,
    };
  }

  if (isInternalProbe && (pathname === "/" || pathname === "/api/health" || pathname === "/.well-known/meridian-app.json")) {
    return { blockedResponse: null, securityHeaders, policy };
  }

  const enforce = policy.wafMode !== "monitor";

  if (policy.blockExploitProbes !== false) {
    for (const rx of EXPLOIT_PATH_PATTERNS) {
      if (rx.test(pathname) || rx.test(decodeSafe(pathname))) {
        if (!isInternalProbe) {
          reportIncident(request, meridian, ctx, {
            appKey: options.appKey,
            ingestKey: options.ingestKey,
            severity: "high",
            threatType: "path_traversal",
            actionTaken: enforce ? "blocked" : "logged",
            evidence: `Exploit path probe: ${pathname.slice(0, 90)}`,
          });
        }
        if (enforce) {
          return {
            blockedResponse: buildBlockedResponse(403, "Access denied by Chee Loong CyberShield.", securityHeaders, isApi),
            securityHeaders,
            policy,
          };
        }
      }
    }
  }

  if (isInternalProbe) {
    return { blockedResponse: null, securityHeaders, policy };
  }

  const isRecoveryPath =
    pathname.includes("/creator") ||
    pathname.includes("/admin") ||
    pathname === "/api/health" ||
    pathname === "/api/maintenance";
  if (policy.lockdownEnabled && !isRecoveryPath) {
    reportIncident(request, meridian, ctx, {
      appKey: options.appKey,
      ingestKey: options.ingestKey,
      severity: "medium",
      threatType: "lockdown_blocked",
      actionTaken: "blocked",
      evidence: `Halted by DEFCON=${policy.defconLevel}`,
    });
    return {
      blockedResponse: buildBlockedResponse(503, policy.lockdownMessage, securityHeaders, isApi),
      securityHeaders,
      policy,
    };
  }

  if (policy.readOnlyMode && isApi && !isRecoveryPath && ["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    return {
      blockedResponse: buildBlockedResponse(503, "Protected Read-Only mode active during security checks.", securityHeaders, true),
      securityHeaders,
      policy,
    };
  }

  const cf = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
  const country = String(cf.country || request.headers.get("CF-IPCountry") || "").toUpperCase();
  const asnOrg = String(cf.asOrganization || "");
  const clientHash = quickHashHex(`${options.appKey}|${getClientPrefix(request)}`);
  const bl = policy.blocklist;

  let matchedBlock: { type: string; value: string; evidence: string } | null = null;
  if (country && bl.countries.includes(country)) {
    matchedBlock = { type: "blocklist_country", value: country, evidence: `Blocked country ${country}` };
  } else if (asnOrg && bl.asns.some((a) => a && asnOrg.toLowerCase().includes(a.toLowerCase()))) {
    const val = bl.asns.find((a) => a && asnOrg.toLowerCase().includes(a.toLowerCase())) || asnOrg;
    matchedBlock = { type: "blocklist_asn", value: val, evidence: `Blocked ASN ${asnOrg}` };
  } else if (bl.ipHashes.includes(clientHash)) {
    matchedBlock = { type: "blocklist_hash", value: clientHash, evidence: `Blocked client hash ${clientHash}` };
  } else if (ua && bl.uaPatterns.some((p) => p && ua.toLowerCase().includes(p.toLowerCase()))) {
    const val = bl.uaPatterns.find((p) => p && ua.toLowerCase().includes(p.toLowerCase())) || ua;
    matchedBlock = { type: "blocklist_ua", value: val, evidence: `Blocked UA pattern ${val}` };
  } else if (bl.pathPatterns.some((p) => p && pathname.toLowerCase().includes(p.toLowerCase()))) {
    const val = bl.pathPatterns.find((p) => p && pathname.toLowerCase().includes(p.toLowerCase())) || pathname;
    matchedBlock = { type: "blocklist_path", value: val, evidence: `Blocked path pattern ${val}` };
  }

  if (matchedBlock) {
    reportIncident(request, meridian, ctx, {
      appKey: options.appKey,
      ingestKey: options.ingestKey,
      severity: "high",
      threatType: matchedBlock.type,
      actionTaken: enforce ? "blocked" : "logged",
      evidence: matchedBlock.evidence,
      matchedRuleValue: matchedBlock.value,
    });
    if (enforce) {
      return {
        blockedResponse: buildBlockedResponse(403, "Request denied by studio security policy.", securityHeaders, isApi),
        securityHeaders,
        policy,
      };
    }
  }

  if (SCANNER_UA_PATTERN.test(ua)) {
    reportIncident(request, meridian, ctx, {
      appKey: options.appKey,
      ingestKey: options.ingestKey,
      severity: "high",
      threatType: "scanner_probe",
      actionTaken: enforce ? "blocked" : "logged",
      evidence: `Blocked scanner UA: ${ua.slice(0, 80)}`,
    });
    if (enforce) {
      return {
        blockedResponse: buildBlockedResponse(403, "Automated security scanners are blocked.", securityHeaders, isApi),
        securityHeaders,
        policy,
      };
    }
  }

  const isAutomationWebhook = pathname.startsWith("/api/sync/webhook/");
  if (policy.blockAiScrapers && !isAutomationWebhook && AI_SCRAPER_UA_PATTERN.test(ua)) {
    reportIncident(request, meridian, ctx, {
      appKey: options.appKey,
      ingestKey: options.ingestKey,
      severity: "medium",
      threatType: "bot_blocked",
      actionTaken: enforce ? "blocked" : "logged",
      evidence: `Blocked automated bot/scraper UA: ${ua.slice(0, 80)}`,
    });
    if (enforce) {
      return {
        blockedResponse: buildBlockedResponse(403, "Automated bot traffic is blocked by Chee Loong Aegis Command.", securityHeaders, isApi),
        securityHeaders,
        policy,
      };
    }
  }

  const maxBytes = options.maxBodyBytes ?? 6 * 1024 * 1024;
  const contentLen = parseInt(request.headers.get("Content-Length") || "0", 10);
  if (contentLen > maxBytes) {
    reportIncident(request, meridian, ctx, {
      appKey: options.appKey,
      ingestKey: options.ingestKey,
      severity: "medium",
      threatType: "oversize_payload",
      actionTaken: "blocked",
      evidence: `Payload ${contentLen} exceeded ${maxBytes} bytes`,
    });
    return {
      blockedResponse: buildBlockedResponse(413, "Request payload exceeds security limit.", securityHeaders, isApi),
      securityHeaders,
      policy,
    };
  }

  const rawSearch = url.search ? decodeSafe(url.search) : "";
  if (rawSearch.length > 0) {
    for (const rule of INJECTION_PATTERNS) {
      if (rule.rx.test(rawSearch)) {
        reportIncident(request, meridian, ctx, {
          appKey: options.appKey,
          ingestKey: options.ingestKey,
          severity: rule.severity,
          threatType: rule.type,
          actionTaken: enforce ? "blocked" : "logged",
          evidence: `Matched ${rule.type} pattern in query string on ${pathname}`,
        });
        if (enforce) {
          return {
            blockedResponse: buildBlockedResponse(403, "Malicious request pattern blocked by CyberShield.", securityHeaders, isApi),
            securityHeaders,
            policy,
          };
        }
      }
    }
  }

  if (isApi && method !== "OPTIONS") {
    const isSens = /\/(assistant|sync|admin|creator|auth)/i.test(pathname);
    const rpm = isSens ? Math.max(15, Math.floor(policy.rateLimitRpm / 3)) : Math.max(30, policy.rateLimitRpm);
    const rl = checkRateLimit(`${options.appKey}:${isSens ? "sens" : "api"}:${clientHash}`, rpm);
    if (rl.exceeded) {
      reportIncident(request, meridian, ctx, {
        appKey: options.appKey,
        ingestKey: options.ingestKey,
        severity: "medium",
        threatType: "rate_limit",
        actionTaken: enforce ? "blocked" : "logged",
        evidence: `Rate limit ${rpm}/min exceeded (${rl.count} reqs) on ${pathname}`,
      });
      if (enforce) {
        return {
          blockedResponse: buildBlockedResponse(429, "Too many requests. Please slow down and try again shortly.", securityHeaders, true),
          securityHeaders,
          policy,
        };
      }
    }
  }

  return { blockedResponse: null, securityHeaders, policy };
}
