import { useMemo, useState } from "react";
import { Award } from "lucide-react";
import type {
  CardCategory,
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
import type { CardPreset, ProgramPreset } from "../../shared/presets.ts";
import { CreditCardGraphic } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";

interface CalculatorViewProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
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

export function CalculatorView({
  workspace,
  summary,
  homeCurrency,
  countryPrefix,
  catalogCards,
  catalogPrograms,
  onNavigateHref,
}: CalculatorViewProps) {
  const [amountStr, setAmountStr] = useState("248.50");
  const [spendCurrency, setSpendCurrency] = useState(homeCurrency);
  const [scenario, setScenario] = useState<ScenarioTag>("dining");
  const [stackRateStr, setStackRateStr] = useState("0");
  const [includeLibrary, setIncludeLibrary] = useState(true);

  const amount = parseFloat(amountStr) || 0;
  const stackRate = parseFloat(stackRateStr) || 0;

  const rankedResults = useMemo(() => {
    interface Candidate {
      id: string;
      owned: boolean;
      card: RewardCard;
      programShort: string;
      unitName: string;
      valuationCpp: number;
      unlocked: boolean;
    }

    const candidates: Candidate[] = workspace.cards.map((card) => {
      const prog = workspace.programs.find((p) => p.id === card.programId);
      const metrics = summary.cardMetricsMap[card.id];
      return {
        id: card.id,
        owned: true,
        card,
        programShort: prog?.shortName ?? "Points",
        unitName: prog?.unitName ?? "points",
        valuationCpp: prog?.valuationCpp ?? 1.8,
        unlocked: !card.unlockEnabled || Boolean(metrics?.unlockUnlocked),
      };
    });

    if (includeLibrary) {
      for (const preset of catalogCards) {
        if (
          candidates.some(
            (c) => c.card.name.toLowerCase() === preset.name.toLowerCase()
          )
        ) {
          continue;
        }
        const prog = catalogPrograms.find(
          (p) => p.presetId === preset.defaultProgramPresetId
        );
        candidates.push({
          id: `preset-${preset.presetId}`,
          owned: false,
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
        // Pick best matching category for the chosen scenario
        const matchedCats = cand.card.categories.filter(
          (c) => c.groupTag === scenario
        );
        const fallbackCat =
          cand.card.categories.find((c) => c.groupTag === "general") ??
          cand.card.categories[cand.card.categories.length - 1];

        const bestCategory =
          matchedCats.sort(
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
        const estimatedValueHome = (effectivePoints * cand.valuationCpp) / 100;
        const spendHome = convertCurrency(amount, spendCurrency, homeCurrency);
        const returnPct = spendHome > 0 ? (estimatedValueHome / spendHome) * 100 : 0;

        return {
          ...cand,
          bestCategory,
          amountInCardCurrency,
          preview,
          activeDeferred,
          effectivePoints,
          effectiveMpd:
            amountInCardCurrency > 0 ? effectivePoints / amountInCardCurrency : 0,
          estimatedValueHome,
          returnPct,
        };
      })
      .sort((a, b) => b.estimatedValueHome - a.estimatedValueHome);
  }, [workspace, summary, amount, spendCurrency, scenario, stackRate, includeLibrary, homeCurrency, catalogCards, catalogPrograms]);

  const topPick = rankedResults[0];

  return (
    <div className="space-y-12">
      {/* Masthead */}
      <section className="pt-2 pb-8 border-b border-[#E3DFD6]">
        <p className="mp-kicker">Yield Studio</p>
        <h1 className="font-editorial text-[40px] sm:text-[46px] leading-[1.08] font-normal text-[#171614] mt-1">
          Compare &amp; optimize any purchase
        </h1>
        <p className="text-sm text-[#66625B] max-w-2xl mt-2 leading-relaxed">
          Simulate exact block rounding, portal stacks, deferred unlock rates, and
          estimated cents-per-point value across every card before you tap to pay.
        </p>
      </section>

      {/* Controls Panel */}
      <section className="bg-[#FFFFFF] border border-[#E3DFD6] rounded-[2px] p-6 sm:p-8 space-y-6">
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
          <label className="inline-flex items-center gap-2.5 text-xs text-[#66625B] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeLibrary}
              onChange={(e) => setIncludeLibrary(e.target.checked)}
              className="accent-[#171614]"
            />
            Also benchmark against cards in the Milepost directory that I don't own yet
          </label>

          {topPick && amount > 0 && (
            <div className="inline-flex items-center gap-2 text-xs text-[#1E4D3B] bg-[#EBF2EE] border border-[#C6DCD0] px-3.5 py-1.5 rounded-[2px]">
              <Award className="w-3.5 h-3.5" strokeWidth={1.8} />
              <span>
                Best choice: <strong className="font-semibold">{topPick.card.name}</strong> —{" "}
                <span className="font-mono tabular-nums">
                  {formatPoints(topPick.effectivePoints)} {topPick.unitName} (
                  {topPick.returnPct.toFixed(1)}% back)
                </span>
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Ranked Comparison Table */}
      <section className="bg-[#FFFFFF] border border-[#E3DFD6] rounded-[2px] overflow-hidden">
        <div className="px-6 py-5 border-b border-[#E3DFD6]">
          <p className="mp-kicker">Ranked Comparison</p>
          <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
            Estimated return by card
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E3DFD6] bg-[#FAF9F6] text-[10px] uppercase tracking-[0.12em] text-[#66625B]">
                <th className="py-3 pl-6 pr-3 font-medium">Rank &amp; Card</th>
                <th className="py-3 px-3 font-medium">Matched Category</th>
                <th className="py-3 px-3 font-medium text-right">Qualifying Block</th>
                <th className="py-3 px-3 font-medium text-right">Rounding Loss</th>
                <th className="py-3 px-3 font-medium text-right">Card + Stack</th>
                <th className="py-3 px-3 font-medium text-right">Effective Rate</th>
                <th className="py-3 pl-3 pr-6 font-medium text-right">Est. Value Back</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5] text-sm">
              {rankedResults.map((r, index) => {
                const presetMatch = catalogCards.find(
                  (p) => p.name.toLowerCase() === r.card.name.toLowerCase()
                );
                const cardLinkSlug = r.owned
                  ? r.card.id
                  : presetMatch?.presetId ?? r.id.replace(/^preset-/, "");
                return (
                <tr
                  key={r.id}
                  className={index === 0 ? "bg-[#F4F8F5]" : "hover:bg-[#FAF7F2]"}
                >
                  <td className="py-4 pl-6 pr-3 align-top">
                    <PageLink
                      href={`${countryPrefix}/card/${encodeURIComponent(cardLinkSlug)}`}
                      onNavigateHref={onNavigateHref}
                      className="flex items-center gap-3 group"
                    >
                      <span
                        className={`font-mono text-xs w-5 shrink-0 ${
                          index === 0
                            ? "text-[#1B6B5A] font-semibold"
                            : "text-[#8B867C]"
                        }`}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="hidden sm:block w-24 shrink-0">
                        <CreditCardGraphic
                          presetId={presetMatch?.presetId}
                          name={r.card.name}
                          issuer={r.card.issuer}
                          currency={r.card.currency}
                          visualStyle={presetMatch?.visualStyle}
                          network={presetMatch?.network}
                          compact
                        />
                      </div>
                      <div>
                        <p className="font-medium text-[#171614] group-hover:text-[#C85A32] flex items-center gap-2 transition">
                          {r.card.name}
                          {!r.owned && (
                            <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 bg-[#F1ECE3] text-[#5C5850] rounded-[2px]">
                              Directory
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#5C5850] mt-0.5">
                          {r.card.issuer} · Earns {r.programShort} (@{r.valuationCpp.toFixed(2)}¢)
                        </p>
                      </div>
                    </PageLink>
                  </td>
                  <td className="py-4 px-3 text-xs text-[#3A3833] align-top">
                    <p>{r.bestCategory.label}</p>
                    <p className="text-[11px] text-[#9A958C] mt-0.5">
                      {r.bestCategory.rate}× base
                      {r.bestCategory.deferredRate > 0
                        ? ` + ${r.bestCategory.deferredRate}× deferred`
                        : ""}
                    </p>
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#171614] tabular-nums align-top whitespace-nowrap">
                    {formatMoney(r.preview.qualifyingSpend, r.card.currency)}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#9A958C] tabular-nums align-top whitespace-nowrap">
                    {r.preview.wastedSpend > 0.005
                      ? `−${formatMoney(r.preview.wastedSpend, r.card.currency)}`
                      : "None"}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs tabular-nums align-top whitespace-nowrap">
                    <p className="text-[#171614] font-medium">
                      {formatPoints(r.effectivePoints)} {r.unitName}
                    </p>
                    {(r.preview.stackPoints > 0 || r.activeDeferred > 0) && (
                      <p className="text-[10px] text-[#66625B] mt-0.5">
                        {formatPoints(r.preview.statementPoints)} card
                        {r.preview.stackPoints > 0
                          ? ` + ${formatPoints(r.preview.stackPoints)} stack`
                          : ""}
                        {r.activeDeferred > 0
                          ? ` + ${formatPoints(r.activeDeferred)} def.`
                          : ""}
                      </p>
                    )}
                  </td>
                  <td className="py-4 px-3 text-right font-mono text-xs text-[#171614] tabular-nums align-top whitespace-nowrap">
                    {r.effectiveMpd.toFixed(2)} mpd
                  </td>
                  <td className="py-4 pl-3 pr-6 text-right font-mono tabular-nums align-top whitespace-nowrap">
                    <p
                      className={`text-sm font-medium ${
                        index === 0 ? "text-[#1B6B5A]" : "text-[#171614]"
                      }`}
                    >
                      {formatMoney(r.estimatedValueHome, homeCurrency)}
                    </p>
                    <p className="text-[11px] text-[#5C5850]">
                      {r.returnPct.toFixed(1)}% return
                    </p>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
