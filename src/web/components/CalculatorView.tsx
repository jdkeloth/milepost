import { useEffect, useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Globe2,
  MapPin,
  Sparkles,
  Wallet,
} from "lucide-react";
import type {
  CardCategory,
  CardProductType,
  PortfolioSummary,
  RewardCard,
  WorkspaceState,
} from "../../shared/types.ts";
import {
  CURRENCY_SYMBOLS,
  convertCurrency,
  formatMoney,
  formatPoints,
  previewSingleTransaction,
} from "../../shared/engine.ts";
import {
  getCardProductType,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { COUNTRIES, type CountryCode } from "../../shared/countries.ts";
import { CreditCardGraphic } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";

interface CalculatorViewProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  countryCode: CountryCode;
  countryName: string;
  countryPrefix: string;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  onNavigateHref: (href: string) => void;
}

type ScenarioTag = NonNullable<CardCategory["groupTag"]>;

const SCENARIOS: { tag: ScenarioTag; label: string; sampleMerchant: string }[] = [
  { tag: "dining", label: "Dining & Restaurants", sampleMerchant: "Dinner for two" },
  { tag: "portal", label: "Partner App Pay (Kris+ / ShopBack)", sampleMerchant: "Merchant via Kris+" },
  { tag: "online", label: "Online Shopping & Travel", sampleMerchant: "E-commerce or Agoda" },
  { tag: "flights", label: "Flights & Airlines", sampleMerchant: "Direct airline ticket" },
  { tag: "hotel", label: "Hotels & Resorts", sampleMerchant: "Boutique stay" },
  { tag: "transport", label: "Transit & Ride-Hailing", sampleMerchant: "Grab / SimplyGo" },
  { tag: "groceries", label: "Supermarkets & Groceries", sampleMerchant: "Weekly groceries" },
  { tag: "general", label: "General Everyday Retail", sampleMerchant: "In-store purchase" },
];

const PRODUCT_BADGE_LABELS: Record<CardProductType, string> = {
  credit: "Credit",
  debit: "Debit",
  loyalty: "Loyalty",
};

function formatRoundingRule(card: RewardCard): string {
  if (card.roundingMode === "exact" || card.blockSize <= 0) {
    return "no bank rounding";
  }
  const blockLabel = formatMoney(card.blockSize, card.currency, card.blockSize % 1 === 0 ? 0 : 2);
  if (card.roundingMode === "round") {
    return `rounds to nearest ${blockLabel} block`;
  }
  return `rounds down per ${blockLabel} block`;
}

function singularUnit(unitName: string): string {
  const lower = unitName.toLowerCase();
  if (lower === "miles") return "mile";
  if (lower === "points") return "point";
  return lower.replace(/s$/, "") || "point";
}

function shortUnit(unitName: string): string {
  const lower = unitName.toLowerCase();
  if (lower === "miles") return "miles";
  if (lower === "points") return "pts";
  return unitName;
}

function formatProgramUnit(programShort: string, unitName: string): string {
  const shortLower = programShort.toLowerCase();
  const unitLower = unitName.toLowerCase();
  if (
    shortLower.includes(unitLower) ||
    shortLower.includes(singularUnit(unitName)) ||
    shortLower.includes("point") ||
    shortLower.includes("reward") ||
    shortLower.includes("mile") ||
    shortLower.includes("cashback")
  ) {
    return programShort;
  }
  return `${programShort} ${unitName}`;
}

export function CalculatorView({
  workspace,
  summary,
  homeCurrency,
  countryCode,
  countryName,
  countryPrefix,
  catalogCards,
  catalogPrograms,
  onNavigateHref,
}: CalculatorViewProps) {
  const regionCurrency =
    countryCode === "global"
      ? homeCurrency
      : COUNTRIES[countryCode]?.currency ?? homeCurrency;

  const [amountStr, setAmountStr] = useState("248.50");
  const [spendCurrency, setSpendCurrency] = useState(regionCurrency);
  const [scenario, setScenario] = useState<ScenarioTag>("dining");
  const [stackRateStr, setStackRateStr] = useState("0");
  const [includeLibrary, setIncludeLibrary] = useState(true);
  const [scopeMode, setScopeMode] = useState<"region" | "global">(
    countryCode === "global" ? "global" : "region"
  );
  const [cardTypeFilter, setCardTypeFilter] = useState<"all" | CardProductType>("all");
  const [showGuide, setShowGuide] = useState(true);

  // Keep spend currency & regional ranking scope synced whenever the active country/region changes
  useEffect(() => {
    setSpendCurrency(regionCurrency);
    setScopeMode(countryCode === "global" ? "global" : "region");
  }, [countryCode, regionCurrency]);

  const amount = parseFloat(amountStr) || 0;
  const stackRate = parseFloat(stackRateStr) || 0;
  const valuationCurrency =
    scopeMode === "region" && countryCode !== "global"
      ? regionCurrency
      : homeCurrency;

  const regionCatalogCount = useMemo(() => {
    if (countryCode === "global") return catalogCards.length;
    return catalogCards.filter((p) => p.countryCode === countryCode).length;
  }, [catalogCards, countryCode]);

  const rankedResults = useMemo(() => {
    interface Candidate {
      id: string;
      owned: boolean;
      card: RewardCard;
      presetMatch?: CardPreset;
      productType: CardProductType;
      cardCountryCode: CountryCode | null;
      programShort: string;
      unitName: string;
      valuationCpp: number;
      unlocked: boolean;
    }

    const candidates: Candidate[] = [];

    for (const card of workspace.cards) {
      const presetMatch = catalogCards.find(
        (p) => p.name.toLowerCase() === card.name.toLowerCase()
      );
      const cardCountry: CountryCode | null = presetMatch?.countryCode ?? null;
      const belongsToRegion =
        scopeMode === "global" ||
        countryCode === "global" ||
        cardCountry === countryCode ||
        (cardCountry === null && card.currency === regionCurrency);

      if (!belongsToRegion) continue;

      const prog = workspace.programs.find((p) => p.id === card.programId);
      const metrics = summary.cardMetricsMap[card.id];
      const productType = getCardProductType({
        cardCategory: card.cardCategory ?? presetMatch?.cardCategory,
        network: presetMatch?.network,
        name: card.name,
      });

      if (cardTypeFilter !== "all" && productType !== cardTypeFilter) continue;

      candidates.push({
        id: card.id,
        owned: true,
        card,
        presetMatch,
        productType,
        cardCountryCode: cardCountry,
        programShort: prog?.shortName ?? "Points",
        unitName: prog?.unitName ?? "points",
        valuationCpp: prog?.valuationCpp ?? 1.8,
        unlocked: !card.unlockEnabled || Boolean(metrics?.unlockUnlocked),
      });
    }

    if (includeLibrary) {
      for (const preset of catalogCards) {
        if (
          scopeMode === "region" &&
          countryCode !== "global" &&
          preset.countryCode !== countryCode
        ) {
          continue;
        }
        if (
          candidates.some(
            (c) => c.card.name.toLowerCase() === preset.name.toLowerCase()
          )
        ) {
          continue;
        }
        const productType = getCardProductType(preset);
        if (cardTypeFilter !== "all" && productType !== cardTypeFilter) continue;

        const prog = catalogPrograms.find(
          (p) => p.presetId === preset.defaultProgramPresetId
        );
        candidates.push({
          id: `preset-${preset.presetId}`,
          owned: false,
          presetMatch: preset,
          productType,
          cardCountryCode: preset.countryCode,
          card: {
            id: `preset-${preset.presetId}`,
            programId: preset.defaultProgramPresetId,
            name: preset.name,
            issuer: preset.issuer,
            currency: preset.currency,
            blockSize: preset.blockSize,
            roundingMode: preset.roundingMode,
            unlockEnabled: preset.unlockEnabled,
            unlockLabel: preset.unlockLabel,
            unlockTarget: preset.unlockTarget,
            unlockPeriod: preset.unlockPeriod,
            unlockBonusType: preset.unlockBonusType,
            unlockLumpSumPoints: preset.unlockLumpSumPoints,
            stackEnabled: preset.stackEnabled,
            stackName: preset.stackName,
            stackTransferNote: preset.stackTransferNote,
            categories: preset.categories,
            accentTone: preset.accentTone,
            cardCategory: productType,
            createdAt: "",
          },
          programShort: prog?.shortName ?? "Points",
          unitName: prog?.unitName ?? "points",
          valuationCpp: prog?.valuationCpp ?? 1.8,
          unlocked: true,
        });
      }
    }

    return candidates
      .map((cand) => {
        const matchedCats = cand.card.categories.filter(
          (c) => c.groupTag === scenario
        );
        const fallbackCat =
          cand.card.categories.find((c) => c.groupTag === "general") ??
          cand.card.categories[cand.card.categories.length - 1];

        const bestCategory =
          [...matchedCats].sort(
            (a, b) => b.rate + b.deferredRate - (a.rate + a.deferredRate)
          )[0] ?? fallbackCat;

        const amountInCardCurrency = convertCurrency(
          amount,
          spendCurrency,
          cand.card.currency
        );

        const preview = previewSingleTransaction(
          cand.card,
          bestCategory.key,
          amountInCardCurrency,
          stackRate
        );

        const activeDeferred = cand.unlocked ? preview.deferredPoints : 0;
        const effectivePoints =
          preview.statementPoints + preview.stackPoints + activeDeferred;
        const estimatedValueInCardCurr =
          (effectivePoints * cand.valuationCpp) / 100;
        const estimatedValueDisplay = convertCurrency(
          estimatedValueInCardCurr,
          cand.card.currency,
          valuationCurrency
        );
        const spendDisplay = convertCurrency(
          amount,
          spendCurrency,
          valuationCurrency
        );
        const returnPct =
          spendDisplay > 0 ? (estimatedValueDisplay / spendDisplay) * 100 : 0;

        return {
          ...cand,
          bestCategory,
          amountInCardCurrency,
          preview,
          activeDeferred,
          effectivePoints,
          effectiveRatePerUnit:
            amountInCardCurrency > 0 ? effectivePoints / amountInCardCurrency : 0,
          estimatedValueDisplay,
          returnPct,
        };
      })
      .sort((a, b) => b.estimatedValueDisplay - a.estimatedValueDisplay);
  }, [
    workspace,
    summary,
    amount,
    spendCurrency,
    scenario,
    stackRate,
    includeLibrary,
    scopeMode,
    cardTypeFilter,
    countryCode,
    regionCurrency,
    valuationCurrency,
    catalogCards,
    catalogPrograms,
  ]);

  const topPick = rankedResults[0];
  const spendSym = CURRENCY_SYMBOLS[spendCurrency] ?? `${spendCurrency} `;

  return (
    <div className="space-y-8">
      {/* Masthead */}
      <section className="pt-2 pb-7 border-b border-[#DDD5C7] flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E8F4F0] border border-[#BBD9CE] text-[#135A4B] text-xs font-bold mb-3">
            <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>
              {scopeMode === "region" && countryCode !== "global"
                ? `${countryName} Best Card Rankings (${regionCurrency})`
                : `Global Best Card Rankings (${valuationCurrency})`}
            </span>
          </div>
          <p className="mp-kicker">Best Card Finder</p>
          <h1 className="font-editorial text-[36px] sm:text-[44px] leading-[1.08] text-[#11100E] mt-1">
            Which card earns the most in{" "}
            {scopeMode === "region" && countryCode !== "global"
              ? countryName
              : "every region"}
            ?
          </h1>
          <p className="text-sm sm:text-[15px] text-[#34312B] max-w-2xl mt-2 leading-relaxed">
            Enter what you are about to pay below. We calculate the exact{" "}
            <strong className="text-[#11100E]">free miles or points you will earn</strong>{" "}
            on every card — including bank rounding rules, delayed monthly bonuses, and
            optional partner app bonuses — and rank them by real reward value.
          </p>
        </div>

        {/* Regional Scope Switcher (Defaults Strictly to User's Active Country/Region) */}
        {countryCode !== "global" && (
          <div className="inline-flex items-center p-1 bg-[#FFFFFF] border border-[#D5CEC0] rounded-[6px] self-start lg:self-end shrink-0">
            <button
              type="button"
              onClick={() => setScopeMode("region")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-[4px] transition cursor-pointer ${
                scopeMode === "region"
                  ? "bg-[#11100E] text-[#FAF7F2]"
                  : "text-[#34312B] hover:bg-[#FAF7F2]"
              }`}
            >
              <MapPin className="w-3.5 h-3.5" strokeWidth={2} />
              <span>
                {countryName} ({regionCatalogCount})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setScopeMode("global")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-[4px] transition cursor-pointer ${
                scopeMode === "global"
                  ? "bg-[#11100E] text-[#FAF7F2]"
                  : "text-[#34312B] hover:bg-[#FAF7F2]"
              }`}
            >
              <Globe2 className="w-3.5 h-3.5" strokeWidth={2} />
              <span>All Global ({catalogCards.length})</span>
            </button>
          </div>
        )}
      </section>

      {/* Controls Panel */}
      <section className="bg-[#FFFFFF] border border-[#DDD5C7] rounded-[6px] p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <label className="mp-label">How Much Are You Spending?</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="mp-input font-mono text-base tabular-nums"
            />
            <p className="text-xs text-[#4A453E] mt-1.5">
              Your total bill amount at checkout.
            </p>
          </div>

          <div>
            <label className="mp-label">Currency You&apos;re Paying In</label>
            <select
              value={spendCurrency}
              onChange={(e) => setSpendCurrency(e.target.value)}
              className="mp-input"
            >
              {Object.entries(CURRENCY_SYMBOLS).map(([code, sym]) => (
                <option key={code} value={code}>
                  {code} ({sym})
                </option>
              ))}
            </select>
            <p className="text-xs text-[#4A453E] mt-1.5">
              Currency shown on the merchant&apos;s receipt.
            </p>
          </div>

          <div>
            <label className="mp-label">What Are You Buying?</label>
            <select
              value={scenario}
              onChange={(e) => {
                const next = e.target.value as ScenarioTag;
                setScenario(next);
                if (next === "portal" && stackRate === 0) setStackRateStr("6");
              }}
              className="mp-input"
            >
              {SCENARIOS.map((s) => (
                <option key={s.tag} value={s.tag}>
                  {s.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-[#4A453E] mt-1.5">
              We match each card&apos;s best bonus category for this spend.
            </p>
          </div>

          <div>
            <label className="mp-label">Extra Partner App Bonus (Optional)</label>
            <select
              value={stackRateStr}
              onChange={(e) => setStackRateStr(e.target.value)}
              className="mp-input"
            >
              <option value="0">None — Card rewards only</option>
              <option value="1">+1 extra pt/mile per {spendSym}1 — Basic Partner App</option>
              <option value="3">+3 extra pts/miles per {spendSym}1 — Everyday Kris+ / ShopBack</option>
              <option value="4.5">+4.5 extra pts/miles per {spendSym}1 — Select Dining / Retail</option>
              <option value="6">+6 extra pts/miles per {spendSym}1 — Featured Kris+ / Rakuten</option>
              <option value="9">+9 extra pts/miles per {spendSym}1 — Top Partner Promo</option>
            </select>
            <p className="text-xs text-[#4A453E] mt-1.5">
              Also paying through Kris+, ShopBack, or Rakuten? This adds those extra bonus points on top of your card (&ldquo;Card + Partner App&rdquo;).
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[#262420] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeLibrary}
                onChange={(e) => setIncludeLibrary(e.target.checked)}
                className="accent-[#11100E] w-4 h-4"
              />
              Include {scopeMode === "region" && countryCode !== "global" ? countryName : "global"} directory cards I don&apos;t carry yet
            </label>

            <div className="inline-flex items-center gap-1 bg-[#FAF7F2] border border-[#DDD5C7] rounded-[5px] p-0.5">
              {(["all", "credit", "debit", "loyalty"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCardTypeFilter(t)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-[4px] transition cursor-pointer ${
                    cardTypeFilter === t
                      ? "bg-[#11100E] text-[#FAF7F2]"
                      : "text-[#34312B] hover:text-[#11100E]"
                  }`}
                >
                  {t === "all" ? "All Types" : PRODUCT_BADGE_LABELS[t]}
                </button>
              ))}
            </div>
          </div>

          {topPick && amount > 0 && (
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#135A4B] bg-[#E8F4F0] border border-[#BBD9CE] px-3.5 py-2 rounded-[5px]">
              <Award className="w-4 h-4 shrink-0" strokeWidth={2.2} />
              <span>
                #1 Best Pick: <strong>{topPick.card.name}</strong> — Earn{" "}
                <span className="font-mono tabular-nums">
                  +{formatPoints(topPick.effectivePoints)} {topPick.unitName}
                </span>{" "}
                (worth ≈{" "}
                <span className="font-mono tabular-nums">
                  {formatMoney(topPick.estimatedValueDisplay, valuationCurrency)}
                </span>{" "}
                / {topPick.returnPct.toFixed(1)}% back)
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Plain-English Guide: How to Read Every Number Below */}
      <section className="bg-[#FFFFFF] border border-[#DDD5C7] rounded-[6px] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          aria-expanded={showGuide}
          className="w-full px-6 py-4 bg-[#FAF7F2] hover:bg-[#F3EDE3] transition flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-[#B8471E] shrink-0" strokeWidth={2.2} />
            <div>
              <p className="text-sm font-bold text-[#11100E]">
                How to read these rankings (Plain-English Guide)
              </p>
              <p className="text-xs text-[#3C3832]">
                What &ldquo;Spend Counted&rdquo;, &ldquo;Total Rewards You Earn&rdquo;, &ldquo;Delayed Bonus&rdquo;, &ldquo;Partner App Bonus&rdquo;, and &ldquo;Est. Reward Value&rdquo; mean
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#11100E] shrink-0">
            {showGuide ? (
              <>
                Hide Guide <ChevronUp className="w-4 h-4" />
              </>
            ) : (
              <>
                Show Guide <ChevronDown className="w-4 h-4" />
              </>
            )}
          </span>
        </button>

        {showGuide && (
          <div className="p-6 border-t border-[#E5DFD3] grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B8471E]">
                1. Spend Counted (Rounding)
              </p>
              <p className="text-xs text-[#262420] leading-relaxed">
                Many banks round your bill <strong>down</strong> to fixed blocks (like every{" "}
                <strong className="font-mono">{spendSym}5</strong> or{" "}
                <strong className="font-mono">{spendSym}1</strong>) before awarding points.
                Leftover cents/dollars that get rounded off earn{" "}
                <strong>0 points</strong> (&ldquo;earns 0 pts&rdquo;).
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#135A4B]">
                2. Total Rewards You Earn
              </p>
              <p className="text-xs text-[#262420] leading-relaxed">
                The <strong>free miles or points you collect</strong> from this purchase —{" "}
                <strong>NOT money you pay</strong> and <strong>NOT points you spend</strong>.
                It adds up: <strong>Instant Card Base</strong> +{" "}
                <strong>Delayed Bank Bonus</strong> (extra bonus credited later once a
                monthly/annual spend target is met) + any optional{" "}
                <strong>Partner App Bonus</strong> (like Kris+ or ShopBack).
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1C3D5E]">
                3. Earn Rate per {spendSym}1 Spent
              </p>
              <p className="text-xs text-[#262420] leading-relaxed">
                How many miles or points you actually earn for every{" "}
                <strong className="font-mono">{spendSym}1</strong> of your bill after bank
                rounding blocks and bonuses are applied.
              </p>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-4 space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9A560E]">
                4. Est. Reward Value (% Back)
              </p>
              <p className="text-xs text-[#262420] leading-relaxed">
                What your earned points are roughly worth in real dollars when redeemed for
                flights, hotels, or rebates (Total Points × cents per point). It is{" "}
                <strong>not an instant discount off your bill</strong> — cards are ranked
                from highest reward value to lowest.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Ranked Full-Card Comparison Showcase */}
      <section className="bg-[#FFFFFF] border border-[#DDD5C7] rounded-[6px] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#DDD5C7] flex flex-wrap items-end justify-between gap-3 bg-[#FAF9F6]">
          <div>
            <p className="mp-kicker">
              Ranked Comparison ·{" "}
              {scopeMode === "region" && countryCode !== "global"
                ? countryName
                : "Global Directory"}
            </p>
            <h2 className="font-editorial text-2xl sm:text-[28px] text-[#11100E] mt-0.5">
              Best cards for your {formatMoney(amount, spendCurrency)} purchase ({rankedResults.length} ranked)
            </h2>
          </div>
          <p className="text-xs font-semibold text-[#3C3832]">
            All numbers show rewards you EARN · Tap any card for full rules
          </p>
        </div>

        {rankedResults.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="font-editorial text-xl text-[#11100E]">
              No matching cards found for this filter
            </p>
            <p className="text-sm text-[#34312B]">
              Try enabling directory cards above, switching card type to &ldquo;All Types&rdquo;, or viewing Global cards.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5DFD3]">
            {rankedResults.map((r, index) => {
              const cardLinkSlug = r.owned
                ? r.card.id
                : r.presetMatch?.presetId ?? r.id.replace(/^preset-/, "");
              const isWinner = index === 0;
              const cardCurrSym = CURRENCY_SYMBOLS[r.card.currency] ?? `${r.card.currency} `;
              const hasBreakdown = r.activeDeferred > 0 || r.preview.stackPoints > 0;
              const unlockSummary =
                r.card.unlockEnabled && r.card.unlockTarget > 0
                  ? r.card.unlockLabel ||
                    `${formatMoney(r.card.unlockTarget, r.card.currency, 0)}/${r.card.unlockPeriod} spend goal`
                  : "";

              return (
                <article
                  key={r.id}
                  className={`p-5 sm:p-6 transition ${
                    isWinner
                      ? "bg-[#F1F8F5] border-l-4 border-l-[#135A4B]"
                      : "hover:bg-[#FAF7F2]"
                  }`}
                >
                  <div className="space-y-4">
                    {/* Top Row: Rank Badge + Full Uncropped Card + Plain-English Summary */}
                    <div className="flex flex-col md:flex-row items-start md:items-center gap-4 sm:gap-5">
                      <div className="flex items-center gap-3 w-full md:w-auto shrink-0">
                        <span
                          className={`inline-flex items-center justify-center font-mono text-xs font-bold px-2.5 py-1.5 rounded-[5px] shrink-0 min-w-[44px] ${
                            isWinner
                              ? "bg-[#135A4B] text-[#FFFFFF]"
                              : "bg-[#F1ECE3] text-[#11100E] border border-[#DDD5C7]"
                          }`}
                        >
                          #{String(index + 1).padStart(2, "0")}
                        </span>

                        {/* Full Card Visual — Visible on Mobile & Desktop, Never Chopped Off */}
                        <PageLink
                          href={`${countryPrefix}/card/${encodeURIComponent(cardLinkSlug)}`}
                          onNavigateHref={onNavigateHref}
                          className="block w-[196px] sm:w-[216px] shrink-0 group focus:outline-none"
                        >
                          <div className="transition-transform duration-200 group-hover:-translate-y-0.5">
                            <CreditCardGraphic
                              presetId={r.presetMatch?.presetId}
                              name={r.card.name}
                              issuer={r.card.issuer}
                              programShort={r.programShort}
                              currency={r.card.currency}
                              visualStyle={r.presetMatch?.visualStyle}
                              network={r.presetMatch?.network}
                              cardTier={r.presetMatch?.cardTier}
                              eager
                            />
                          </div>
                        </PageLink>
                      </div>

                      {/* Card Identity, Matched Bonus Rule & Plain-English Summary */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isWinner && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#135A4B] text-[#FFFFFF]">
                              <Award className="w-3 h-3" strokeWidth={2.2} />
                              Best Pick
                            </span>
                          )}
                          {r.owned ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#11100E] text-[#FAF7F2]">
                              <Wallet className="w-3 h-3" strokeWidth={2} />
                              In Your Wallet
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#EFE9DD] text-[#262420] border border-[#DDD5C7]">
                              {PRODUCT_BADGE_LABELS[r.productType]} · Directory
                            </span>
                          )}
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-[4px] bg-[#FAF7F2] text-[#34312B] border border-[#E5DFD3]">
                            Earns {r.programShort}
                          </span>
                        </div>

                        <PageLink
                          href={`${countryPrefix}/card/${encodeURIComponent(cardLinkSlug)}`}
                          onNavigateHref={onNavigateHref}
                          className="block font-editorial text-xl sm:text-2xl leading-snug text-[#11100E] hover:text-[#B8471E] transition"
                        >
                          {r.card.name}
                        </PageLink>

                        <p className="text-xs font-semibold text-[#34312B]">
                          {r.card.issuer} · Matched category:{" "}
                          <strong className="text-[#11100E]">{r.bestCategory.label}</strong> (
                          <span className="font-mono text-[#135A4B]">
                            {r.bestCategory.rate}× instant
                            {r.bestCategory.deferredRate > 0
                              ? ` + ${r.bestCategory.deferredRate}× bonus credited later`
                              : ""}
                          </span>
                          )
                          {unlockSummary && r.bestCategory.deferredRate > 0 ? (
                            <span className="text-[#9A560E]">
                              {" "}
                              · Bonus unlocks with {unlockSummary}
                            </span>
                          ) : null}
                        </p>

                        {/* 1-Sentence Crystal-Clear Takeaway */}
                        <div className="inline-flex flex-wrap items-center gap-1.5 bg-[#FFFFFF] border border-[#DDD5C7] rounded-[5px] px-3 py-1.5 text-xs text-[#262420]">
                          <Sparkles className="w-3.5 h-3.5 text-[#B8471E] shrink-0" />
                          <span>
                            Pay{" "}
                            <strong className="font-mono text-[#11100E]">
                              {formatMoney(amount, spendCurrency)}
                            </strong>{" "}
                            → you earn{" "}
                            <strong className="font-mono text-[#135A4B]">
                              +{formatPoints(r.effectivePoints)}{" "}
                              {formatProgramUnit(r.programShort, r.unitName)}
                            </strong>{" "}
                            (worth roughly{" "}
                            <strong className="font-mono text-[#11100E]">
                              {formatMoney(r.estimatedValueDisplay, valuationCurrency)}
                            </strong>{" "}
                            in travel/rebate value).
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Row: 4 Self-Explanatory Breakdown Boxes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 pt-1">
                      {/* Box 1: Spend Counted & Bank Rounding */}
                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] px-3.5 py-3 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#262420]">
                          1. Spend Counted
                        </p>
                        <p className="font-mono text-sm font-bold text-[#11100E] tabular-nums">
                          {formatMoney(r.preview.qualifyingSpend, r.card.currency)}{" "}
                          <span className="font-sans text-xs font-medium text-[#4A453E]">
                            of {formatMoney(r.amountInCardCurrency, r.card.currency)}
                          </span>
                        </p>
                        <p className="text-xs text-[#34312B] leading-snug">
                          {r.preview.wastedSpend > 0.005 ? (
                            <>
                              <strong className="font-mono text-[#B8471E]">
                                {formatMoney(r.preview.wastedSpend, r.card.currency)} earns 0 pts
                              </strong>{" "}
                              ({formatRoundingRule(r.card)})
                            </>
                          ) : (
                            <>
                              <strong className="text-[#135A4B]">Every cent counts</strong> (
                              {formatRoundingRule(r.card)})
                            </>
                          )}
                        </p>
                      </div>

                      {/* Box 2: Total Rewards You Earn (Plain-English Breakdown — Zero "def." Jargon!) */}
                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] px-3.5 py-3 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#262420]">
                          2. Total Rewards You Earn
                        </p>
                        <p className="font-mono text-sm font-bold text-[#135A4B] tabular-nums">
                          +{formatPoints(r.effectivePoints)} {r.unitName}
                        </p>
                        {hasBreakdown ? (
                          <ul className="text-xs text-[#262420] space-y-0.5 leading-snug">
                            <li>
                              <strong className="font-mono">
                                {formatPoints(r.preview.statementPoints)}
                              </strong>{" "}
                              instant base from card
                            </li>
                            {r.activeDeferred > 0 && (
                              <li>
                                <strong className="font-mono text-[#135A4B]">
                                  +{formatPoints(r.activeDeferred)}
                                </strong>{" "}
                                bank bonus credited later
                              </li>
                            )}
                            {r.preview.stackPoints > 0 && (
                              <li>
                                <strong className="font-mono text-[#B8471E]">
                                  +{formatPoints(r.preview.stackPoints)}
                                </strong>{" "}
                                extra from partner app
                              </li>
                            )}
                          </ul>
                        ) : r.preview.deferredPoints > 0 && !r.unlocked ? (
                          <p className="text-xs text-[#9A560E] leading-snug">
                            Instant base from card. Unlock{" "}
                            <strong className="font-mono">
                              +{formatPoints(r.preview.deferredPoints)}
                            </strong>{" "}
                            more bonus {r.unitName} once {unlockSummary || "spend goal"} is met.
                          </p>
                        ) : (
                          <p className="text-xs text-[#34312B] leading-snug">
                            Earned directly on your card statement (free rewards, not money paid).
                          </p>
                        )}
                      </div>

                      {/* Box 3: Earn Rate per $1 */}
                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] px-3.5 py-3 space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#262420]">
                          3. Earn Rate per {cardCurrSym}1
                        </p>
                        <p className="font-mono text-sm font-bold text-[#11100E] tabular-nums">
                          {r.effectiveRatePerUnit.toFixed(2)} {shortUnit(r.unitName)} / {cardCurrSym}1
                        </p>
                        <p className="text-xs text-[#34312B] leading-snug">
                          You earn{" "}
                          <strong className="font-mono">
                            {r.effectiveRatePerUnit.toFixed(2)}
                          </strong>{" "}
                          {r.unitName} for every{" "}
                          <strong className="font-mono">{cardCurrSym}1</strong> spent (after rounding).
                        </p>
                      </div>

                      {/* Box 4: Estimated Reward Value */}
                      <div
                        className={`rounded-[6px] px-3.5 py-3 border space-y-1 ${
                          isWinner
                            ? "bg-[#135A4B] border-[#135A4B] text-[#FFFFFF]"
                            : "bg-[#11100E] border-[#11100E] text-[#FAF7F2]"
                        }`}
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#DFB878]">
                          4. Est. Reward Value
                        </p>
                        <p className="font-mono text-base font-bold tabular-nums">
                          ≈ {formatMoney(r.estimatedValueDisplay, valuationCurrency)}
                        </p>
                        <p className="text-xs font-semibold opacity-95 leading-snug">
                          <span className="font-mono">{r.returnPct.toFixed(1)}%</span> back in
                          reward value (valued at{" "}
                          <span className="font-mono">{r.valuationCpp.toFixed(2)}¢</span> per{" "}
                          {singularUnit(r.unitName)})
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
