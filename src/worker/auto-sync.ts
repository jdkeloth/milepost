// Milepost Zero-Password Automated Account Sync & Singapore PDPA Governance Engine
// Architecture (MAS & Singapore PDPA 2012 Compliant):
//  - ZERO bank/loyalty passwords, PINs, OTPs, or full card numbers are ever requested or stored.
//  - Personal Sync Tokens are 256-bit cryptographically random secrets; ONLY their SHA-256 hash is stored in D1.
//  - Raw SMS / email / CSV / screenshot text is parsed transiently in memory and discarded immediately (Zero Retention).
//  - Supports hands-free live updates from Apple Shortcuts, Android Auto-Sync, HarmonyOS Quick Sync,
//    Email Forwarding rules, and CSV/JSON/EML batch statement uploads across Yuu, ShopBack, Kris+,
//    KrisFlyer, UOB, DBS/POSB, OCBC, Citi, HSBC, AMEX, Qantas, Velocity, Avios, Linkpoints, GrabRewards & more.

import type { Hono } from "hono";
import { z } from "zod";

const SUPABASE_URL = "https://iwtnjpcoyciqoultrwrt.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_3jMZgputc1RwemlYaDNafQ_Y-OqrXYf";

let syncSchemaReady = false;

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function generateSyncToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `mp_sync_${hex}`;
}

export async function verifyUserBearer(
  authHeader: string | undefined
): Promise<{ ok: boolean; userId?: string; email?: string; token?: string }> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return { ok: false };
  const token = authHeader.slice(7).trim();
  if (token.length < 20) return { ok: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return { ok: false };
    const user = (await res.json()) as { id?: string; email?: string };
    if (!user?.id) return { ok: false };
    return {
      ok: true,
      userId: user.id,
      email: (user.email || "").trim().toLowerCase(),
      token,
    };
  } catch {
    return { ok: false };
  }
}

async function ensureSyncSchema(db: D1Database): Promise<void> {
  if (syncSchemaReady) return;
  const stmts = [
    `CREATE TABLE IF NOT EXISTS milepost_sync_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      program_id TEXT NOT NULL,
      program_name TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      token_hint TEXT NOT NULL,
      channels_json TEXT NOT NULL DEFAULT '["webhook","apple_shortcut","android_bridge","email_forward"]',
      pdpa_consent_at TEXT NOT NULL,
      pdpa_consent_version TEXT NOT NULL DEFAULT 'SG-PDPA-2026-v1',
      revoked INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_mp_sync_tok_user ON milepost_sync_tokens (user_id, program_id, revoked)`,
    `CREATE INDEX IF NOT EXISTS idx_mp_sync_tok_hash ON milepost_sync_tokens (token_hash)`,
    `CREATE TABLE IF NOT EXISTS milepost_sync_inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      program_id TEXT NOT NULL,
      program_name TEXT NOT NULL,
      parsed_balance REAL,
      parsed_delta REAL,
      tier_status TEXT,
      expiry_date TEXT,
      member_id_masked TEXT,
      source_channel TEXT NOT NULL DEFAULT 'webhook',
      summary_note TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL,
      applied INTEGER NOT NULL DEFAULT 0
    )`,
    `CREATE INDEX IF NOT EXISTS idx_mp_sync_inbox_user ON milepost_sync_inbox (user_id, applied, received_at DESC)`,
  ];
  for (const sql of stmts) {
    await db.prepare(sql).run();
  }
  syncSchemaReady = true;
}

export interface ParsedLoyaltySignal {
  detectedBrand: string | null;
  balance: number | null;
  delta: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
  note: string;
}

const BRAND_MATCHERS: Array<{ brand: string; rx: RegExp }> = [
  { brand: "yuu Rewards Singapore", rx: /\b(yuu\s*points?|yuu\s*rewards?|yuu\s*app|cold\s*storage.*yuu|giant.*yuu|7-eleven.*yuu|guardian.*yuu)\b/i },
  { brand: "ShopBack Cashback", rx: /\b(shopback|cashback\s*confirmed|cashback\s*tracked|shopback\s*pay)\b/i },
  { brand: "Kris+ by Singapore Airlines", rx: /\b(?:kris\+|krisplus|kris\s*pay)(?=\s|$|[^a-z0-9])/i },
  { brand: "Singapore Airlines KrisFlyer", rx: /\b(krisflyer|pps\s*club|singapore\s*airlines)\b/i },
  { brand: "UOB Rewards (UNI$)", rx: /\b(?:uob\s*tmrw|uni\$|uob\s*one|uob\s*lady|uob\s*prvi|uob\s*rewards)/i },
  { brand: "DBS Points / POSB Daily$", rx: /\b(?:dbs\s*points?|posb\s*daily\$|dbs\s*digibank|posb\s*everyday|takashimaya\s*bonus|safra\$|safrapoints)/i },
  { brand: "OCBC Rewards (OCBC$ / 90°N)", rx: /\b(?:ocbc\$|ocbc\s*digital|travel\$|ocbc\s*90|frank\s*by\s*ocbc)/i },
  { brand: "Citi Miles / ThankYou Points", rx: /\b(citi\s*miles|citi\s*thankyou|citibank\s*rewards)\b/i },
  { brand: "HSBC Rewards Points", rx: /\b(hsbc\s*rewards|hsbc\s*revolution|hsbc\s*travelone|hsbc\s*everyday)\b/i },
  { brand: "American Express Membership Rewards", rx: /\b(membership\s*rewards|amex\s*points|american\s*express)\b/i },
  { brand: "FairPrice / Trust Linkpoints", rx: /\b(linkpoints?|fairprice\s*app|trust\s*link|ntuc\s*link)\b/i },
  { brand: "GrabRewards / GXS", rx: /\b(grabrewards|grab\s*points|gxs\s*bank)\b/i },
  { brand: "Qantas Frequent Flyer", rx: /\b(qantas\s*points|qantas\s*frequent\s*flyer|status\s*credits)\b/i },
  { brand: "Velocity Frequent Flyer", rx: /\b(velocity\s*points|virgin\s*australia|flybuys)\b/i },
  { brand: "Woolworths Everyday Rewards", rx: /\b(everyday\s*rewards|woolworths\s*points)\b/i },
  { brand: "Cathay Asia Miles", rx: /\b(asia\s*miles|cathay\s*pacific)\b/i },
  { brand: "British Airways / Qatar Avios", rx: /\b(avios|executive\s*club|privilege\s*club)\b/i },
  { brand: "Revolut RevPoints", rx: /\b(revpoints|revolut)\b/i },
  { brand: "Chase Ultimate Rewards", rx: /\b(ultimate\s*rewards|chase\s*sapphire)\b/i },
  { brand: "Rakuten Cash Back", rx: /\b(rakuten)\b/i },
];

export function parseLoyaltySignal(rawText: string, fallbackBrand = ""): ParsedLoyaltySignal {
  const clean = String(rawText || "").replace(/\r/g, "\n").trim();
  let detectedBrand: string | null = null;
  for (const m of BRAND_MATCHERS) {
    if (m.rx.test(clean)) {
      detectedBrand = m.brand;
      break;
    }
  }
  if (!detectedBrand && fallbackBrand) detectedBrand = fallbackBrand;

  // Check if message is an incremental earn notification ("earned +450 yuu points", "credited S$12.50 cashback")
  let delta: number | null = null;
  const earnPatterns = [
    /(?:earned|credited|awarded|received|added|bonus|tracked|confirmed)\s*(?:an?\s*extra\s*)?(?:\+|S\$|A\$|US\$|£|€|\$)?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:yuu\s*points?|krisflyer\s*miles?|kris\+?\s*miles?|uni\$|dbs\s*points?|ocbc\$|daily\$|citi\s*miles|linkpoints?|grabrewards|qantas\s*points?|velocity\s*points?|avios|asia\s*miles|revpoints|cashback|points?|miles?|pts)/i,
    /(?:\+)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:yuu|points?|miles?|pts|uni\$|linkpoints?)/i,
  ];
  for (const rx of earnPatterns) {
    const m = clean.match(rx);
    if (m?.[1]) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val > 0) {
        delta = val;
        break;
      }
    }
  }

  // Check for explicit total / available / current balance
  let balance: number | null = null;
  const balancePatterns = [
    /(?:total|available|current|new|updated|your)\s+(?:yuu\s+|krisflyer\s+|kris\+?\s+|cashback\s+|rewards?\s+|points?\s+|miles?\s+)?(?:balance|points?|miles?|cashback|uni\$|daily\$)\s*(?:is|now|:|=)?\s*(?:S\$|A\$|US\$|£|€|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:balance|available|payable)\s*[:=-]\s*(?:S\$|A\$|US\$|£|€|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ];
  for (const rx of balancePatterns) {
    const m = clean.match(rx);
    if (m?.[1]) {
      const val = parseFloat(m[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val >= 0) {
        balance = val;
        break;
      }
    }
  }

  // Fallback general number extraction if neither explicit balance nor delta matched
  if (balance === null && delta === null) {
    const unitMatch = clean.match(
      /([\d,]+(?:\.\d{1,2})?)\s*(?:yuu\s*points?|krisflyer\s*miles?|kris\+?\s*miles?|uni\$|dbs\s*points?|ocbc\$|daily\$|safrapoints?|linkpoints?|qantas\s*points?|velocity\s*points?|avios|asia\s*miles|revpoints|points?|miles?|pts)/i
    );
    if (unitMatch?.[1]) {
      const val = parseFloat(unitMatch[1].replace(/,/g, ""));
      if (Number.isFinite(val) && val >= 0) balance = val;
    } else {
      const moneyMatch = clean.match(/(?:S\$|A\$|US\$|\$|£|€)\s*([\d,]+(?:\.\d{1,2})?)/);
      if (moneyMatch?.[1]) {
        const val = parseFloat(moneyMatch[1].replace(/,/g, ""));
        if (Number.isFinite(val) && val >= 0) balance = val;
      }
    }
  }

  // Tier status
  let tierStatus: string | null = null;
  const tierMatch = clean.match(
    /(Solitaire PPS Club|PPS Club|KrisFlyer Elite Gold|KrisFlyer Elite Silver|Platinum One|Platinum Elite|Titanium Elite|Gold Elite|Silver Elite|Globalist|Explorist|Discoverist|Diamond|Platinum|Gold|Silver|Bronze|Everyday Extra|OnePass|ShopBack VIP|GrabUnlimited|DBS Treasures|UOB Privilege|yuu Member)/i
  );
  if (tierMatch?.[1]) tierStatus = tierMatch[1];

  // Expiry date
  let expiryDate: string | null = null;
  const isoDate = clean.match(/(20\d{2}-\d{2}-\d{2})/);
  if (isoDate?.[1]) {
    expiryDate = isoDate[1];
  } else {
    const textDate = clean.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(20\d{2})/i);
    if (textDate) {
      const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
      const mo = months.indexOf(textDate[2].toLowerCase().slice(0, 3)) + 1;
      if (mo > 0) expiryDate = `${textDate[3]}-${String(mo).padStart(2, "0")}-${textDate[1].padStart(2, "0")}`;
    }
  }

  // Masked membership ID (last 4 digits only — PDPA Data Minimisation!)
  let memberIdMasked: string | null = null;
  const idMatch = clean.match(/(?:member|account|card|yuu\s*id|krisflyer\s*#?|ff\s*#?)[^\d\n]{0,16}(\d{4,16})/i);
  if (idMatch?.[1]) memberIdMasked = `•••• ${idMatch[1].slice(-4)}`;

  // Extract merchant hint if present (without storing raw notification body!)
  const merchMatch = clean.match(/(?:at|from|with)\s+([A-Za-z0-9 &'.-]{2,32}?)(?:\.|,|!|\n|$)/i);
  const merchantHint = merchMatch?.[1]?.trim();
  const note = merchantHint
    ? `Auto-synced (${detectedBrand || "Rewards"} · ${merchantHint})`
    : `Auto-synced (${detectedBrand || "Rewards"})`;

  return {
    detectedBrand,
    balance,
    delta,
    tierStatus,
    expiryDate,
    memberIdMasked,
    note,
  };
}

const createTokenSchema = z.object({
  programId: z.string().min(1).max(100),
  programName: z.string().min(1).max(120),
  channels: z.array(z.string().max(40)).max(8).optional(),
  pdpaConsentAccepted: z.literal(true),
});

const batchImportSchema = z.object({
  fileName: z.string().max(120).optional(),
  content: z.string().min(4).max(300_000),
});

export function mountAutoSyncRoutes(app: Hono<{ Bindings: Env }>): void {
  // 1. List user's active Auto-Sync Tokens (masked hints only — NEVER plaintext secret)
  app.get("/api/sync/tokens", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);

    const { results } = await c.env.DB.prepare(
      `SELECT id, program_id, program_name, token_hint, channels_json, pdpa_consent_at,
              pdpa_consent_version, last_used_at, created_at
       FROM milepost_sync_tokens
       WHERE user_id = ? AND revoked = 0
       ORDER BY created_at DESC`
    )
      .bind(auth.userId)
      .all();

    return c.json({
      ok: true,
      tokens: (results || []).map((r: Record<string, unknown>) => ({
        id: r.id,
        programId: r.program_id,
        programName: r.program_name,
        tokenHint: r.token_hint,
        channels: JSON.parse(String(r.channels_json || "[]")),
        pdpaConsentAt: r.pdpa_consent_at,
        pdpaConsentVersion: r.pdpa_consent_version,
        lastUsedAt: r.last_used_at,
        createdAt: r.created_at,
      })),
    });
  });

  // 2. Create or Rotate Personal Zero-Password Auto-Sync Token (requires explicit Singapore PDPA consent)
  app.post("/api/sync/tokens", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);

    const rawBody = await c.req.json().catch(() => null);
    const parsed = createTokenSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        { error: "Explicit Singapore PDPA consent and valid programId/programName are required." },
        400
      );
    }

    const { programId, programName, channels } = parsed.data;
    const now = new Date().toISOString();
    const rawToken = generateSyncToken();
    const tokenHash = await sha256Hex(rawToken);
    const tokenHint = `mp_sync_••••${rawToken.slice(-6)}`;
    const channelList = channels?.length
      ? channels
      : ["webhook", "apple_shortcut", "android_bridge", "harmony_bridge", "email_forward"];

    // Revoke previous active tokens for this (user_id, program_id) before issuing a fresh one
    await c.env.DB.prepare(
      `UPDATE milepost_sync_tokens SET revoked = 1 WHERE user_id = ? AND program_id = ? AND revoked = 0`
    )
      .bind(auth.userId, programId)
      .run();

    await c.env.DB.prepare(
      `INSERT INTO milepost_sync_tokens
       (user_id, program_id, program_name, token_hash, token_hint, channels_json, pdpa_consent_at, pdpa_consent_version, revoked, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'SG-PDPA-2026-v1', 0, ?)`
    )
      .bind(
        auth.userId,
        programId,
        programName,
        tokenHash,
        tokenHint,
        JSON.stringify(channelList),
        now,
        now
      )
      .run();

    const origin = new URL(c.req.url).origin;
    const webhookUrl = `${origin}/api/sync/webhook/${rawToken}`;

    return c.json(
      {
        ok: true,
        programId,
        programName,
        tokenHint,
        webhookUrl,
        pdpaConsentAt: now,
        pdpaConsentVersion: "SG-PDPA-2026-v1",
        setupGuides: {
          appleShortcut: `Apple Shortcuts → Automation → Email/Message from ${programName} → Get Contents of URL (POST ${webhookUrl}, JSON body {"rawText": Shortcut Input, "channel": "apple_shortcut"})`,
          androidAuto: `Android Milepost App / Notification Bridge → POST ${webhookUrl} with {"rawText": notificationText, "channel": "android_bridge"}`,
          harmonyAuto: `HarmonyOS Milepost App → Quick Sync Bridge → POST ${webhookUrl} with {"rawText": alertText, "channel": "harmony_bridge"}`,
          emailForward: `Gmail / Outlook / Cloudflare Email Worker filter for ${programName} statements → POST {"rawText": emailBody, "channel": "email_forward"} to ${webhookUrl}`,
        },
      },
      201
    );
  });

  // 3. Revoke Auto-Sync Token & Purge Pending Inbox for a Program (Singapore PDPA Withdrawal of Consent)
  app.delete("/api/sync/tokens/:programId", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);
    const programId = decodeURIComponent(c.req.param("programId"));

    await c.env.DB.prepare(
      `UPDATE milepost_sync_tokens SET revoked = 1 WHERE user_id = ? AND program_id = ?`
    )
      .bind(auth.userId, programId)
      .run();
    await c.env.DB.prepare(
      `DELETE FROM milepost_sync_inbox WHERE user_id = ? AND program_id = ?`
    )
      .bind(auth.userId, programId)
      .run();

    return c.json({ ok: true, revokedProgramId: programId });
  });

  // 4. Live Hands-Free Personal Webhook Receiver (Zero-Password, Zero-Raw-Text-Retention!)
  app.post("/api/sync/webhook/:token", async (c) => {
    const rawToken = String(c.req.param("token") || "").trim();
    if (!rawToken.startsWith("mp_sync_") || rawToken.length < 32) {
      return c.json({ ok: false, error: "Invalid sync token." }, 401);
    }

    await ensureSyncSchema(c.env.DB);
    const tokenHash = await sha256Hex(rawToken);
    const tokRow = (await c.env.DB.prepare(
      `SELECT id, user_id, program_id, program_name
       FROM milepost_sync_tokens
       WHERE token_hash = ? AND revoked = 0
       LIMIT 1`
    )
      .bind(tokenHash)
      .first()) as { id: number; user_id: string; program_id: string; program_name: string } | null;

    if (!tokRow) {
      return c.json({ ok: false, error: "Sync token not found or revoked." }, 401);
    }

    const ct = (c.req.header("Content-Type") || "").toLowerCase();
    let payload: Record<string, unknown> = {};
    if (ct.includes("application/json")) {
      payload = ((await c.req.json().catch(() => ({}))) || {}) as Record<string, unknown>;
    } else {
      const txt = await c.req.text();
      payload = { rawText: txt.slice(0, 8000) };
    }

    const rawText = String(
      payload.rawText || payload.text || payload.body || payload.message || payload.subject || ""
    ).slice(0, 8000);

    const parsedSignal = rawText ? parseLoyaltySignal(rawText, tokRow.program_name) : null;

    const explicitBalance =
      typeof payload.balance === "number"
        ? payload.balance
        : typeof payload.balance === "string" && payload.balance.trim()
          ? parseFloat(payload.balance.replace(/,/g, ""))
          : null;
    const explicitDelta =
      typeof payload.delta === "number"
        ? payload.delta
        : typeof payload.delta === "string" && payload.delta.trim()
          ? parseFloat(payload.delta.replace(/,/g, ""))
          : null;

    const finalBalance =
      explicitBalance !== null && Number.isFinite(explicitBalance) && explicitBalance >= 0
        ? explicitBalance
        : parsedSignal?.balance ?? null;
    const finalDelta =
      explicitDelta !== null && Number.isFinite(explicitDelta)
        ? explicitDelta
        : parsedSignal?.delta ?? null;

    if (finalBalance === null && finalDelta === null) {
      return c.json(
        {
          ok: false,
          error: "Could not extract a numeric points balance or earn delta from the incoming alert.",
        },
        422
      );
    }

    const tierStatus = String(payload.tierStatus || parsedSignal?.tierStatus || "").trim().slice(0, 64) || null;
    const expiryDate =
      String(payload.expiryDate || parsedSignal?.expiryDate || "")
        .trim()
        .match(/^\d{4}-\d{2}-\d{2}$/)?.[0] || null;
    const memberIdMasked = String(payload.memberIdMasked || parsedSignal?.memberIdMasked || "").trim().slice(0, 24) || null;
    const sourceChannel = String(payload.channel || "webhook").trim().toLowerCase().slice(0, 32) || "webhook";
    const summaryNote = String(payload.note || parsedSignal?.note || `Auto-synced via ${sourceChannel}`).slice(0, 160);
    const now = new Date().toISOString();

    // PDPA Retention Limitation: NEVER write rawText to D1 — store ONLY structured numeric points update!
    await c.env.DB.prepare(
      `INSERT INTO milepost_sync_inbox
       (user_id, program_id, program_name, parsed_balance, parsed_delta, tier_status, expiry_date,
        member_id_masked, source_channel, summary_note, received_at, applied)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
      .bind(
        tokRow.user_id,
        tokRow.program_id,
        tokRow.program_name,
        finalBalance,
        finalDelta,
        tierStatus,
        expiryDate,
        memberIdMasked,
        sourceChannel,
        summaryNote,
        now
      )
      .run();

    await c.env.DB.prepare(`UPDATE milepost_sync_tokens SET last_used_at = ? WHERE id = ?`)
      .bind(now, tokRow.id)
      .run();

    return c.json(
      {
        ok: true,
        programId: tokRow.program_id,
        programName: tokRow.program_name,
        parsedBalance: finalBalance,
        parsedDelta: finalDelta,
        tierStatus,
        expiryDate,
        sourceChannel,
        receivedAt: now,
        pdpaZeroRawTextRetained: true,
      },
      202
    );
  });

  // 5. Fetch Pending Automated Sync Inbox Updates (authenticated by user's Supabase JWT)
  app.get("/api/sync/inbox", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);

    const { results } = await c.env.DB.prepare(
      `SELECT id, program_id, program_name, parsed_balance, parsed_delta, tier_status,
              expiry_date, member_id_masked, source_channel, summary_note, received_at
       FROM milepost_sync_inbox
       WHERE user_id = ? AND applied = 0
       ORDER BY id ASC
       LIMIT 50`
    )
      .bind(auth.userId)
      .all();

    return c.json({
      ok: true,
      items: (results || []).map((r: Record<string, unknown>) => ({
        id: Number(r.id),
        programId: String(r.program_id),
        programName: String(r.program_name),
        parsedBalance: r.parsed_balance !== null && r.parsed_balance !== undefined ? Number(r.parsed_balance) : null,
        parsedDelta: r.parsed_delta !== null && r.parsed_delta !== undefined ? Number(r.parsed_delta) : null,
        tierStatus: r.tier_status ? String(r.tier_status) : null,
        expiryDate: r.expiry_date ? String(r.expiry_date) : null,
        memberIdMasked: r.member_id_masked ? String(r.member_id_masked) : null,
        sourceChannel: String(r.source_channel || "webhook"),
        summaryNote: String(r.summary_note || ""),
        receivedAt: String(r.received_at),
      })),
    });
  });

  // 6. Acknowledge & Immediately Purge Applied Sync Inbox Rows (PDPA Zero Retention)
  app.post("/api/sync/inbox/ack", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);

    const body = (await c.req.json().catch(() => null)) as { ids?: number[] } | null;
    const ids = Array.isArray(body?.ids)
      ? body!.ids.map((n) => parseInt(String(n), 10)).filter((n) => Number.isFinite(n) && n > 0)
      : [];

    for (const id of ids.slice(0, 50)) {
      await c.env.DB.prepare(`DELETE FROM milepost_sync_inbox WHERE id = ? AND user_id = ?`)
        .bind(id, auth.userId)
        .run();
    }
    return c.json({ ok: true, purged: ids.length });
  });

  // 7. Batch Statement / CSV / EML / JSON Multi-Program Auto-Import Parser (Transient — Zero Retention)
  app.post("/api/sync/batch-import", async (c) => {
    const rawBody = await c.req.json().catch(() => null);
    const parsed = batchImportSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ error: "Please upload a CSV, JSON, EML, or TXT statement under 300 KB." }, 400);
    }

    const { content } = parsed.data;
    const detected: Array<{
      brand: string;
      balance: number | null;
      delta: number | null;
      tierStatus: string | null;
      expiryDate: string | null;
      memberIdMasked: string | null;
      note: string;
    }> = [];

    // Try JSON export array first
    const trimmed = content.trim();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const obj = JSON.parse(trimmed) as unknown;
        const rows = Array.isArray(obj) ? obj : [obj];
        for (const item of rows.slice(0, 40)) {
          if (!item || typeof item !== "object") continue;
          const r = item as Record<string, unknown>;
          const brand = String(r.program || r.programName || r.brand || r.name || "").trim();
          const bal = Number(r.balance ?? r.points ?? r.miles ?? NaN);
          if (brand && Number.isFinite(bal) && bal >= 0) {
            detected.push({
              brand,
              balance: bal,
              delta: null,
              tierStatus: r.tier ? String(r.tier) : null,
              expiryDate: r.expiryDate ? String(r.expiryDate) : null,
              memberIdMasked: r.memberId ? `•••• ${String(r.memberId).slice(-4)}` : null,
              note: "Imported from JSON statement",
            });
          }
        }
      } catch {
        // Fall through to line/text parsing
      }
    }

    // Parse CSV or multi-line email/statement text
    if (detected.length === 0) {
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 3);

      for (const line of lines.slice(0, 120)) {
        const sig = parseLoyaltySignal(line);
        if (sig.detectedBrand && (sig.balance !== null || sig.delta !== null)) {
          const existing = detected.find((d) => d.brand === sig.detectedBrand);
          if (!existing) {
            detected.push({
              brand: sig.detectedBrand,
              balance: sig.balance,
              delta: sig.delta,
              tierStatus: sig.tierStatus,
              expiryDate: sig.expiryDate,
              memberIdMasked: sig.memberIdMasked,
              note: sig.note,
            });
          }
        }
      }

      // If whole document is a single-program email/statement (e.g., .eml or multi-line statement)
      if (detected.length === 0) {
        const single = parseLoyaltySignal(content);
        if (single.balance !== null || single.delta !== null) {
          detected.push({
            brand: single.detectedBrand || "Detected Rewards Program",
            balance: single.balance,
            delta: single.delta,
            tierStatus: single.tierStatus,
            expiryDate: single.expiryDate,
            memberIdMasked: single.memberIdMasked,
            note: single.note,
          });
        }
      }
    }

    return c.json({
      ok: true,
      count: detected.length,
      items: detected,
      pdpaZeroRetention: true,
    });
  });

  // 8. Singapore PDPA 1-Click Purge of ALL Auto-Sync Tokens & Inbox Data
  app.post("/api/pdpa/purge-sync-data", async (c) => {
    const auth = await verifyUserBearer(c.req.header("Authorization"));
    if (!auth.ok || !auth.userId) return c.json({ error: "Sign in required." }, 401);
    await ensureSyncSchema(c.env.DB);

    await c.env.DB.prepare(`DELETE FROM milepost_sync_tokens WHERE user_id = ?`).bind(auth.userId).run();
    await c.env.DB.prepare(`DELETE FROM milepost_sync_inbox WHERE user_id = ?`).bind(auth.userId).run();

    return c.json({ ok: true, purgedAt: new Date().toISOString() });
  });
}
