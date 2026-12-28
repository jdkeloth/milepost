import { Hono } from "hono";
import { z } from "zod";
import { mapIsoToCountryCode } from "../shared/countries.ts";

const app = new Hono<{ Bindings: Env }>();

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

export default app;
