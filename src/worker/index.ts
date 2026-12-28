import { Hono } from "hono";
import { z } from "zod";
import { mapIsoToCountryCode } from "../shared/countries.ts";

const SUPABASE_URL = "https://iwtnjpcoyciqoultrwrt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3jMZgputc1RwemlYaDNafQ_Y-OqrXYf";

const app = new Hono<{ Bindings: Env }>();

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

export default app;
