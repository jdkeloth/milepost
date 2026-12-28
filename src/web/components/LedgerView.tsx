import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  Download,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  PortfolioSummary,
  ProgramAccountLink,
  RewardCard,
  RewardTransaction,
  WorkspaceState,
} from "../../shared/types.ts";
import {
  formatMoney,
  formatPoints,
  previewSingleTransaction,
} from "../../shared/engine.ts";
import {
  PORTAL_STACK_BRANDS,
  STACK_RATE_OPTIONS,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import type { UiStrings } from "../../shared/i18n.ts";
import { BrandMark } from "./BrandMark.tsx";
import { BrandEmblemBadge, CreditCardGraphic } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";
import {
  formatRelativeSyncTime,
  type SyncTargetProgram,
} from "./ProgramSyncModal.tsx";

interface LedgerViewProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  countryName: string;
  countryPrefix: string;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  programLinks: ProgramAccountLink[];
  strings: UiStrings;
  onOpenProgramSync: (target: SyncTargetProgram) => void;
  onOpenCardCustomizer?: () => void;
  onAddTransaction: (tx: Omit<RewardTransaction, "id" | "createdAt">) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onClearTransactions: () => Promise<void>;
  onNavigateHref: (href: string) => void;
}

export function LedgerView({
  workspace,
  summary,
  homeCurrency,
  countryName,
  countryPrefix,
  catalogCards,
  catalogPrograms,
  programLinks,
  strings,
  onOpenProgramSync,
  onOpenCardCustomizer,
  onAddTransaction,
  onDeleteTransaction,
  onClearTransactions,
  onNavigateHref,
}: LedgerViewProps) {
  const [selectedFilterCardId, setSelectedFilterCardId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showGuideStrip, setShowGuideStrip] = useState(() => {
    try {
      return localStorage.getItem("milepost_hide_guide_v1") !== "1";
    } catch {
      return true;
    }
  });

  // Form state
  const [cardId, setCardId] = useState<string>(workspace.cards[0]?.id ?? "");
  const effectiveCardId =
    workspace.cards.some((c) => c.id === cardId) ? cardId : workspace.cards[0]?.id ?? "";
  const activeCard: RewardCard | undefined = workspace.cards.find(
    (c) => c.id === effectiveCardId
  );

  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [merchant, setMerchant] = useState("");
  const [categoryKey, setCategoryKey] = useState<string>(
    activeCard?.categories[0]?.key ?? "general"
  );
  const [amountStr, setAmountStr] = useState("");
  const [stackOpenManual, setStackOpenManual] = useState(false);
  const [stackRateMode, setStackRateMode] = useState<string>("6");
  const [customStackRate, setCustomStackRate] = useState<string>("10");
  const [stackSource, setStackSource] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeCategory = useMemo(() => {
    if (!activeCard) return undefined;
    return (
      activeCard.categories.find((c) => c.key === categoryKey) ??
      activeCard.categories[0]
    );
  }, [activeCard, categoryKey]);

  const isStackVisible = Boolean(activeCategory?.isStackCategory || stackOpenManual);
  const parsedAmount = parseFloat(amountStr) || 0;
  const parsedStackRate = isStackVisible
    ? stackRateMode === "custom"
      ? parseFloat(customStackRate) || 0
      : parseFloat(stackRateMode) || 0
    : 0;

  const alreadyUsedCap = useMemo(() => {
    if (!activeCard || !activeCategory?.monthlyCapSpend) return 0;
    const txMonth = txDate.slice(0, 7);
    const targetCapKey = activeCategory.capGroup || activeCategory.key;
    let sum = 0;
    for (const ct of summary.computedTransactions) {
      if (ct.card.id !== activeCard.id) continue;
      if (!ct.tx.txDate.startsWith(txMonth)) continue;
      const key = ct.category.capGroup || ct.category.key;
      if (key === targetCapKey) sum += ct.tx.amount;
    }
    return sum;
  }, [activeCard, activeCategory, txDate, summary.computedTransactions]);

  const preview = useMemo(() => {
    if (!activeCard || !activeCategory) return null;
    return previewSingleTransaction(
      activeCard,
      activeCategory.key,
      parsedAmount,
      parsedStackRate,
      alreadyUsedCap
    );
  }, [activeCard, activeCategory, parsedAmount, parsedStackRate, alreadyUsedCap]);

  const activeCardMetrics = activeCard ? summary.cardMetricsMap[activeCard.id] : undefined;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...summary.computedTransactions]
      .reverse()
      .filter((row) => {
        if (selectedFilterCardId !== "all" && row.card.id !== selectedFilterCardId) {
          return false;
        }
        if (!q) return true;
        return (
          row.tx.merchant.toLowerCase().includes(q) ||
          row.card.name.toLowerCase().includes(q) ||
          row.category.label.toLowerCase().includes(q) ||
          row.program.shortName.toLowerCase().includes(q) ||
          row.tx.stackSource.toLowerCase().includes(q) ||
          row.tx.notes.toLowerCase().includes(q)
        );
      });
  }, [summary.computedTransactions, selectedFilterCardId, searchQuery]);

  const scopedStats = useMemo(() => {
    if (selectedFilterCardId !== "all" && summary.cardMetricsMap[selectedFilterCardId]) {
      const cm = summary.cardMetricsMap[selectedFilterCardId];
      return {
        currency: cm.card.currency,
        totalSpend: cm.totalSpend,
        wastedSpend: cm.totalWastedSpend,
        statement: cm.statementPoints,
        stack: cm.stackPoints,
        deferredUnlocked: cm.unlockedDeferredPoints + cm.unlockLumpSumAwarded,
        deferredPending: Math.max(0, cm.rawDeferredPoints - cm.unlockedDeferredPoints),
        totalEarned: cm.totalEffectivePoints,
        effectiveRate: cm.effectiveRate,
        label: cm.card.name,
      };
    }

    return {
      currency: homeCurrency,
      totalSpend: summary.totalSpendHomeCurrency,
      wastedSpend: summary.totalWastedHomeCurrency,
      statement: summary.totalStatementPoints,
      stack: summary.totalStackPoints,
      deferredUnlocked: summary.totalDeferredUnlocked + summary.totalMilestoneLumpSum,
      deferredPending: summary.totalDeferredPending,
      totalEarned: summary.totalEarnedPoints,
      effectiveRate: summary.blendedEffectiveRate,
      label: strings.allCards,
    };
  }, [selectedFilterCardId, summary, homeCurrency, strings.allCards]);

  const milestoneCards = useMemo(() => {
    return Object.values(summary.cardMetricsMap).filter(
      (cm) => cm.card.unlockEnabled || cm.currentMonthCaps.length > 0
    );
  }, [summary.cardMetricsMap]);

  function handleSelectCard(newId: string) {
    setCardId(newId);
    const nextCard = workspace.cards.find((c) => c.id === newId);
    if (nextCard) {
      setCategoryKey(nextCard.categories[0]?.key ?? "general");
      setStackOpenManual(false);
      setStackSource(nextCard.stackName || "");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCard || !activeCategory || !merchant.trim() || parsedAmount <= 0) return;

    setSubmitting(true);
    try {
      await onAddTransaction({
        cardId: activeCard.id,
        txDate,
        merchant: merchant.trim(),
        categoryKey: activeCategory.key,
        amount: parsedAmount,
        stackRate: parsedStackRate,
        stackSource:
          parsedStackRate > 0
            ? stackSource.trim() || activeCard.stackName || "Portal Stack"
            : "",
        notes: notes.trim(),
      });
      setMerchant("");
      setAmountStr("");
      setNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  function exportCSV() {
    const headers = [
      "Date",
      "Card",
      "Program",
      "Merchant",
      "Category",
      "Currency",
      "Amount",
      "Qualifying_Block",
      "Rounding_Loss",
      "Card_Miles",
      "Portal_Source",
      "Portal_Rate",
      "Portal_Bonus",
      "Deferred_Bonus",
      "Deferred_Status",
      "Total_Effective",
      "Effective_Rate",
      "Notes",
    ];
    const rows = filteredRows.map((r) => [
      r.tx.txDate,
      `"${r.card.name.replace(/"/g, '""')}"`,
      `"${r.program.shortName.replace(/"/g, '""')}"`,
      `"${r.tx.merchant.replace(/"/g, '""')}"`,
      `"${r.category.label.replace(/"/g, '""')}"`,
      r.card.currency,
      r.tx.amount.toFixed(2),
      r.qualifyingSpend.toFixed(2),
      r.wastedSpend.toFixed(2),
      r.statementPoints,
      `"${(r.tx.stackSource || "").replace(/"/g, '""')}"`,
      r.tx.stackRate || 0,
      r.stackPoints,
      r.deferredPoints,
      r.deferredPoints > 0 ? (r.deferredUnlocked ? "Unlocked" : "Pending") : "None",
      r.totalEffectivePoints,
      r.effectiveRate.toFixed(2),
      `"${(r.tx.notes || "").replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `milepost-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-11 animate-page-enter">
      {/* Welcoming Editorial Masthead Showcase */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-9 shadow-[0_8px_32px_rgba(23,22,20,0.035)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          <div className="flex items-start gap-4 sm:gap-5">
            <BrandMark className="hidden sm:block w-14 h-14 shrink-0 mt-1" variant="badge" />
            <div className="space-y-2">
              <p className="mp-kicker text-[#C85A32]">
                {strings.portfolioStanding} · {countryName} Edition
              </p>
              <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
                <h1 className="font-editorial text-[44px] sm:text-[56px] leading-[1.02] font-normal text-[#171614] tabular-nums">
                  {formatPoints(summary.totalPointsAcrossPrograms)}
                </h1>
                <span className="font-editorial italic text-xl sm:text-2xl text-[#5C5850]">
                  {strings.totalMilesSubtitle}
                </span>
              </div>
              <p className="text-sm text-[#5C5850] max-w-2xl leading-relaxed">
                Worth roughly{" "}
                <span className="font-mono font-medium text-[#1B6B5A] bg-[#E8F4F0] px-2 py-0.5 rounded-[3px] tabular-nums">
                  {formatMoney(summary.totalEstimatedValue, homeCurrency, 0)}
                </span>{" "}
                in flights &amp; hotel stays. {strings.heroExplainer}
              </p>
            </div>
          </div>

          {/* Clear "No-Brain" Action Links */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <PageLink
              href={`${countryPrefix}/calculator`}
              onNavigateHref={onNavigateHref}
              className="mp-btn-accent text-xs"
            >
              <Compass className="w-4 h-4" strokeWidth={1.7} />
              {strings.whichCardBtn}
            </PageLink>
            <button
              type="button"
              onClick={() => {
                const firstProg = workspace.programs[0];
                if (!firstProg) {
                  onNavigateHref(`${countryPrefix}/cards`);
                  return;
                }
                const pm = summary.programMetricsMap[firstProg.id];
                const preset = catalogPrograms.find(
                  (p) =>
                    p.shortName.toLowerCase() === firstProg.shortName.toLowerCase() ||
                    p.name.toLowerCase() === firstProg.name.toLowerCase()
                );
                onOpenProgramSync({
                  programId: firstProg.id,
                  presetId: preset?.presetId,
                  name: firstProg.name,
                  shortName: firstProg.shortName,
                  programType: firstProg.programType,
                  unitName: firstProg.unitName,
                  currentTrackedEarned: pm
                    ? Math.max(0, pm.totalCurrentBalance - pm.startingBalance)
                    : 0,
                  currentTotalBalance: pm?.totalCurrentBalance ?? firstProg.startingBalance,
                  brandPrimary: preset?.brandPrimary,
                  brandSecondary: preset?.brandSecondary,
                  brandCode: preset?.brandCode,
                });
              }}
              className="mp-btn-secondary text-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#1B6B5A]" strokeWidth={1.8} />
              Sync Points
            </button>
            <PageLink
              href={`${countryPrefix}/cards`}
              onNavigateHref={onNavigateHref}
              className="mp-btn-secondary text-xs"
            >
              <CreditCard className="w-3.5 h-3.5 text-[#C85A32]" strokeWidth={1.7} />
              All {catalogCards.length} Cards
            </PageLink>
          </div>
        </div>

        {/* Clean 5-Column KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-y-6 gap-x-6 mt-8 pt-7 border-t border-[#EFEAE0]">
          <div className="lg:pr-5 lg:border-r lg:border-[#EFEAE0]">
            <p className="mp-kicker">{strings.kpiSpend}</p>
            <p className="font-mono text-2xl text-[#171614] mt-1 tabular-nums">
              {formatMoney(scopedStats.totalSpend, scopedStats.currency)}
            </p>
            <p className="text-[11px] text-[#8B867C] mt-1 tabular-nums">
              {formatMoney(scopedStats.wastedSpend, scopedStats.currency)} rounding remainder
            </p>
          </div>

          <div className="lg:pr-5 lg:border-r lg:border-[#EFEAE0]">
            <p className="mp-kicker">{strings.kpiEarnedNow}</p>
            <p className="font-mono text-2xl text-[#171614] mt-1 tabular-nums">
              {formatPoints(scopedStats.statement)}
            </p>
            <p className="text-[11px] text-[#8B867C] mt-1">Earned on your statements</p>
          </div>

          <div className="lg:pr-5 lg:border-r lg:border-[#EFEAE0]">
            <p className="mp-kicker">{strings.kpiBonusPortal}</p>
            <p className="font-mono text-2xl text-[#24476B] mt-1 tabular-nums">
              +{formatPoints(scopedStats.stack)}
            </p>
            <p className="text-[11px] text-[#8B867C] mt-1">Kris+, Rakuten &amp; portals</p>
          </div>

          <div className="lg:pr-5 lg:border-r lg:border-[#EFEAE0]">
            <p className="mp-kicker">{strings.kpiMilestone}</p>
            <p className="font-mono text-2xl text-[#B86B19] mt-1 tabular-nums">
              +{formatPoints(scopedStats.deferredUnlocked)}
            </p>
            <p className="text-[11px] text-[#8B867C] mt-1 tabular-nums">
              {scopedStats.deferredPending > 0
                ? `${formatPoints(scopedStats.deferredPending)} waiting for unlock`
                : "All active goals unlocked"}
            </p>
          </div>

          <div>
            <p className="mp-kicker">{strings.kpiAvgReturn}</p>
            <p className="font-mono text-2xl text-[#1B6B5A] mt-1 tabular-nums">
              {scopedStats.effectiveRate.toFixed(2)}{" "}
              <span className="text-xs font-sans uppercase tracking-wider text-[#5C5850]">
                mpd
              </span>
            </p>
            <p className="text-[11px] text-[#8B867C] mt-1 tabular-nums">
              {formatPoints(scopedStats.totalEarned)} earned ({scopedStats.label})
            </p>
          </div>
        </div>
      </section>

      {/* Visual Credit Card Strip (Clickable to Each Card's Dedicated Page) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <p className="mp-kicker text-[#C85A32]">Your Active Cards</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              {workspace.cards.length === 0
                ? "Add your first card to start earning"
                : "Tap any card to inspect rates & rewards"}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {onOpenCardCustomizer && (
              <button
                type="button"
                onClick={onOpenCardCustomizer}
                className="text-xs font-semibold text-[#1B6B5A] hover:underline underline-offset-4 cursor-pointer"
              >
                + Add / Remove Cards
              </button>
            )}
            <PageLink
              href={`${countryPrefix}/cards`}
              onNavigateHref={onNavigateHref}
              className="text-xs font-semibold text-[#C85A32] hover:underline underline-offset-4 whitespace-nowrap"
            >
              View All {catalogCards.length} Global Cards &amp; Brands →
            </PageLink>
          </div>
        </div>

        {workspace.cards.length === 0 ? (
          <div className="p-8 bg-[#FFFFFF] border-2 border-dashed border-[#D5CEC0] rounded-[8px] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl">
              <p className="font-editorial text-2xl text-[#171614]">
                Your account starts cleanly at 0 miles
              </p>
              <p className="text-xs text-[#5C5850] leading-relaxed">
                Pick the exact credit, debit, or loyalty cards you carry—like PAssion POSB
                Debit, DBS yuu, KrisFlyer UOB, DBS Takashimaya, SAFRA DBS, or Qantas—and
                start logging spend immediately.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5 shrink-0">
              {onOpenCardCustomizer && (
                <button
                  type="button"
                  onClick={onOpenCardCustomizer}
                  className="mp-btn-accent text-xs py-2.5 px-5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Choose My Cards
                </button>
              )}
              <PageLink
                href={`${countryPrefix}/cards`}
                onNavigateHref={onNavigateHref}
                className="mp-btn-secondary text-xs py-2.5 px-4"
              >
                Browse All {catalogCards.length} Cards
              </PageLink>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {workspace.cards.slice(0, 3).map((card) => {
            const prog = workspace.programs.find((p) => p.id === card.programId);
            const presetMatch = catalogCards.find(
              (p) => p.name.toLowerCase() === card.name.toLowerCase()
            );
            const maxRate = Math.max(
              ...card.categories.map((c) => c.rate + (c.deferredRate || 0)),
              0
            );
            return (
                <PageLink
                  key={card.id}
                  href={`${countryPrefix}/card/${encodeURIComponent(card.id)}`}
                  onNavigateHref={onNavigateHref}
                  className="group bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[8px] p-3 flex flex-col justify-between gap-2.5 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_4px_14px_rgba(23,22,20,0.03)]"
                >
                  <CreditCardGraphic
                    presetId={presetMatch?.presetId}
                    name={card.name}
                    issuer={card.issuer}
                    programShort={prog?.shortName}
                    currency={card.currency}
                    topRateLabel={`Up to ${maxRate.toFixed(maxRate < 1 ? 2 : 1)}×`}
                    visualStyle={presetMatch?.visualStyle}
                    network={presetMatch?.network}
                    cardTier={presetMatch?.cardTier}
                    compact
                  />
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#171614] group-hover:text-[#C85A32] truncate transition">
                        {card.name}
                      </p>
                      <p className="text-[10px] font-mono text-[#8B867C] truncate">
                        {prog?.shortName ?? card.currency}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-[#FAF7F2] border border-[#E5DFD3] text-[#1B6B5A]">
                      Up to {maxRate.toFixed(maxRate < 1 ? 2 : 1)}×
                    </span>
                  </div>
                </PageLink>
            );
          })}

          <PageLink
            href={`${countryPrefix}/cards`}
            onNavigateHref={onNavigateHref}
            className="h-full min-h-[190px] rounded-[8px] border-2 border-dashed border-[#D5CEC0] hover:border-[#C85A32] bg-[#FFFFFF] hover:bg-[#FDF6F0] p-5 flex flex-col items-center justify-center text-center gap-2 transition group"
          >
            <span className="w-9 h-9 rounded-full bg-[#FDF1EB] text-[#C85A32] flex items-center justify-center group-hover:scale-105 transition">
              <Plus className="w-5 h-5" />
            </span>
            <p className="font-editorial text-lg text-[#171614] leading-tight">
              Explore {catalogCards.length}+ Global Cards
            </p>
            <p className="text-[11px] text-[#5C5850]">
              Credit, Debit &amp; Loyalty · PAssion POSB yuu, DBS, Qantas, Chase &amp; more →
            </p>
          </PageLink>
        </div>
        )}
      </section>

      {/* Linked Loyalty Status & Point Sync Strip */}
      {workspace.programs.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mp-kicker text-[#1B6B5A] flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                Company Point Status &amp; Account Sync
              </p>
              <h2 className="font-editorial text-xl text-[#171614] mt-0.5">
                Sync your live balances from yuu, KrisFlyer &amp; rewards portals
              </h2>
            </div>
            <PageLink
              href={`${countryPrefix}/cards`}
              onNavigateHref={onNavigateHref}
              className="text-xs font-medium text-[#1B6B5A] hover:underline underline-offset-4"
            >
              Link More Brands →
            </PageLink>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {workspace.programs.slice(0, 6).map((prog) => {
              const pm = summary.programMetricsMap[prog.id];
              const preset = catalogPrograms.find(
                (p) =>
                  p.shortName.toLowerCase() === prog.shortName.toLowerCase() ||
                  p.name.toLowerCase() === prog.name.toLowerCase()
              );
              const link =
                programLinks.find(
                  (l) =>
                    l.programId === prog.id ||
                    (preset && l.programId === preset.presetId) ||
                    l.programName.toLowerCase() === prog.name.toLowerCase()
                ) ?? null;
              const trackedEarned = pm
                ? Math.max(0, pm.totalCurrentBalance - pm.startingBalance)
                : 0;

              return (
                <div
                  key={prog.id}
                  className="p-3.5 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] flex items-center justify-between gap-3"
                >
                  <PageLink
                    href={`${countryPrefix}/brand/${encodeURIComponent(prog.id)}`}
                    onNavigateHref={onNavigateHref}
                    className="flex items-center gap-3 min-w-0 flex-1"
                  >
                    <BrandEmblemBadge
                      name={prog.name}
                      shortName={prog.shortName}
                      programType={prog.programType}
                      brandPrimary={preset?.brandPrimary}
                      brandSecondary={preset?.brandSecondary}
                      brandCode={preset?.brandCode}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#171614] truncate">
                        {prog.shortName}
                      </p>
                      <p className="font-mono text-xs text-[#1B6B5A] font-semibold">
                        {formatPoints(pm?.totalCurrentBalance ?? prog.startingBalance)}{" "}
                        {prog.unitName}
                      </p>
                      {link ? (
                        <p className="text-[10px] text-[#5C5850] flex items-center gap-1 truncate">
                          <CheckCircle2 className="w-3 h-3 text-[#1B6B5A] shrink-0" />
                          {link.tierStatus} · {formatRelativeSyncTime(link.lastSyncedAt)}
                        </p>
                      ) : (
                        <p className="text-[10px] text-[#8B867C]">Not synced yet</p>
                      )}
                    </div>
                  </PageLink>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenProgramSync({
                        programId: prog.id,
                        presetId: preset?.presetId,
                        name: prog.name,
                        shortName: prog.shortName,
                        programType: prog.programType,
                        unitName: prog.unitName,
                        currentTrackedEarned: trackedEarned,
                        currentTotalBalance: pm?.totalCurrentBalance ?? prog.startingBalance,
                        brandPrimary: preset?.brandPrimary,
                        brandSecondary: preset?.brandSecondary,
                        brandCode: preset?.brandCode,
                      })
                    }
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-[4px] bg-[#FFFFFF] border border-[#D8D1C4] hover:border-[#1B6B5A] text-[#171614] hover:text-[#1B6B5A] transition cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    {link ? "Sync" : "Link"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Beginner-Friendly 3-Step Strip (Dismissible) */}
      {showGuideStrip && (
        <section className="relative bg-[#FDF6F0] border border-[#ECD6C5] rounded-[6px] p-5 sm:px-7">
          <button
            type="button"
            onClick={() => {
              setShowGuideStrip(false);
              try {
                localStorage.setItem("milepost_hide_guide_v1", "1");
              } catch {
                // Ignore
              }
            }}
            className="absolute top-3.5 right-3.5 text-[#9A8577] hover:text-[#171614] p-1 cursor-pointer"
            aria-label="Hide quick start guide"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pr-6">
            <div>
              <p className="text-xs font-semibold text-[#C85A32]">
                {strings.quickStep1Title}
              </p>
              <p className="text-xs text-[#5C5850] mt-1 leading-relaxed">
                {strings.quickStep1Desc}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#1B6B5A]">
                {strings.quickStep2Title}
              </p>
              <p className="text-xs text-[#5C5850] mt-1 leading-relaxed">
                {strings.quickStep2Desc}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#24476B]">
                {strings.quickStep3Title}
              </p>
              <p className="text-xs text-[#5C5850] mt-1 leading-relaxed">
                {strings.quickStep3Desc}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Active Milestones & Caps */}
      {milestoneCards.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="mp-kicker">Card Progress &amp; Limits</p>
              <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                Unlock targets &amp; monthly bonus caps
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <select
                aria-label="Filter ledger by card"
                value={selectedFilterCardId}
                onChange={(e) => setSelectedFilterCardId(e.target.value)}
                className="bg-[#FFFFFF] border border-[#D5CEC0] rounded-[3px] px-3 py-1.5 text-xs font-medium text-[#171614] focus:outline-none focus:border-[#C85A32]"
              >
                <option value="all">
                  {strings.allCards} ({workspace.cards.length})
                </option>
                {workspace.cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.currency})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={exportCSV}
                className="mp-btn-secondary text-xs py-1.5 px-3"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.6} />
                {strings.exportCsv}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {milestoneCards.map((cm) => {
              const isSelected = selectedFilterCardId === cm.card.id;
              return (
                <article
                  key={cm.card.id}
                  onClick={() =>
                    setSelectedFilterCardId(isSelected ? "all" : cm.card.id)
                  }
                  className={`bg-[#FFFFFF] border rounded-[5px] p-5 transition cursor-pointer ${
                    isSelected
                      ? "border-[#C85A32] ring-1 ring-[#C85A32]/20"
                      : "border-[#E5DFD3] hover:border-[#B9B2A4]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] uppercase tracking-[0.11em] text-[#66625B]">
                        {cm.card.issuer} · {cm.program.shortName}
                      </p>
                      <PageLink
                        href={`${countryPrefix}/card/${encodeURIComponent(cm.card.id)}`}
                        onNavigateHref={onNavigateHref}
                        onClick={(e) => e.stopPropagation()}
                        className="font-editorial text-lg text-[#171614] hover:text-[#C85A32] mt-0.5 leading-snug block transition"
                      >
                        {cm.card.name} →
                      </PageLink>
                    </div>
                    <span className="font-mono text-xs text-[#1B6B5A] bg-[#E8F4F0] px-2 py-0.5 rounded-[3px] tabular-nums whitespace-nowrap">
                      {cm.effectiveRate.toFixed(2)}×
                    </span>
                  </div>

                  {cm.card.unlockEnabled && (
                    <div className="mt-4 pt-3.5 border-t border-[#F1ECE3] space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#3A3833] font-medium truncate">
                          {cm.card.unlockLabel || "Spend Target"}
                        </span>
                        {cm.unlockUnlocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B6B5A] whitespace-nowrap">
                            <Check className="w-3 h-3" strokeWidth={2.2} />
                            Unlocked
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#B86B19] whitespace-nowrap">
                            In Progress
                          </span>
                        )}
                      </div>
                      <div className="w-full h-[4px] bg-[#F1ECE3] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            cm.unlockUnlocked ? "bg-[#1B6B5A]" : "bg-[#C85A32]"
                          }`}
                          style={{ width: `${cm.unlockProgressPct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono text-[#66625B] tabular-nums">
                        <span>
                          {formatMoney(cm.unlockSpend, cm.card.currency)} /{" "}
                          {formatMoney(cm.card.unlockTarget, cm.card.currency, 0)}
                        </span>
                        <span>
                          {cm.unlockUnlocked
                            ? cm.card.unlockBonusType === "lump_sum"
                              ? `+${formatPoints(cm.card.unlockLumpSumPoints)} earned`
                              : "Bonus active"
                            : `${formatMoney(
                                Math.max(0, cm.card.unlockTarget - cm.unlockSpend),
                                cm.card.currency
                              )} to go`}
                        </span>
                      </div>
                    </div>
                  )}

                  {cm.currentMonthCaps.map((cap) => (
                    <div
                      key={cap.capKey}
                      className="mt-4 pt-3.5 border-t border-[#F1ECE3] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#3A3833] font-medium">
                          {cap.label} ({cap.month})
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            cap.exceeded ? "text-[#8E3B3B]" : "text-[#5C5850]"
                          }`}
                        >
                          {cap.exceeded ? "Cap Full" : `${Math.round(cap.percent)}% used`}
                        </span>
                      </div>
                      <div className="w-full h-[4px] bg-[#F1ECE3] rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-500 ${
                            cap.exceeded ? "bg-[#8E3B3B]" : "bg-[#24476B]"
                          }`}
                          style={{ width: `${cap.percent}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] font-mono text-[#66625B] tabular-nums">
                        <span>{formatMoney(cap.used, cm.card.currency)} spent</span>
                        <span>
                          {formatMoney(Math.max(0, cap.limit - cap.used), cm.card.currency)}{" "}
                          left
                        </span>
                      </div>
                    </div>
                  ))}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: Effortless Purchase Logger + Ledger Table */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 lg:sticky lg:top-24 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 shadow-[0_6px_24px_rgba(23,22,20,0.03)]">
          <div className="pb-4 mb-5 border-b border-[#F1ECE3]">
            <p className="mp-kicker text-[#C85A32]">{strings.quickLogTitle}</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              {strings.quickLogHeading}
            </h2>
          </div>

          {workspace.cards.length === 0 ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-[#5C5850]">
                Pick your first card to start calculating miles automatically.
              </p>
              <PageLink
                href={`${countryPrefix}/cards`}
                onNavigateHref={onNavigateHref}
                className="mp-btn-accent text-xs inline-flex"
              >
                {strings.addCardsBtn}
              </PageLink>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mp-label">Which card did you use?</label>
                <select
                  value={effectiveCardId}
                  onChange={(e) => handleSelectCard(e.target.value)}
                  className="mp-input"
                >
                  {workspace.cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </select>
                {activeCard && (
                  <p className="text-[11px] text-[#8B867C] mt-1">
                    {activeCard.blockSize > 0
                      ? `Calculates in ${formatMoney(activeCard.blockSize, activeCard.currency, 0)} ${activeCard.roundingMode} blocks`
                      : "Earns on exact amount"}{" "}
                    · {summary.cardMetricsMap[activeCard.id]?.program.shortName}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Date</label>
                  <input
                    type="date"
                    required
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">
                    How much? ({activeCard?.currency ?? homeCurrency})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="68.50"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    className="mp-input font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mp-label">Where did you spend?</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dinner, Flights, Groceries…"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="mp-input"
                />
              </div>

              {activeCard && (
                <div>
                  <label className="mp-label">Category</label>
                  <select
                    value={activeCategory?.key ?? ""}
                    onChange={(e) => setCategoryKey(e.target.value)}
                    className="mp-input"
                  >
                    {activeCard.categories.map((cat) => {
                      const totalRate = cat.rate + (cat.deferredRate || 0);
                      const rateSuffix =
                        cat.deferredRate > 0
                          ? `${totalRate.toFixed(1)}× (${cat.rate}+${cat.deferredRate} bonus)`
                          : `${cat.rate}×`;
                      const capNote = cat.monthlyCapSpend
                        ? ` · Cap ${formatMoney(cat.monthlyCapSpend, activeCard.currency, 0)}/mo`
                        : "";
                      return (
                        <option key={cat.key} value={cat.key}>
                          {cat.label} — {rateSuffix}
                          {capNote}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              {/* Optional Portal / App Stack */}
              {activeCard && (
                <div className="space-y-2.5">
                  {!activeCategory?.isStackCategory && (
                    <button
                      type="button"
                      onClick={() => {
                        setStackOpenManual((v) => !v);
                        if (!stackSource) setStackSource(activeCard.stackName || "Shopping Portal");
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#24476B] hover:underline cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" strokeWidth={1.6} />
                      {stackOpenManual
                        ? "Remove extra portal bonus"
                        : `Did you also earn via ${activeCard.stackName || "a shopping portal"}?`}
                    </button>
                  )}

                  {isStackVisible && (
                    <div className="bg-[#EFF4F8] border border-[#CBD8E4] rounded-[4px] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] uppercase tracking-[0.1em] font-semibold text-[#24476B]">
                          {activeCard.stackName || "Portal / App Bonus"}
                        </span>
                        <span className="font-mono text-[11px] text-[#24476B] tabular-nums">
                          Combined:{" "}
                          {(
                            (activeCategory?.rate ?? 0) +
                            (activeCategory?.deferredRate ?? 0) +
                            parsedStackRate
                          ).toFixed(1)}
                          ×
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] uppercase tracking-wider text-[#5C5850] block mb-1">
                            Bonus Rate
                          </label>
                          <select
                            value={stackRateMode}
                            onChange={(e) => setStackRateMode(e.target.value)}
                            className="mp-input py-1.5 text-xs"
                          >
                            {STACK_RATE_OPTIONS.map((opt) => (
                              <option key={opt.rate} value={String(opt.rate)}>
                                +{opt.rate}× ({opt.label.split("—")[1]?.trim()})
                              </option>
                            ))}
                            <option value="custom">Custom rate…</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[10px] uppercase tracking-wider text-[#5C5850] block mb-1">
                            App / Portal
                          </label>
                          <input
                            type="text"
                            value={stackSource || activeCard.stackName || ""}
                            onChange={(e) => setStackSource(e.target.value)}
                            placeholder="ShopBack, Kris+, yuu, Rakuten…"
                            className="mp-input py-1.5 text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {PORTAL_STACK_BRANDS.map((portalName) => (
                          <button
                            key={portalName}
                            type="button"
                            onClick={() => setStackSource(portalName)}
                            className={`px-2 py-0.5 text-[10px] rounded-[3px] border transition cursor-pointer ${
                              (stackSource || activeCard.stackName) === portalName
                                ? "bg-[#24476B] text-white border-[#24476B]"
                                : "bg-white text-[#24476B] border-[#CBD8E4] hover:border-[#24476B]"
                            }`}
                          >
                            {portalName}
                          </button>
                        ))}
                      </div>

                      {stackRateMode === "custom" && (
                        <div>
                          <label className="text-[10px] uppercase tracking-wider text-[#5C5850] block mb-1">
                            Custom Bonus Rate
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="50"
                            value={customStackRate}
                            onChange={(e) => setCustomStackRate(e.target.value)}
                            className="mp-input py-1.5 font-mono text-xs"
                          />
                        </div>
                      )}

                      <p className="text-[11px] text-[#5C5850] leading-snug">
                        {activeCard.stackTransferNote ||
                          "Instant portal miles are earned on the exact amount before card block rounding."}
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mp-label">Note (Optional)</label>
                <input
                  type="text"
                  placeholder="Optional reminder…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mp-input text-xs"
                />
              </div>

              {/* Instant Live Receipt Breakdown */}
              {preview && activeCard && (
                <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[4px] p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[#5C5850]">
                    <span>Qualifying spend</span>
                    <span className="font-mono text-[#171614] tabular-nums">
                      {formatMoney(preview.qualifyingSpend, activeCard.currency)}
                    </span>
                  </div>
                  {preview.wastedSpend > 0.005 && (
                    <div className="flex justify-between text-[#8B867C]">
                      <span>Unrewarded rounding</span>
                      <span className="font-mono tabular-nums">
                        −{formatMoney(preview.wastedSpend, activeCard.currency)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#5C5850]">
                    <span>Card miles earned</span>
                    <span className="font-mono text-[#171614] tabular-nums">
                      {formatPoints(preview.statementPoints)}
                    </span>
                  </div>
                  {preview.stackPoints > 0 && (
                    <div className="flex justify-between text-[#24476B]">
                      <span>Instant portal bonus</span>
                      <span className="font-mono font-medium tabular-nums">
                        +{formatPoints(preview.stackPoints)}
                      </span>
                    </div>
                  )}
                  {preview.deferredPoints > 0 && (
                    <div className="flex justify-between text-[#B86B19]">
                      <span>
                        Unlock bonus{" "}
                        {activeCardMetrics?.unlockUnlocked ? "(unlocked)" : "(locked)"}
                      </span>
                      <span className="font-mono tabular-nums">
                        +{formatPoints(preview.deferredPoints)}
                      </span>
                    </div>
                  )}
                  {preview.capOverflowAmount > 0 && (
                    <div className="flex items-center gap-1.5 text-[11px] text-[#8E3B3B] pt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {formatMoney(preview.capOverflowAmount, activeCard.currency)} is above
                        this month's bonus cap
                      </span>
                    </div>
                  )}
                  <div className="pt-2 mt-2 border-t border-[#E5DFD3] flex justify-between items-baseline">
                    <span className="font-semibold text-[#171614]">You'll Earn</span>
                    <span className="font-mono font-semibold text-[#1B6B5A] tabular-nums">
                      {formatPoints(preview.totalPointsIfUnlocked)} (
                      {preview.effectiveRate.toFixed(2)}×)
                    </span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !merchant.trim() || parsedAmount <= 0}
                className="mp-btn-accent w-full"
              >
                <Plus className="w-4 h-4" strokeWidth={1.8} />
                {submitting ? "Saving..." : strings.quickLogBtn}
              </button>
            </form>
          )}
        </div>

        {/* Right: Ledger History */}
        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] shadow-[0_6px_24px_rgba(23,22,20,0.025)]">
          <div className="px-6 py-5 border-b border-[#E5DFD3] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="mp-kicker">History</p>
              <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                {strings.txHistoryTitle}{" "}
                <span className="text-base font-sans font-normal text-[#8B867C] ml-1 tabular-nums">
                  ({filteredRows.length})
                </span>
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8B867C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={strings.searchPlaceholder}
                  className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[3px] pl-8 pr-3 py-1.5 text-xs text-[#171614] placeholder:text-[#9A958C] focus:outline-none focus:border-[#C85A32] w-48 sm:w-56"
                />
              </div>
              {workspace.transactions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Clear all logged purchases from your ledger?")) {
                      void onClearTransactions();
                    }
                  }}
                  className="text-[11px] text-[#8B867C] hover:text-[#8E3B3B] transition cursor-pointer whitespace-nowrap"
                >
                  {strings.clearLog}
                </button>
              )}
            </div>
          </div>

          {filteredRows.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <p className="font-editorial text-xl text-[#171614]">
                No purchases logged here yet
              </p>
              <p className="text-xs text-[#5C5850]">
                Add a purchase on the left to instantly see your miles and bonus progress.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5DFD3] bg-[#FAF7F2] text-[10px] uppercase tracking-[0.12em] text-[#5C5850]">
                    <th className="py-3 pl-6 pr-3 font-semibold">Date</th>
                    <th className="py-3 px-3 font-semibold">Purchase &amp; Card</th>
                    <th className="py-3 px-3 font-semibold text-right">Spent</th>
                    <th className="py-3 px-3 font-semibold text-right">Card</th>
                    <th className="py-3 px-3 font-semibold text-right">Portal</th>
                    <th className="py-3 px-3 font-semibold text-right">Bonus</th>
                    <th className="py-3 px-3 font-semibold text-right">Total</th>
                    <th className="py-3 pl-2 pr-5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1ECE3] text-sm">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.tx.id}
                      className="hover:bg-[#FAF7F2] transition-colors"
                    >
                      <td className="py-4 pl-6 pr-3 font-mono text-xs text-[#66625B] whitespace-nowrap align-top">
                        {row.tx.txDate}
                      </td>
                      <td className="py-4 px-3 align-top">
                        <PageLink
                          href={`${countryPrefix}/entry/${encodeURIComponent(row.tx.id)}`}
                          onNavigateHref={onNavigateHref}
                          className="font-medium text-[#171614] hover:text-[#C85A32] leading-snug block transition"
                        >
                          {row.tx.merchant}
                        </PageLink>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-[#5C5850]">
                          <PageLink
                            href={`${countryPrefix}/card/${encodeURIComponent(row.card.id)}`}
                            onNavigateHref={onNavigateHref}
                            className="hover:underline"
                          >
                            {row.card.name}
                          </PageLink>
                          <span className="text-[#CFC9BC]">/</span>
                          <span>{row.category.label}</span>
                          {row.tx.stackRate > 0 && (
                            <>
                              <span className="text-[#CFC9BC]">/</span>
                              <span className="text-[#24476B] font-medium">
                                {row.tx.stackSource || "Portal"} +{row.tx.stackRate}×
                              </span>
                            </>
                          )}
                          {row.capOverflowAmount > 0 && (
                            <span className="text-[#8E3B3B] font-medium">
                              · Over monthly cap
                            </span>
                          )}
                        </div>
                        {row.tx.notes && (
                          <p className="text-[11px] text-[#8B867C] mt-1">{row.tx.notes}</p>
                        )}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-xs text-[#171614] whitespace-nowrap tabular-nums align-top">
                        {formatMoney(row.tx.amount, row.card.currency)}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-xs text-[#171614] whitespace-nowrap tabular-nums align-top">
                        {formatPoints(row.statementPoints)}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-xs whitespace-nowrap tabular-nums align-top">
                        {row.stackPoints > 0 ? (
                          <span className="text-[#24476B] font-medium">
                            +{formatPoints(row.stackPoints)}
                          </span>
                        ) : (
                          <span className="text-[#CFC9BC]">—</span>
                        )}
                      </td>
                      <td className="py-4 px-3 text-right font-mono text-xs whitespace-nowrap tabular-nums align-top">
                        {row.deferredPoints > 0 ? (
                          <span
                            className={
                              row.deferredUnlocked
                                ? "text-[#B86B19] font-medium"
                                : "text-[#9A958C] line-through"
                            }
                            title={
                              row.deferredUnlocked
                                ? "Unlocked bonus"
                                : "Locked until spend requirement is met"
                            }
                          >
                            +{formatPoints(row.deferredPoints)}
                          </span>
                        ) : (
                          <span className="text-[#CFC9BC]">—</span>
                        )}
                      </td>
                      <td className="py-4 px-3 text-right whitespace-nowrap align-top">
                        <p className="font-mono text-xs font-semibold text-[#1B6B5A] tabular-nums">
                          {formatPoints(row.totalEffectivePoints)}
                        </p>
                        <p className="font-mono text-[10px] text-[#8B867C] tabular-nums">
                          {row.effectiveRate.toFixed(2)}×
                        </p>
                      </td>
                      <td className="py-4 pl-2 pr-5 text-right align-top">
                        <button
                          type="button"
                          onClick={() => void onDeleteTransaction(row.tx.id)}
                          className="text-[#CFC9BC] hover:text-[#8E3B3B] transition p-1 cursor-pointer"
                          aria-label={`Delete ${row.tx.merchant}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
