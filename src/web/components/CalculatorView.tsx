import { useEffect, useMemo, useState } from "react";
import { Award, Globe2, MapPin, Wallet } from "lucide-react";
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
  { tag: "portal", label: "Kris+ / App Pay Stack", sampleMerchant: "Merchant via Kris+" },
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
          effectiveMpd:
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

  return (
    <div className="space-y-10">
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
            Best card in {scopeMode === "region" && countryCode !== "global" ? countryName : "every region"}
          </h1>
          <p className="text-sm sm:text-[15px] text-[#34312B] max-w-2xl mt-2 leading-relaxed">
            Ranked specifically for your selected location — comparing exact rounding blocks,
            portal stacks, unlock bonuses, and real cents-per-point return before you pay.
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
            <label className="mp-label">Purchase Amount</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="mp-input font-mono text-base tabular-nums"
            />
          </div>

          <div>
            <label className="mp-label">Billing Currency</label>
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
          </div>

          <div>
            <label className="mp-label">Merchant Category</label>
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
          </div>

          <div>
            <label className="mp-label">Optional Portal Stack (mpd)</label>
            <select
              value={stackRateStr}
              onChange={(e) => setStackRateStr(e.target.value)}
              className="mp-input"
            >
              <option value="0">No portal stack (Card only)</option>
              <option value="1">+1.0 mpd — Base Shopping Portal</option>
              <option value="3">+3.0 mpd — Everyday Kris+ / eStore</option>
              <option value="4.5">+4.5 mpd — Select Dining / Retail</option>
              <option value="6">+6.0 mpd — Featured Kris+ / Rakuten</option>
              <option value="9">+9.0 mpd — Top Kris+ Partner</option>
            </select>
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
                #1 Best Pick: <strong>{topPick.card.name}</strong> —{" "}
                <span className="font-mono tabular-nums">
                  {formatPoints(topPick.effectivePoints)} {topPick.unitName} (
                  {topPick.returnPct.toFixed(1)}% back)
                </span>
              </span>
            </div>
          )}
        </div>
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
              Estimated return by card ({rankedResults.length} ranked)
            </h2>
          </div>
          <p className="text-xs font-semibold text-[#3C3832]">
            Tap any card to open its full earn rules &amp; transfer partners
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
              return (
                <article
                  key={r.id}
                  className={`p-5 sm:p-6 transition ${
                    isWinner
                      ? "bg-[#F1F8F5] border-l-4 border-l-[#135A4B]"
                      : "hover:bg-[#FAF7F2]"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-6">
                    {/* Left: Rank Badge + Full Uncropped Physical Card Showcase */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 lg:w-[44%] shrink-0">
                      <div className="flex items-center gap-3 w-full sm:w-auto">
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

                      {/* Card Title, Badges & Matched Earn Rule */}
                      <div className="min-w-0 flex-1 space-y-1.5">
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
                              In Wallet
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[4px] bg-[#EFE9DD] text-[#262420] border border-[#DDD5C7]">
                              {PRODUCT_BADGE_LABELS[r.productType]} · Directory
                            </span>
                          )}
                        </div>

                        <PageLink
                          href={`${countryPrefix}/card/${encodeURIComponent(cardLinkSlug)}`}
                          onNavigateHref={onNavigateHref}
                          className="block font-editorial text-xl leading-snug text-[#11100E] hover:text-[#B8471E] transition"
                        >
                          {r.card.name}
                        </PageLink>

                        <p className="text-xs font-semibold text-[#34312B]">
                          {r.card.issuer} · Earns {r.programShort} ({r.valuationCpp.toFixed(2)}¢/pt)
                        </p>

                        <div className="inline-flex flex-wrap items-center gap-1.5 pt-0.5 text-xs text-[#262420]">
                          <span className="font-bold">{r.bestCategory.label}:</span>
                          <span className="font-mono font-bold text-[#135A4B]">
                            {r.bestCategory.rate}× base
                            {r.bestCategory.deferredRate > 0
                              ? ` + ${r.bestCategory.deferredRate}× deferred`
                              : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Crisp Tabular Metrics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 lg:flex-1 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E8E2D6]">
                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] px-3 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#3C3832]">
                          Qualifying Block
                        </p>
                        <p className="font-mono text-sm font-bold text-[#11100E] tabular-nums mt-0.5">
                          {formatMoney(r.preview.qualifyingSpend, r.card.currency)}
                        </p>
                        <p className="font-mono text-xs text-[#4A453E] tabular-nums mt-0.5">
                          {r.preview.wastedSpend > 0.005
                            ? `−${formatMoney(r.preview.wastedSpend, r.card.currency)} loss`
                            : "No rounding loss"}
                        </p>
                      </div>

                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] px-3 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#3C3832]">
                          Miles / Points
                        </p>
                        <p className="font-mono text-sm font-bold text-[#11100E] tabular-nums mt-0.5">
                          {formatPoints(r.effectivePoints)} {r.unitName}
                        </p>
                        {(r.preview.stackPoints > 0 || r.activeDeferred > 0) && (
                          <p className="font-mono text-xs text-[#3C3832] tabular-nums mt-0.5">
                            {formatPoints(r.preview.statementPoints)} card
                            {r.preview.stackPoints > 0
                              ? ` + ${formatPoints(r.preview.stackPoints)} stack`
                              : ""}
                            {r.activeDeferred > 0
                              ? ` + ${formatPoints(r.activeDeferred)} def.`
                              : ""}
                          </p>
                        )}
                      </div>

                      <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] px-3 py-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#3C3832]">
                          Effective Rate
                        </p>
                        <p className="font-mono text-sm font-bold text-[#11100E] tabular-nums mt-0.5">
                          {r.effectiveMpd.toFixed(2)} mpd
                        </p>
                        <p className="font-mono text-xs text-[#4A453E] tabular-nums mt-0.5">
                          {r.card.currency} billing
                        </p>
                      </div>

                      <div
                        className={`rounded-[5px] px-3 py-2.5 border ${
                          isWinner
                            ? "bg-[#135A4B] border-[#135A4B] text-[#FFFFFF]"
                            : "bg-[#11100E] border-[#11100E] text-[#FAF7F2]"
                        }`}
                      >
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#DFB878]">
                          Est. Value Back
                        </p>
                        <p className="font-mono text-base font-bold tabular-nums mt-0.5">
                          {formatMoney(r.estimatedValueDisplay, valuationCurrency)}
                        </p>
                        <p className="font-mono text-xs font-semibold opacity-90 tabular-nums mt-0.5">
                          {r.returnPct.toFixed(1)}% return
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
