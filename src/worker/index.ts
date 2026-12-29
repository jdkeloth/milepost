import { Hono } from "hono";
import { z } from "zod";
import { mapIsoToCountryCode } from "../shared/countries.ts";
import { mountAutoSyncRoutes, parseLoyaltySignal } from "./auto-sync.ts";
import { inspectMilepostShield } from "./cl-shield.ts";

const SUPABASE_URL = "https://iwtnjpcoyciqoultrwrt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3jMZgputc1RwemlYaDNafQ_Y-OqrXYf";
const MERIDIAN_APP_KEY = "milepost";
const MERIDIAN_INGEST_KEY = "mrd_0PsqCbhPPT_jXMasSXmFrWSG";
const MERIDIAN_ORIGIN = "https://clappstudios-meridian.clappstudio.workers.dev";
const MILEPOST_CSP =
  "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' https://clappstudios-meridian.clappstudio.workers.dev https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; connect-src 'self' https://iwtnjpcoyciqoultrwrt.supabase.co https://*.supabase.co https://clappstudios-meridian.clappstudio.workers.dev https://www.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://googleads.g.doubleclick.net; frame-src 'self' https://accounts.google.com https://www.facebook.com https://m.facebook.com https://github.com https://www.googletagmanager.com; base-uri 'self'; form-action 'self' https://accounts.google.com https://www.facebook.com https://m.facebook.com https://github.com https://iwtnjpcoyciqoultrwrt.supabase.co; frame-ancestors 'none';";

const app = new Hono<{ Bindings: Env }>();

// Chee Loong CyberShield Edge Defense Middleware (WAF, Headers, Rate Limiting, DEFCON Lockdown)
app.use("*", async (c, next) => {
  const shield = await inspectMilepostShield(c.req.raw, c.env.MERIDIAN, c.executionCtx, {
    appKey: MERIDIAN_APP_KEY,
    ingestKey: MERIDIAN_INGEST_KEY,
    csp: MILEPOST_CSP,
    maxBodyBytes: 6 * 1024 * 1024,
  });
  if (shield.blockedResponse) {
    return shield.blockedResponse;
  }
  await next();
  for (const [k, v] of Object.entries(shield.securityHeaders)) {
    c.res.headers.set(k, v);
  }
});

async function buildMilepostMeridianManifest(): Promise<Record<string, unknown>> {
  const platforms = new Set<string>(["web", "ios", "ipados", "macos", "android", "harmonyos"]);
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/milepost_app_settings?id=eq.global&select=store_links`,
      { headers: { apikey: SUPABASE_PUBLISHABLE_KEY } }
    );
    if (res.ok) {
      const rows = (await res.json()) as Array<{ store_links?: Record<string, unknown> }>;
      const links = rows[0]?.store_links;
      if (links && typeof links === "object") {
        const appleStatus = String(links.appleStatus || "");
        const googleStatus = String(links.googlePlayStatus || "");
        const huaweiStatus = String(links.huaweiStatus || "");
        if (appleStatus === "live" || appleStatus === "testflight") platforms.add("ios");
        if (googleStatus === "live" || googleStatus === "beta") platforms.add("android");
        if (huaweiStatus === "live") platforms.add("harmonyos");
      }
    }
  } catch {
    // Default platforms above remain populated
  }

  return {
    schemaVersion: 1,
    appKey: MERIDIAN_APP_KEY,
    name: "Milepost",
    category: "Travel Rewards & Miles",
    description:
      "Universal global miles, credit & debit card rewards ledger across 12+ countries with PDPA-compliant auto-sync (yuu, ShopBack, Kris+, banks) across Web, Apple, Android & HarmonyOS.",
    primaryUrl: "https://milepost.clappstudio.workers.dev",
    workersUrl: "https://milepost.clappstudio.workers.dev",
    cfWorkerName: "milepost",
    accentColor: "#C85A32",
    platforms: Array.from(platforms),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Cryptographically verify that a Bearer JWT belongs to an active Milepost Creator Admin
 * by querying Supabase Auth + public.milepost_admins RLS with the caller's own token.
 * Requires zero service_role keys in Worker code.
 */
async function verifyCreatorBearer(authHeader: string | undefined): Promise<{ ok: boolean; email?: string; token?: string }> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return { ok: false };
  const token = authHeader.slice(7).trim();
  if (token.length < 20) return { ok: false };

  try {
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!userRes.ok) return { ok: false };
    const userObj = (await userRes.json()) as { email?: string };
    const email = (userObj?.email || "").trim().toLowerCase();
    if (!email) return { ok: false };

    const adminRes = await fetch(
      `${SUPABASE_URL}/rest/v1/milepost_admins?select=email&limit=1`,
      {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${token}`,
        },
      }
    );
    if (!adminRes.ok) return { ok: false };
    const rows = (await adminRes.json()) as Array<{ email?: string }>;
    if (Array.isArray(rows) && rows.length > 0) {
      return { ok: true, email, token };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}

// Structured JSON logging for Cloudflare Workers Observability
app.use("/api/*", async (c, next) => {
  const started = Date.now();
  await next();
  console.log(
    JSON.stringify({
      event: "api_request",
      method: c.req.method,
      path: new URL(c.req.url).pathname,
      status: c.res.status,
      durationMs: Date.now() - started,
    })
  );
});

app.onError((err, c) => {
  console.error(
    JSON.stringify({
      event: "unhandled_api_error",
      path: new URL(c.req.url).pathname,
      error: err instanceof Error ? err.message : String(err),
    })
  );
  return c.json({ error: "An unexpected server error occurred." }, 500);
});

// Health endpoint
app.get("/api/health", (c) => {
  return c.json({
    ok: true,
    service: "milepost",
    timestamp: new Date().toISOString(),
  });
});

// Meta / Facebook Platform User Data Deletion Instructions Page (Server-Rendered HTML — readable by Meta crawlers & users)
app.get("/data-deletion", (c) => {
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>User Data Deletion Instructions — Milepost by Chee Loong App Studios</title>
  <style>
    body{margin:0;background:#FAF7F2;color:#171614;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;line-height:1.65;padding:32px 18px}
    .wrap{max-width:740px;margin:0 auto;background:#FFFFFF;border:1px solid #E5DFD3;border-top:4px solid #1B6B5A;border-radius:8px;padding:32px 34px;box-shadow:0 12px 32px rgba(23,22,20,.06)}
    .kicker{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#1B6B5A;margin:0 0 8px}
    h1{margin:0 0 12px;font-size:28px;font-family:Georgia,serif;font-weight:600}
    h2{margin:24px 0 8px;font-size:18px;font-family:Georgia,serif;color:#171614}
    p,li{font-size:14px;color:#3A3833}
    ol,ul{padding-left:20px}
    .box{background:#F4F8F5;border:1px solid #CBE2D8;border-radius:6px;padding:14px 16px;margin:16px 0;font-size:13px;color:#234438}
    a{color:#1B6B5A;font-weight:600}
    .btn{display:inline-block;margin-top:16px;background:#171614;color:#FAF7F2;text-decoration:none;padding:10px 18px;border-radius:4px;font-size:13px;font-weight:600}
  </style>
</head>
<body>
  <main class="wrap">
    <p class="kicker">Chee Loong App Studios · Singapore PDPA 2012 &amp; Meta Platform Compliance</p>
    <h1>Milepost — User Data Deletion Instructions</h1>
    <p>Milepost (<strong>https://milepost.clappstudio.workers.dev</strong>) respects your privacy under the Singapore Personal Data Protection Act 2012 (PDPA) and Meta Platform Terms. If you signed into Milepost using <strong>Meta (Facebook)</strong>, <strong>Google</strong>, <strong>GitHub</strong>, or <strong>Email</strong>, you can permanently delete your account data at any time using either method below.</p>

    <h2>Option 1 — Self-Service Instant Data Deletion Inside Milepost</h2>
    <ol>
      <li>Sign in to <a href="https://milepost.clappstudio.workers.dev/sg/privacy">Milepost Privacy &amp; Data Governance</a>.</li>
      <li>Click <strong>“Withdraw Consent &amp; Purge All Sync Linkages (PDPA)”</strong> to immediately erase all automated sync tokens, pending sync inbox data, and linked loyalty program records.</li>
      <li>To remove individual cards, programs, goals, or spend transactions, open your Ledger or Cards tab and delete them instantly.</li>
      <li>To revoke Meta/Facebook access from Facebook directly, open <strong>Facebook → Settings &amp; Privacy → Settings → Apps and Websites → Milepost → Remove</strong>.</li>
    </ol>

    <h2>Option 2 — Full Permanent Account Deletion Request (Processed Within 72 Hours)</h2>
    <p>To permanently delete your entire Milepost cloud authentication profile (including your email address, linked Meta/Facebook user ID, and all stored loyalty/card records):</p>
    <div class="box">
      <strong>Email our Data Protection Officer (DPO):</strong> <a href="mailto:jdkeloth@gmail.com?subject=Milepost%20User%20Data%20Deletion%20Request">jdkeloth@gmail.com</a><br />
      <strong>Subject:</strong> Milepost User Data Deletion Request<br />
      <strong>Include:</strong> The email address or Meta/Facebook display name associated with your Milepost account.
    </div>
    <ul>
      <li>All personal profile records, OAuth identities (Meta/Google/GitHub), card portfolios, spend logs, loyalty linkages, and sync tokens are permanently erased from Supabase Postgres and Cloudflare D1 within 72 hours (maximum 7 days).</li>
      <li>Milepost never stores bank passwords, OTPs, full card numbers, raw notification text, or uploaded screenshots.</li>
    </ul>

    <a class="btn" href="https://milepost.clappstudio.workers.dev/sg/privacy">Open Milepost Privacy &amp; PDPA Center</a>
  </main>
</body>
</html>`;
  return c.html(html, 200);
});

// Optional Meta Data Deletion Callback Endpoint (returns signed status URL + confirmation code per Meta specification)
app.post("/api/meta/data-deletion", async (c) => {
  const code = `mp-del-${crypto.randomUUID().slice(0, 12)}`;
  const origin = new URL(c.req.url).origin;
  return c.json({
    url: `${origin}/data-deletion?confirmation=${encodeURIComponent(code)}`,
    confirmation_code: code,
  });
});

// Meridian Metrics Auto-Discovery Manifest (dynamically reflects Web + newly enabled App Store platforms!)
app.get("/.well-known/meridian-app.json", async (c) => {
  const manifest = await buildMilepostMeridianManifest();
  return c.json(manifest, 200, {
    "Cache-Control": "public, max-age=120",
    "Access-Control-Allow-Origin": "*",
  });
});

// Instant Creator push-sync of Milepost platforms & metadata into Meridian Metrics via Service Binding
app.post("/api/admin/meridian/sync", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok) {
    return c.json({ error: "Creator authentication required." }, 401);
  }
  const manifest = await buildMilepostMeridianManifest();
  try {
    const req = new Request(`${MERIDIAN_ORIGIN}/api/v1/discover`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Meridian-Key": MERIDIAN_INGEST_KEY,
        "X-Meridian-Service-Discovery": "1",
      },
      body: JSON.stringify(manifest),
    });
    const res = c.env.MERIDIAN ? await c.env.MERIDIAN.fetch(req) : await fetch(req);
    const data = await res.json().catch(() => ({}));
    return c.json({ ok: res.ok, meridian: data, manifest });
  } catch (err) {
    return c.json(
      { ok: false, error: err instanceof Error ? err.message : "Meridian sync error" },
      502
    );
  }
});

// Edge Geolocation for automatic country sub-route routing (/sg/, /us/, /uk/, /jp/, etc.)
app.get("/api/geo", (c) => {
  const cf = (c.req.raw as Request & { cf?: Record<string, unknown> }).cf;
  const isoCountry = typeof cf?.country === "string" ? cf.country : null;
  const city = typeof cf?.city === "string" ? cf.city : null;
  const timezone = typeof cf?.timezone === "string" ? cf.timezone : null;
  const countryCode = mapIsoToCountryCode(isoCountry);

  return c.json({
    countryCode,
    isoCountry,
    city,
    timezone,
  });
});

// Live Maintenance Mode public status endpoint (single source of truth: Supabase milepost_app_settings)
app.get("/api/maintenance", async (c) => {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/milepost_app_settings?id=eq.global&select=maintenance_enabled,maintenance_title,maintenance_message,maintenance_eta,maintenance_source,updated_at`,
      {
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
        },
      }
    );
    if (!res.ok) {
      return c.json({
        maintenanceEnabled: false,
        maintenanceTitle: "We Will Be Right Back",
        maintenanceMessage: "",
        maintenanceEta: "",
        maintenanceSource: "manual",
      });
    }
    const rows = (await res.json()) as Array<Record<string, unknown>>;
    const row = rows[0];
    return c.json({
      maintenanceEnabled: Boolean(row?.maintenance_enabled),
      maintenanceTitle: String(row?.maintenance_title || "We Will Be Right Back"),
      maintenanceMessage: String(row?.maintenance_message || ""),
      maintenanceEta: String(row?.maintenance_eta || ""),
      maintenanceSource: String(row?.maintenance_source || "manual"),
      updatedAt: String(row?.updated_at || ""),
    });
  } catch {
    return c.json({ maintenanceEnabled: false });
  }
});

// Creator-verified Maintenance Mode switch endpoint (also callable by authorized AI/Antigravity update scripts)
const maintenanceToggleSchema = z.object({
  maintenanceEnabled: z.boolean(),
  maintenanceTitle: z.string().max(120).optional(),
  maintenanceMessage: z.string().max(600).optional(),
  maintenanceEta: z.string().max(80).optional(),
  maintenanceSource: z.enum(["manual", "antigravity", "google_ai"]).optional(),
});

app.post("/api/admin/maintenance", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok || !auth.token) {
    return c.json({ error: "Creator authentication required." }, 401);
  }
  const body = await c.req.json().catch(() => null);
  const parsed = maintenanceToggleSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid maintenance settings payload." }, 400);
  }

  const patch: Record<string, unknown> = {
    maintenance_enabled: parsed.data.maintenanceEnabled,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.maintenanceTitle !== undefined) {
    patch.maintenance_title = parsed.data.maintenanceTitle.trim() || "We Will Be Right Back";
  }
  if (parsed.data.maintenanceMessage !== undefined) {
    patch.maintenance_message = parsed.data.maintenanceMessage.trim();
  }
  if (parsed.data.maintenanceEta !== undefined) {
    patch.maintenance_eta = parsed.data.maintenanceEta.trim();
  }
  if (parsed.data.maintenanceSource !== undefined) {
    patch.maintenance_source = parsed.data.maintenanceSource;
  }

  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/milepost_app_settings?id=eq.global`,
    {
      method: "PATCH",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(patch),
    }
  );
  if (!res.ok) {
    return c.json({ error: "Could not update maintenance status." }, 500);
  }
  return c.json({ ok: true, updatedBy: auth.email, ...parsed.data });
});

// Privacy-first Anonymous WebApp Visit Tracker (Cloudflare D1 — zero IP, zero cookies, zero PII)
const visitSchema = z.object({
  path: z.string().min(1).max(200),
  countryCode: z.string().max(16).default("global"),
  deviceType: z.enum(["mobile", "desktop"]).default("desktop"),
  referrerHost: z.string().max(120).default("direct"),
  utmSource: z.string().max(80).default(""),
  utmMedium: z.string().max(80).default(""),
  utmCampaign: z.string().max(120).default(""),
});

app.post("/api/analytics/visit", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = visitSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ ok: false }, 400);
  }

  if (!c.env.DB) {
    return c.json({ ok: true, stored: false });
  }

  const cf = (c.req.raw as Request & { cf?: Record<string, unknown> }).cf;
  const isoCountry =
    typeof cf?.country === "string" && cf.country.length === 2
      ? cf.country.toUpperCase()
      : parsed.data.countryCode.toUpperCase().slice(0, 2) || "XX";

  const now = new Date();
  const visitDate = now.toISOString().slice(0, 10);
  const visitedAt = now.toISOString();

  try {
    await c.env.DB.prepare(
      `INSERT INTO webapp_visits (visit_date, visited_at, path, country_code, iso_country, device_type, referrer_host, utm_source, utm_medium, utm_campaign)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        visitDate,
        visitedAt,
        parsed.data.path.slice(0, 160),
        parsed.data.countryCode.toLowerCase().slice(0, 12),
        isoCountry,
        parsed.data.deviceType,
        parsed.data.referrerHost.toLowerCase().slice(0, 100) || "direct",
        parsed.data.utmSource.toLowerCase().slice(0, 60),
        parsed.data.utmMedium.toLowerCase().slice(0, 60),
        parsed.data.utmCampaign.slice(0, 100)
      )
      .run();
  } catch (err) {
    console.error(
      JSON.stringify({
        event: "visit_log_error",
        error: err instanceof Error ? err.message : String(err),
      })
    );
  }

  return c.json({ ok: true });
});

// Creator-Only Edge Analytics Hub Summary (Cloudflare D1)
app.get("/api/admin/analytics", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok) {
    return c.json({ error: "Creator authentication required." }, 401);
  }
  if (!c.env.DB) {
    return c.json({
      totalVisits: 0,
      last24h: 0,
      last7d: 0,
      last30d: 0,
      dailySeries: [],
      topCountries: [],
      topPages: [],
      devices: [],
      topSources: [],
      utmCampaigns: [],
    });
  }

  const now = Date.now();
  const iso24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const date7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const date14d = new Date(now - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const date30d = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [totals, daily, countries, pages, devices, sources, utms] = await Promise.all([
    c.env.DB.prepare(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN visited_at >= ? THEN 1 ELSE 0 END) AS last24h,
         SUM(CASE WHEN visit_date >= ? THEN 1 ELSE 0 END) AS last7d,
         SUM(CASE WHEN visit_date >= ? THEN 1 ELSE 0 END) AS last30d
       FROM webapp_visits`
    )
      .bind(iso24h, date7d, date30d)
      .first<{ total: number; last24h: number; last7d: number; last30d: number }>(),
    c.env.DB.prepare(
      `SELECT visit_date AS date, COUNT(*) AS visits
       FROM webapp_visits
       WHERE visit_date >= ?
       GROUP BY visit_date
       ORDER BY visit_date ASC`
    )
      .bind(date14d)
      .all<{ date: string; visits: number }>(),
    c.env.DB.prepare(
      `SELECT iso_country AS country, COUNT(*) AS visits
       FROM webapp_visits
       GROUP BY iso_country
       ORDER BY visits DESC
       LIMIT 10`
    ).all<{ country: string; visits: number }>(),
    c.env.DB.prepare(
      `SELECT path, COUNT(*) AS visits
       FROM webapp_visits
       GROUP BY path
       ORDER BY visits DESC
       LIMIT 12`
    ).all<{ path: string; visits: number }>(),
    c.env.DB.prepare(
      `SELECT device_type AS device, COUNT(*) AS visits
       FROM webapp_visits
       GROUP BY device_type`
    ).all<{ device: string; visits: number }>(),
    c.env.DB.prepare(
      `SELECT referrer_host AS source, COUNT(*) AS visits
       FROM webapp_visits
       GROUP BY referrer_host
       ORDER BY visits DESC
       LIMIT 8`
    ).all<{ source: string; visits: number }>(),
    c.env.DB.prepare(
      `SELECT utm_source AS source, utm_medium AS medium, utm_campaign AS campaign, COUNT(*) AS visits
       FROM webapp_visits
       WHERE utm_source <> '' OR utm_campaign <> ''
       GROUP BY utm_source, utm_medium, utm_campaign
       ORDER BY visits DESC
       LIMIT 12`
    ).all<{ source: string; medium: string; campaign: string; visits: number }>(),
  ]);

  return c.json({
    totalVisits: Number(totals?.total || 0),
    last24h: Number(totals?.last24h || 0),
    last7d: Number(totals?.last7d || 0),
    last30d: Number(totals?.last30d || 0),
    dailySeries: daily.results ?? [],
    topCountries: countries.results ?? [],
    topPages: pages.results ?? [],
    devices: devices.results ?? [],
    topSources: sources.results ?? [],
    utmCampaigns: utms.results ?? [],
  });
});

// AI Assistant schema
const assistantRequestSchema = z.object({
  message: z.string().min(1).max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .default([]),
  language: z.string().max(12).default("en"),
  country: z.string().max(16).default("global"),
  homeCurrency: z.string().max(6).default("USD"),
  portfolioContext: z
    .object({
      totalPoints: z.number().default(0),
      estimatedValue: z.number().default(0),
      cards: z
        .array(
          z.object({
            name: z.string(),
            issuer: z.string(),
            currency: z.string(),
            program: z.string(),
            blockSize: z.number(),
            roundingMode: z.string(),
            topCategories: z.string(),
            unlockStatus: z.string().optional(),
            capStatus: z.string().optional(),
          })
        )
        .max(25)
        .default([]),
      programs: z
        .array(
          z.object({
            name: z.string(),
            balance: z.number(),
            unit: z.string(),
            cpp: z.number(),
          })
        )
        .max(25)
        .default([]),
      goals: z
        .array(
          z.object({
            title: z.string(),
            program: z.string(),
            targetPoints: z.number(),
            currentBalance: z.number(),
          })
        )
        .max(20)
        .default([]),
    })
    .optional(),
});

function buildDeterministicFallbackReply(
  question: string,
  ctx: z.infer<typeof assistantRequestSchema>["portfolioContext"],
  homeCurrency: string
): string {
  const q = question.toLowerCase();

  if (q.includes("round") || q.includes("block") || q.includes("$5") || q.includes("s$5")) {
    return (
      "Some banks only award miles in fixed spending blocks (for example, S$5 blocks on UOB and DBS cards, or ¥1,000 on ANA JCB). " +
      "If you spend S$14.80 on a S$5 floor-block card, only S$10 qualifies for card miles and S$4.80 is unrewarded rounding leakage. " +
      "Portal apps like Kris+ calculate instant miles on the exact S$14.80 before card rounding. Milepost computes both automatically whenever you enter a purchase."
    );
  }

  if (q.includes("add") && (q.includes("card") || q.includes("bank") || q.includes("program"))) {
    return (
      "To add a new card or rewards program: open 'Cards & Points' in the top menu, then click 'Add Card from Library' to pick from 30+ global cards across Singapore, US, UK, Australia, Hong Kong, Japan, Canada, Malaysia, Europe, UAE, and India — or click 'Build a custom card rule' to define any bank or airline card yourself."
    );
  }

  if (q.includes("goal") || q.includes("trip") || q.includes("redeem") || q.includes("close")) {
    if (ctx && ctx.goals.length > 0) {
      const lines = ctx.goals.map((g) => {
        const pct = Math.min(100, Math.round((g.currentBalance / Math.max(1, g.targetPoints)) * 100));
        const rem = Math.max(0, Math.round(g.targetPoints - g.currentBalance));
        return `• ${g.title} (${g.program}): ${pct}% funded (${rem === 0 ? "ready to book!" : `${rem.toLocaleString()} more needed`})`;
      });
      return `Here is your current travel goal progress:\n${lines.join("\n")}\n\nOpen 'Trip Goals' in the navigation bar to add new flight or hotel targets and check cents-per-point value.`;
    }
    return "You haven't added a trip goal yet. Open 'Trip Goals' in the top menu to add a flight or hotel redemption and track live progress from your balances.";
  }

  if (q.includes("best") || q.includes("dining") || q.includes("which card") || q.includes("use")) {
    if (ctx && ctx.cards.length > 0) {
      const cardLines = ctx.cards
        .slice(0, 5)
        .map((c) => `• ${c.name} (${c.program}): ${c.topCategories}${c.unlockStatus ? ` — ${c.unlockStatus}` : ""}`);
      return (
        `Based on your active cards:\n${cardLines.join("\n")}\n\n` +
        `For an exact dollar-by-dollar comparison (including rounding loss and portal stacking), tap 'Best Card' in the top bar and enter your amount and merchant type.`
      );
    }
  }

  const ptsSummary = ctx
    ? `You currently hold ${Math.round(ctx.totalPoints).toLocaleString()} total miles & points (approx. ${homeCurrency} ${Math.round(ctx.estimatedValue).toLocaleString()} value) across ${ctx.programs.length} programs and ${ctx.cards.length} active cards.`
    : "Welcome to Milepost!";

  return (
    `${ptsSummary} You can ask me:\n` +
    `• Which of your cards earns the most for dining, flights, hotels, or online shopping\n` +
    `• How block rounding, monthly caps, Kris+ stacking, or unlock thresholds work\n` +
    `• How close you are to your next flight or hotel redemption\n` +
    `• How to save your data to your account or add any custom card`
  );
}

app.post("/api/assistant", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = assistantRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Please enter a valid question." }, 400);
  }

  const { message, history, language, country, homeCurrency, portfolioContext } = parsed.data;

  const contextSummary = portfolioContext
    ? [
        `User country: ${country.toUpperCase()} | Home currency: ${homeCurrency} | Language: ${language}`,
        `Total miles & points: ${Math.round(portfolioContext.totalPoints).toLocaleString()} (est. value ${homeCurrency} ${Math.round(portfolioContext.estimatedValue).toLocaleString()})`,
        portfolioContext.programs.length > 0
          ? "Loyalty Programs:\n" +
            portfolioContext.programs
              .map((p) => `- ${p.name}: ${Math.round(p.balance).toLocaleString()} ${p.unit} (@ ${p.cpp}¢/${p.unit.slice(0, -1)})`)
              .join("\n")
          : "Loyalty Programs: none yet",
        portfolioContext.cards.length > 0
          ? "Active Cards:\n" +
            portfolioContext.cards
              .map(
                (card) =>
                  `- ${card.name} (${card.issuer}, ${card.currency}, ${card.blockSize > 0 ? `${card.blockSize} ${card.roundingMode} blocks` : "exact"}, earns ${card.program}): ${card.topCategories}` +
                  (card.unlockStatus ? ` | Milestone: ${card.unlockStatus}` : "") +
                  (card.capStatus ? ` | Caps: ${card.capStatus}` : "")
              )
              .join("\n")
          : "Active Cards: none yet",
        portfolioContext.goals.length > 0
          ? "Trip Goals:\n" +
            portfolioContext.goals
              .map(
                (g) =>
                  `- ${g.title} (${g.program}): ${Math.round(g.currentBalance).toLocaleString()} / ${Math.round(g.targetPoints).toLocaleString()}`
              )
              .join("\n")
          : "Trip Goals: none yet",
      ].join("\n")
    : `User country: ${country.toUpperCase()} | Language: ${language}`;

  const systemPrompt = `You are Milepost Guide, a warm, crystal-clear, helpful AI travel-rewards assistant built into the Milepost web app by Chee Loong App Studios.
Rules:
- Reply in the user's language (${language}) unless they write in another language — match the language they write in.
- Be super clear, friendly, concise, and easy to understand for complete beginners (explain jargon simply, use short bullet points, avoid walls of text).
- Do NOT use emojis. Keep formatting clean and editorial.
- Use the user's actual live portfolio context below whenever answering personal questions about their cards, balances, caps, milestones, or goals.
- If they ask how to do something in Milepost, reference the exact navigation tabs: My Ledger, Cards & Points, Best Card, Trip Goals, About, Privacy, and Save My Miles.
- If a card isn't listed, explain they can either build a custom card rule under Cards & Points or submit a card request for future global catalog updates.

LIVE PORTFOLIO CONTEXT:
${contextSummary}`;

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: systemPrompt },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: message },
  ];

  // Try Cloudflare Workers AI with graceful fallback
  const aiModels = [
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    "@cf/meta/llama-3.1-8b-instruct",
  ] as const;

  if (c.env.AI) {
    for (const model of aiModels) {
      try {
        const res = (await c.env.AI.run(model as Parameters<Ai["run"]>[0], {
          messages,
          max_tokens: 420,
          temperature: 0.4,
        } as Record<string, unknown>)) as { response?: string; choices?: Array<{ message?: { content?: string } }> };

        const replyText =
          res?.response?.trim() ||
          res?.choices?.[0]?.message?.content?.trim();

        if (replyText) {
          return c.json({ reply: replyText, source: "workers-ai", model });
        }
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "workers_ai_fallback",
            model,
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }
    }
  }

  return c.json({
    reply: buildDeterministicFallbackReply(message, portfolioContext, homeCurrency),
    source: "builtin-advisor",
  });
});

// Smart AI Loyalty Statement / App Balance Parser (Zero password — parses pasted balance text)
const parseStatementSchema = z.object({
  programName: z.string().min(1).max(120),
  rawText: z.string().min(2).max(4000),
});

function deterministicParseLoyaltyText(rawText: string): {
  balance: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
} {
  const clean = rawText.replace(/\r/g, "\n");
  let balance: number | null = null;

  // Match patterns like "48,250 yuu Points", "Balance: 124,600 miles", "Daily$ 45.20", "18,400 pts"
  const contextualPatterns = [
    /(?:total|available|current|your|balance|points|miles|yuu|krisflyer|qantas|velocity|avios|safra\$?|daily\$?)[^\d\n]{0,28}([\d,]+(?:\.\d{1,2})?)/i,
    /([\d,]+(?:\.\d{1,2})?)\s*(?:yuu\s*points?|krisflyer\s*miles?|qantas\s*points?|velocity\s*points?|bonus\s*points?|safrapoints?|avios|asia\s*miles|treats\s*points?|scene\+?\s*points?|points?|miles?|pts|mpd)/i,
  ];
  for (const rx of contextualPatterns) {
    const m = clean.match(rx);
    if (m?.[1]) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val >= 0) {
        balance = val;
        break;
      }
    }
  }
  if (balance === null) {
    const fallbackNum = clean.match(/\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)\b/);
    if (fallbackNum?.[1]) {
      const val = parseFloat(fallbackNum[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val >= 0) balance = val;
    }
  }

  // Tier status heuristics
  let tierStatus: string | null = null;
  const tierMatch = clean.match(
    /(Solitaire PPS Club|PPS Club|KrisFlyer Elite Gold|KrisFlyer Elite Silver|Platinum One|Platinum Elite|Titanium Elite|Gold Elite|Silver Elite|Globalist|Explorist|Discoverist|Diamond|Platinum|Gold|Silver|Bronze|Everyday Extra|OnePass|Takashimaya Prestige|SAFRA Life Member|yuu Member)/i
  );
  if (tierMatch?.[1]) tierStatus = tierMatch[1];

  // Expiry date (YYYY-MM-DD or DD Mon YYYY)
  let expiryDate: string | null = null;
  const isoDate = clean.match(/(20\d{2}-\d{2}-\d{2})/);
  if (isoDate?.[1]) {
    expiryDate = isoDate[1];
  } else {
    const textDate = clean.match(
      /(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d{2})/i
    );
    if (textDate) {
      const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const mo = months.indexOf(textDate[2].toLowerCase().slice(0, 3)) + 1;
      if (mo > 0) {
        expiryDate = `${textDate[3]}-${String(mo).padStart(2, "0")}-${textDate[1].padStart(2, "0")}`;
      }
    }
  }

  // Masked membership ID (last 4 digits near member/account/card/ID)
  let memberIdMasked: string | null = null;
  const idMatch = clean.match(/(?:member|account|card|yuu\s*id|krisflyer\s*#?|ff\s*#?)[^\d\n]{0,16}(\d{4,16})/i);
  if (idMatch?.[1]) {
    memberIdMasked = `•••• ${idMatch[1].slice(-4)}`;
  }

  return { balance, tierStatus, expiryDate, memberIdMasked };
}

app.post("/api/sync/parse-statement", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = parseStatementSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Please paste your loyalty balance or statement text." }, 400);
  }

  const { programName, rawText } = parsed.data;
  const fallback = deterministicParseLoyaltyText(rawText);

  if (c.env.AI) {
    try {
      const res = (await c.env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct" as Parameters<Ai["run"]>[0],
        {
          messages: [
            {
              role: "system",
              content:
                'Extract loyalty account balance info from pasted user text. Return ONLY strict JSON with keys: {"balance": number|null, "tierStatus": string|null, "expiryDate": "YYYY-MM-DD"|null, "memberIdLast4": string|null}. Never invent values not present in text.',
            },
            {
              role: "user",
              content: `Program: ${programName}\nText:\n${rawText.slice(0, 2000)}`,
            },
          ],
          max_tokens: 180,
          temperature: 0.1,
        } as Record<string, unknown>
      )) as { response?: string };

      const raw = res?.response ?? "";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const aiObj = JSON.parse(jsonMatch[0]) as {
          balance?: number | string | null;
          tierStatus?: string | null;
          expiryDate?: string | null;
          memberIdLast4?: string | null;
        };
        const aiBal =
          typeof aiObj.balance === "number"
            ? aiObj.balance
            : typeof aiObj.balance === "string"
              ? parseFloat(aiObj.balance.replace(/,/g, ""))
              : null;

        return c.json({
          ok: true,
          source: "workers-ai",
          balance: aiBal !== null && Number.isFinite(aiBal) ? aiBal : fallback.balance,
          tierStatus: aiObj.tierStatus || fallback.tierStatus,
          expiryDate:
            aiObj.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(aiObj.expiryDate)
              ? aiObj.expiryDate
              : fallback.expiryDate,
          memberIdMasked: aiObj.memberIdLast4
            ? `•••• ${String(aiObj.memberIdLast4).replace(/\D/g, "").slice(-4)}`
            : fallback.memberIdMasked,
        });
      }
    } catch {
      // Fall through cleanly to deterministic parser
    }
  }

  return c.json({
    ok: true,
    source: "smart-parser",
    ...fallback,
  });
});

// Screenshot / Image Vision AI Loyalty Balance Sync (reads yuu, ShopBack, KrisFlyer, DBS, UOB, Qantas screenshots)
const parseScreenshotSchema = z.object({
  programName: z.string().min(1).max(120),
  imageBase64: z.string().min(100).max(5_000_000),
});

app.post("/api/sync/parse-screenshot", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = parseScreenshotSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Please upload a valid screenshot image (under 3 MB)." }, 400);
  }

  const { programName, imageBase64 } = parsed.data;
  const dataUri = imageBase64.startsWith("data:image/")
    ? imageBase64
    : `data:image/jpeg;base64,${imageBase64}`;
  const cleanB64 = dataUri.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

  if (!c.env.AI) {
    return c.json({ error: "Vision AI is not available in this environment." }, 503);
  }

  try {
    const prompt = `Read this loyalty / rewards app screenshot for "${programName}".
Extract the user's current points/miles/cashback balance, membership tier status, expiry date (YYYY-MM-DD if shown), and last 4 digits of member ID if visible.
Return ONLY strict JSON: {"balance": number|null, "tierStatus": string|null, "expiryDate": "YYYY-MM-DD"|null, "memberIdLast4": string|null, "rawSummary": string}`;

    const tryParseRawVision = (raw: string, source: string) => {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const obj = JSON.parse(jsonMatch[0]) as {
          balance?: number | string | null;
          tierStatus?: string | null;
          expiryDate?: string | null;
          memberIdLast4?: string | null;
          rawSummary?: string;
        };
        const numBal =
          typeof obj.balance === "number"
            ? obj.balance
            : typeof obj.balance === "string"
              ? parseFloat(obj.balance.replace(/,/g, ""))
              : null;
        const fb = parseLoyaltySignal(raw, programName);
        return {
          ok: true,
          source,
          balance: numBal !== null && Number.isFinite(numBal) ? numBal : fb.balance,
          tierStatus: obj.tierStatus || fb.tierStatus,
          expiryDate:
            obj.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(obj.expiryDate)
              ? obj.expiryDate
              : fb.expiryDate,
          memberIdMasked: obj.memberIdLast4
            ? `•••• ${String(obj.memberIdLast4).replace(/\D/g, "").slice(-4)}`
            : fb.memberIdMasked,
          rawSummary: obj.rawSummary || "",
          pdpaZeroRetention: true,
        };
      }
      const fb = parseLoyaltySignal(raw, programName);
      if (fb.balance !== null || fb.tierStatus || fb.expiryDate) {
        return {
          ok: true,
          source: `${source}-text`,
          balance: fb.balance,
          tierStatus: fb.tierStatus,
          expiryDate: fb.expiryDate,
          memberIdMasked: fb.memberIdMasked,
          rawSummary: raw.slice(0, 180),
          pdpaZeroRetention: true,
        };
      }
      return null;
    };

    // 1. Primary: Llama 3.2 11B Vision Instruct via modern multimodal messages payload (zero large array expansion!)
    try {
      const res = (await c.env.AI.run(
        "@cf/meta/llama-3.2-11b-vision-instruct" as Parameters<Ai["run"]>[0],
        {
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: dataUri } },
              ],
            },
          ],
          max_tokens: 240,
        } as Record<string, unknown>
      )) as { response?: string };
      const parsedOut = res?.response ? tryParseRawVision(res.response.trim(), "vision-ai-llama32") : null;
      if (parsedOut) return c.json(parsedOut);
    } catch {
      // Fallback below
    }

    // 2. Fallback: LLaVA 1.5 with Uint8Array byte payload
    try {
      const binStr = atob(cleanB64);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
      const res = (await c.env.AI.run(
        "@cf/llava-hf/llava-1.5-7b-hf" as Parameters<Ai["run"]>[0],
        {
          image: Array.from(bytes),
          prompt,
          max_tokens: 240,
        } as Record<string, unknown>
      )) as { description?: string; response?: string };
      const raw = (res?.response || res?.description || "").trim();
      const parsedOut = raw ? tryParseRawVision(raw, "vision-ai-llava") : null;
      if (parsedOut) return c.json(parsedOut);
    } catch {
      // Fall through cleanly
    }

    return c.json(
      {
        ok: false,
        error: "Could not read a clear balance from that screenshot. Try cropping closer to your points total or use Auto-Sync Webhook / Manual Entry.",
      },
      422
    );
  } catch (err) {
    return c.json(
      { error: err instanceof Error ? err.message : "Could not process screenshot." },
      400
    );
  }
});

// Mount Zero-Password Automated Sync Hub & Singapore PDPA Governance Routes
mountAutoSyncRoutes(app);

// =========================================================================
// BUILT-IN AI WEBAPP CODER & AUTO-PATCHER (CREATOR-AUTHENTICATED)
// =========================================================================

const aiCoderGenerateSchema = z.object({
  instruction: z.string().min(4).max(3000),
  mode: z.enum(["manual", "automatic", "card_request"]).default("manual"),
  sourceRequestId: z.string().max(120).optional(),
  autoApply: z.boolean().default(true),
});

interface GeneratedAiPatchDraft {
  title: string;
  patchType: "catalog_card" | "live_banner" | "live_css" | "code_diff";
  summary: string;
  targetFiles: string[];
  codeDiff: string;
  livePayload: Record<string, unknown>;
}

function slugifyId(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

function normalizeCatalogCardPayload(raw: Record<string, unknown>, fallbackInstruction: string): Record<string, unknown> {
  const name = String(raw.name || fallbackInstruction.slice(0, 48)).trim();
  const issuer = String(raw.issuer || name.split(" ")[0] || "Bank").trim();
  const countryCode = String(raw.countryCode || "sg").toLowerCase().slice(0, 8);
  const region = String(raw.region || (countryCode === "sg" ? "Singapore" : countryCode === "au" ? "Australia" : countryCode === "us" ? "United States" : countryCode === "uk" ? "United Kingdom" : "Global")).trim();
  const currency = String(raw.currency || (countryCode === "sg" ? "SGD" : countryCode === "au" ? "AUD" : countryCode === "uk" ? "GBP" : "USD")).toUpperCase().slice(0, 4);
  const presetId = slugifyId(String(raw.presetId || `${countryCode}-${name}`)) || `ai-${Date.now()}`;
  const defaultProgramPresetId = String(raw.defaultProgramPresetId || (countryCode === "sg" ? "krisflyer" : countryCode === "au" ? "qantas" : "amex-mr")).trim();
  const blockSize = Number.isFinite(Number(raw.blockSize)) ? Math.max(0, Number(raw.blockSize)) : 1;
  const roundingRaw = String(raw.roundingMode || "floor");
  const roundingMode = roundingRaw === "round" || roundingRaw === "exact" ? roundingRaw : "floor";
  const accentRaw = String(raw.accentTone || "forest");
  const accentTone = ["forest", "ochre", "slate", "terracotta", "ink"].includes(accentRaw) ? accentRaw : "forest";
  const cardCatRaw = String(raw.cardCategory || (name.toLowerCase().includes("debit") ? "debit" : "credit"));
  const cardCategory = cardCatRaw === "debit" || cardCatRaw === "loyalty" ? cardCatRaw : "credit";

  const rawCats = Array.isArray(raw.categories) ? raw.categories : [];
  const categories = rawCats
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
    .slice(0, 6)
    .map((c, idx) => ({
      key: slugifyId(String(c.key || c.label || `cat_${idx}`)).replace(/-/g, "_") || `cat_${idx}`,
      label: String(c.label || "Everyday Spend").slice(0, 80),
      groupTag: ["flights", "dining", "online", "transport", "groceries", "hotel", "portal", "general"].includes(String(c.groupTag))
        ? String(c.groupTag)
        : "general",
      rate: Number.isFinite(Number(c.rate)) ? Math.max(0, Number(c.rate)) : 1.2,
      deferredRate: Number.isFinite(Number(c.deferredRate)) ? Math.max(0, Number(c.deferredRate)) : 0,
      countsTowardUnlock: Boolean(c.countsTowardUnlock),
      ...(Number(c.monthlyCapSpend) > 0 ? { monthlyCapSpend: Number(c.monthlyCapSpend) } : {}),
      ...(Number(c.baseRateAfterCap) >= 0 && Number(c.monthlyCapSpend) > 0
        ? { baseRateAfterCap: Number(c.baseRateAfterCap) }
        : {}),
    }));

  if (categories.length === 0) {
    categories.push(
      { key: "bonus", label: "Bonus Dining, Online & Travel", groupTag: "dining", rate: 4.0, deferredRate: 0, countsTowardUnlock: false, monthlyCapSpend: 1000, baseRateAfterCap: 1.0 },
      { key: "general", label: "General Everyday Spend", groupTag: "general", rate: 1.2, deferredRate: 0, countsTowardUnlock: false }
    );
  }

  return {
    presetId,
    defaultProgramPresetId,
    name,
    issuer,
    countryCode,
    region,
    currency,
    blockSize,
    roundingMode,
    unlockEnabled: Boolean(raw.unlockEnabled),
    unlockLabel: String(raw.unlockLabel || ""),
    unlockTarget: Number(raw.unlockTarget) || 0,
    unlockPeriod: ["annual", "monthly", "welcome"].includes(String(raw.unlockPeriod)) ? String(raw.unlockPeriod) : "monthly",
    unlockBonusType: String(raw.unlockBonusType) === "lump_sum" ? "lump_sum" : "deferred_rate",
    unlockLumpSumPoints: Number(raw.unlockLumpSumPoints) || 0,
    stackEnabled: true,
    stackName: String(raw.stackName || "ShopBack / Kris+"),
    stackTransferNote: String(raw.stackTransferNote || ""),
    accentTone,
    cardCategory,
    tagline: String(raw.tagline || `${issuer} · ${currency} · ${categories[0].rate}× bonus / ${categories[categories.length - 1].rate}× base`),
    categories,
  };
}

async function synthesizeAiPatch(
  env: Env,
  instruction: string,
  mode: "manual" | "automatic" | "card_request"
): Promise<GeneratedAiPatchDraft> {
  const lower = instruction.toLowerCase();
  const forceCardHint =
    mode === "card_request" ||
    /\b(add|create|publish|new|update)\b.*\b(card|debit|credit|visa|mastercard|amex|uob|dbs|ocbc|citi|hsbc|posb|maybank|qantas|chase|trust|yuu)\b/i.test(instruction);
  const bannerHint = /\b(banner|announcement|promo bar|notice bar|ribbon|message bar)\b/i.test(lower);
  const cssHint = /\b(css|font size|color scheme|style tweak|dark header|spacing|rounded|background color)\b/i.test(lower);

  const systemPrompt = `You are Milepost's built-in AI WebApp Coder & Auto-Patcher for Chee Loong App Studios (React 19 + TypeScript + Tailwind v4 + Hono Cloudflare Worker + Supabase).
Given a Creator's instruction, classify it into EXACTLY ONE patchType and return ONLY valid JSON:
1. "catalog_card" — when adding or updating a credit card, debit card, or loyalty card in Milepost's live global catalog.
   livePayload MUST contain: { "presetId", "defaultProgramPresetId" (one of: krisflyer, yuu-sg, shopback, uob-cashback-sg, linkpoints-sg, grabrewards-sg, dbs-points, ocbc-cashback-sg, citi-miles, hsbc-points, qantas, velocity, everyday-rewards-au, flybuys-au, chase-ur, amex-mr, avios, revpoints-global, rakuten-global, topcashback-global), "name", "issuer", "countryCode" (sg|au|us|uk|hk|jp|ca|my|eu|ae|in|global), "region", "currency", "blockSize", "roundingMode" (floor|round|exact), "cardCategory" (credit|debit|loyalty), "stackName", "stackTransferNote", "accentTone" (forest|ochre|slate|terracotta|ink), "tagline", "categories": [{"key","label","groupTag","rate","deferredRate","countsTowardUnlock","monthlyCapSpend","baseRateAfterCap"}] }.
2. "live_banner" — when adding a live announcement / promotional banner at the top of Milepost.
   livePayload MUST contain: { "text": string, "bgColor": "#1B6B5A", "textColor": "#FFFFFF" }.
3. "live_css" — when applying a safe live CSS visual tweak across the app.
   livePayload MUST contain: { "css": string } (valid scoped CSS rules, no @import or url()).
4. "code_diff" — for full React/TypeScript/Worker feature engineering, new pages, or backend endpoints.
   Provide a clean unified diff in "codeDiff" targeting real Milepost paths (src/web/App.tsx, src/web/components/DetailViews.tsx, src/web/components/LedgerView.tsx, src/web/components/PortfolioView.tsx, src/worker/index.ts, src/shared/presets.ts).

Return STRICT JSON ONLY with keys:
{
  "title": "Short 4-8 word patch title",
  "patchType": "catalog_card" | "live_banner" | "live_css" | "code_diff",
  "summary": "1-2 sentence plain-English summary of what this patch does",
  "targetFiles": ["src/..."],
  "codeDiff": "Unified diff string (or JSON preview for catalog/live patches)",
  "livePayload": { ... }
}`;

  const models = [
    "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    "@cf/meta/llama-3.1-8b-instruct",
  ] as const;

  if (env.AI) {
    for (const model of models) {
      try {
        const res = (await env.AI.run(model as Parameters<Ai["run"]>[0], {
          messages: [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: `Mode: ${mode}\nHint: ${forceCardHint ? "Likely catalog_card" : bannerHint ? "Likely live_banner" : cssHint ? "Likely live_css" : "Choose best patchType"}\nCreator Instruction:\n${instruction}`,
            },
          ],
          max_tokens: 1400,
          temperature: 0.2,
        } as Record<string, unknown>)) as { response?: string; choices?: Array<{ message?: { content?: string } }> };

        const raw = (res?.response || res?.choices?.[0]?.message?.content || "").trim();
        const jsonMatch = raw.match(/\{[\s\S]*\}/);
        if (!jsonMatch) continue;

        const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
        const rawType = String(parsed.patchType || (forceCardHint ? "catalog_card" : "code_diff"));
        const patchType: GeneratedAiPatchDraft["patchType"] =
          rawType === "catalog_card" || rawType === "live_banner" || rawType === "live_css"
            ? rawType
            : "code_diff";

        let livePayload =
          parsed.livePayload && typeof parsed.livePayload === "object"
            ? (parsed.livePayload as Record<string, unknown>)
            : {};

        if (patchType === "catalog_card") {
          livePayload = normalizeCatalogCardPayload(livePayload, instruction);
        } else if (patchType === "live_banner") {
          livePayload = {
            text: String(livePayload.text || instruction).slice(0, 260),
            bgColor: /^#[0-9a-fA-F]{3,8}$/.test(String(livePayload.bgColor || ""))
              ? String(livePayload.bgColor)
              : "#1B6B5A",
            textColor: /^#[0-9a-fA-F]{3,8}$/.test(String(livePayload.textColor || ""))
              ? String(livePayload.textColor)
              : "#FFFFFF",
          };
        } else if (patchType === "live_css") {
          const cssStr = String(livePayload.css || "").replace(/@import|url\s*\(/gi, "/* blocked */");
          livePayload = { css: cssStr.slice(0, 4000) };
        }

        return {
          title: String(parsed.title || instruction.slice(0, 64)).trim(),
          patchType,
          summary: String(parsed.summary || "AI-generated Milepost patch.").trim(),
          targetFiles: Array.isArray(parsed.targetFiles)
            ? parsed.targetFiles.map(String).slice(0, 8)
            : patchType === "catalog_card"
              ? ["supabase:milepost_catalog_cards"]
              : ["src/web/App.tsx"],
          codeDiff: String(
            parsed.codeDiff ||
              (patchType === "catalog_card"
                ? JSON.stringify(livePayload, null, 2)
                : "")
          ),
          livePayload,
        };
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "ai_coder_model_fallback",
            model,
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }
    }
  }

  // Deterministic safe fallback if AI model is momentarily unavailable
  if (forceCardHint) {
    const normalized = normalizeCatalogCardPayload({}, instruction);
    return {
      title: `Add ${String(normalized.name)}`,
      patchType: "catalog_card",
      summary: `Generated live catalog entry for ${String(normalized.name)} (${String(normalized.currency)}).`,
      targetFiles: ["supabase:milepost_catalog_cards"],
      codeDiff: JSON.stringify(normalized, null, 2),
      livePayload: normalized,
    };
  }

  if (bannerHint) {
    const payload = { text: instruction.slice(0, 220), bgColor: "#1B6B5A", textColor: "#FFFFFF" };
    return {
      title: "Publish Live Top Announcement Banner",
      patchType: "live_banner",
      summary: "Displays a live announcement banner across all Milepost pages without rebuilding.",
      targetFiles: ["supabase:milepost_ai_patches", "src/web/App.tsx"],
      codeDiff: JSON.stringify(payload, null, 2),
      livePayload: payload,
    };
  }

  return {
    title: instruction.slice(0, 64),
    patchType: "code_diff",
    summary: `Prepared feature patch blueprint for: ${instruction.slice(0, 140)}`,
    targetFiles: ["src/web/App.tsx", "src/worker/index.ts"],
    codeDiff: `--- a/src/web/App.tsx\n+++ b/src/web/App.tsx\n@@ Feature Blueprint @@\n+ // Creator Request: ${instruction}\n+ // Review and apply via Antigravity / GitHub PR\n`,
    livePayload: {},
  };
}

async function publishCardPresetToSupabase(
  token: string,
  card: Record<string, unknown>
): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/milepost_catalog_cards?on_conflict=preset_id`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify({
      preset_id: card.presetId,
      default_program_preset_id: card.defaultProgramPresetId,
      name: card.name,
      issuer: card.issuer,
      country_code: card.countryCode,
      region_label: card.region,
      currency: card.currency,
      block_size: card.blockSize,
      rounding_mode: card.roundingMode,
      unlock_enabled: Boolean(card.unlockEnabled),
      unlock_label: String(card.unlockLabel || ""),
      unlock_target: Number(card.unlockTarget || 0),
      unlock_period: String(card.unlockPeriod || "monthly"),
      unlock_bonus_type: String(card.unlockBonusType || "deferred_rate"),
      unlock_lump_sum_points: Number(card.unlockLumpSumPoints || 0),
      stack_enabled: true,
      stack_name: String(card.stackName || "ShopBack / Kris+"),
      stack_transfer_note: String(card.stackTransferNote || ""),
      accent_tone: String(card.accentTone || "forest"),
      tagline: String(card.tagline || ""),
      categories: Array.isArray(card.categories) ? card.categories : [],
      is_active: true,
      updated_at: new Date().toISOString(),
    }),
  });
  return res.ok;
}

app.post("/api/admin/ai-coder/generate", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok || !auth.token) {
    return c.json({ error: "Creator authentication required." }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = aiCoderGenerateSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Please provide a clear feature, card, or patch instruction." }, 400);
  }

  const { instruction, mode, sourceRequestId, autoApply } = parsed.data;
  const draft = await synthesizeAiPatch(c.env, instruction, mode);

  let status: "draft" | "applied" = "draft";
  let appliedAt: string | null = null;
  let autoApplied = false;

  if (autoApply && (draft.patchType === "catalog_card" || draft.patchType === "live_banner" || draft.patchType === "live_css")) {
    if (draft.patchType === "catalog_card") {
      const ok = await publishCardPresetToSupabase(auth.token, draft.livePayload);
      if (ok) {
        status = "applied";
        appliedAt = new Date().toISOString();
        autoApplied = true;
        if (sourceRequestId) {
          await fetch(`${SUPABASE_URL}/rest/v1/milepost_card_requests?id=eq.${encodeURIComponent(sourceRequestId)}`, {
            method: "PATCH",
            headers: {
              apikey: SUPABASE_PUBLISHABLE_KEY,
              Authorization: `Bearer ${auth.token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ status: "added" }),
          }).catch(() => {});
        }
      }
    } else {
      status = "applied";
      appliedAt = new Date().toISOString();
      autoApplied = true;
    }
  }

  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/milepost_ai_patches`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${auth.token}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      title: draft.title,
      instruction,
      patch_mode: mode,
      patch_type: draft.patchType,
      status,
      summary: draft.summary,
      target_files: draft.targetFiles,
      code_diff: draft.codeDiff,
      live_payload: draft.livePayload,
      source_request_id: sourceRequestId || null,
      applied_at: appliedAt,
    }),
  });

  if (!insertRes.ok) {
    const errText = await insertRes.text().catch(() => "");
    return c.json({ error: `Could not persist AI patch: ${errText.slice(0, 140)}` }, 500);
  }
  const rows = (await insertRes.json()) as Array<Record<string, unknown>>;
  return c.json({ ok: true, autoApplied, patch: rows[0] ?? null });
});

app.post("/api/admin/ai-coder/autopilot-sweep", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok || !auth.token) {
    return c.json({ error: "Creator authentication required." }, 401);
  }

  const reqRes = await fetch(
    `${SUPABASE_URL}/rest/v1/milepost_card_requests?status=eq.pending&order=created_at.asc&limit=5`,
    {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${auth.token}`,
      },
    }
  );
  if (!reqRes.ok) {
    return c.json({ error: "Could not read pending card requests." }, 500);
  }

  const pending = (await reqRes.json()) as Array<{
    id: string;
    country_code: string;
    card_name: string;
    issuer: string;
    details: string;
  }>;

  const addedCards: Array<{ requestId: string; cardName: string; presetId: string }> = [];
  let skippedCount = 0;

  for (const reqItem of pending) {
    const prompt = `Add card "${reqItem.card_name}" issued by "${reqItem.issuer || "Bank"}" for country "${reqItem.country_code || "sg"}". Additional user details: ${reqItem.details || "Standard rewards rates"}. Return a catalog_card patch.`;
    const draft = await synthesizeAiPatch(c.env, prompt, "card_request");
    const cardPayload = normalizeCatalogCardPayload(
      draft.patchType === "catalog_card" ? draft.livePayload : { name: reqItem.card_name, issuer: reqItem.issuer, countryCode: reqItem.country_code },
      reqItem.card_name
    );

    const published = await publishCardPresetToSupabase(auth.token, cardPayload);
    if (!published) {
      skippedCount++;
      continue;
    }

    const nowIso = new Date().toISOString();
    await Promise.all([
      fetch(`${SUPABASE_URL}/rest/v1/milepost_card_requests?id=eq.${encodeURIComponent(reqItem.id)}`, {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: "added" }),
      }),
      fetch(`${SUPABASE_URL}/rest/v1/milepost_ai_patches`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: `Auto-Added: ${String(cardPayload.name)}`,
          instruction: prompt,
          patch_mode: "automatic",
          patch_type: "catalog_card",
          status: "applied",
          summary: draft.summary || `Automatically added ${String(cardPayload.name)} from user card request.`,
          target_files: ["supabase:milepost_catalog_cards"],
          code_diff: JSON.stringify(cardPayload, null, 2),
          live_payload: cardPayload,
          source_request_id: reqItem.id,
          applied_at: nowIso,
        }),
      }),
    ]);

    addedCards.push({
      requestId: reqItem.id,
      cardName: String(cardPayload.name),
      presetId: String(cardPayload.presetId),
    });
  }

  await fetch(`${SUPABASE_URL}/rest/v1/milepost_app_settings?id=eq.global`, {
    method: "PATCH",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${auth.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ai_last_autopilot_run: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }),
  }).catch(() => {});

  return c.json({
    ok: true,
    processedCount: pending.length,
    addedCards,
    skippedCount,
  });
});

app.post("/api/admin/ai-coder/apply", async (c) => {
  const auth = await verifyCreatorBearer(c.req.header("Authorization"));
  if (!auth.ok || !auth.token) {
    return c.json({ error: "Creator authentication required." }, 401);
  }

  const body = (await c.req.json().catch(() => null)) as { patchId?: string; action?: "apply" | "rollback" } | null;
  if (!body?.patchId || (body.action !== "apply" && body.action !== "rollback")) {
    return c.json({ error: "patchId and action ('apply' | 'rollback') are required." }, 400);
  }

  const getRes = await fetch(
    `${SUPABASE_URL}/rest/v1/milepost_ai_patches?id=eq.${encodeURIComponent(body.patchId)}&limit=1`,
    {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${auth.token}`,
      },
    }
  );
  if (!getRes.ok) return c.json({ error: "Patch not found." }, 404);
  const rows = (await getRes.json()) as Array<Record<string, unknown>>;
  const row = rows[0];
  if (!row) return c.json({ error: "Patch not found." }, 404);

  const patchType = String(row.patch_type || "");
  const payload =
    row.live_payload && typeof row.live_payload === "object"
      ? (row.live_payload as Record<string, unknown>)
      : {};

  if (patchType === "catalog_card") {
    if (body.action === "apply") {
      await publishCardPresetToSupabase(auth.token, normalizeCatalogCardPayload(payload, String(row.title || "")));
    } else if (payload.presetId) {
      await fetch(
        `${SUPABASE_URL}/rest/v1/milepost_catalog_cards?preset_id=eq.${encodeURIComponent(String(payload.presetId))}`,
        {
          method: "PATCH",
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${auth.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ is_active: false, updated_at: new Date().toISOString() }),
        }
      );
    }
  }

  const nextStatus = body.action === "apply" ? "applied" : "rolled_back";
  await fetch(
    `${SUPABASE_URL}/rest/v1/milepost_ai_patches?id=eq.${encodeURIComponent(body.patchId)}`,
    {
      method: "PATCH",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${auth.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: nextStatus,
        applied_at: body.action === "apply" ? new Date().toISOString() : null,
      }),
    }
  );

  return c.json({ ok: true, status: nextStatus });
});

// Serve Static SPA Assets with CyberShield security headers for all non-API routes
app.all("*", async (c) => {
  if (c.env.ASSETS) {
    const assetRes = await c.env.ASSETS.fetch(c.req.raw);
    return new Response(assetRes.body, {
      status: assetRes.status,
      statusText: assetRes.statusText,
      headers: new Headers(assetRes.headers),
    });
  }
  return c.notFound();
});

export default app;
