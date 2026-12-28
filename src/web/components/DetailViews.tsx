import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Link2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type {
  LoyaltyProgram,
  PortfolioSummary,
  ProgramAccountLink,
  RedemptionGoal,
  RewardCard,
  WorkspaceState,
} from "../../shared/types.ts";
import {
  getCardProductType,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { resolveProgramPortalInfo } from "../../shared/programSync.ts";
import {
  formatMoney,
  formatPoints,
  previewSingleTransaction,
} from "../../shared/engine.ts";
import { BrandEmblemBadge, CreditCardGraphic } from "./CardVisual.tsx";
import {
  formatRelativeSyncTime,
  getExpiryWarning,
  type SyncTargetProgram,
} from "./ProgramSyncModal.tsx";

export interface RouteLinkProps {
  href: string;
  onNavigateHref: (href: string) => void;
}

export function PageLink({
  href,
  onNavigateHref,
  onClick,
  className = "",
  children,
}: {
  href: string;
  onNavigateHref: (href: string) => void;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        onNavigateHref(href);
      }}
      className={className}
    >
      {children}
    </a>
  );
}

// ---------- 1. DEDICATED CARD DETAIL PAGE ----------

export function CardDetailPage({
  slug,
  countryPrefix,
  workspace,
  summary,
  catalogCards,
  catalogPrograms,
  onNavigateHref,
  onAddPresetCard,
  onDeleteCard,
}: {
  slug: string;
  countryPrefix: string;
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  onNavigateHref: (href: string) => void;
  onAddPresetCard: (preset: CardPreset) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
}) {
  const walletCard = workspace.cards.find((c) => c.id === slug);
  const presetCard = catalogCards.find(
    (p) =>
      p.presetId === slug ||
      (walletCard && p.name.toLowerCase() === walletCard.name.toLowerCase())
  );

  const displayCard: (RewardCard | CardPreset) | undefined = walletCard ?? presetCard;
  const [simAmount, setSimAmount] = useState("150");
  const [simCatKey, setSimCatKey] = useState(
    displayCard?.categories[0]?.key ?? "general"
  );
  const [simStack, setSimStack] = useState("0");
  const [adding, setAdding] = useState(false);

  const matchedWalletCard =
    walletCard ??
    workspace.cards.find(
      (c) => presetCard && c.name.toLowerCase() === presetCard.name.toLowerCase()
    );

  const programInfo = useMemo(() => {
    if (walletCard) {
      const wp = workspace.programs.find((p) => p.id === walletCard.programId);
      const pp = catalogPrograms.find(
        (p) => p.shortName.toLowerCase() === (wp?.shortName ?? "").toLowerCase()
      );
      return {
        id: wp?.id ?? pp?.presetId ?? "krisflyer",
        name: wp?.name ?? pp?.name ?? "Loyalty Program",
        shortName: wp?.shortName ?? pp?.shortName ?? "Points",
        unitName: wp?.unitName ?? pp?.unitName ?? "points",
        programType: wp?.programType ?? pp?.programType ?? "airline",
        brandPrimary: pp?.brandPrimary,
        brandSecondary: pp?.brandSecondary,
        brandCode: pp?.brandCode,
      };
    }
    if (presetCard) {
      const pp = catalogPrograms.find(
        (p) => p.presetId === presetCard.defaultProgramPresetId
      );
      return {
        id: pp?.presetId ?? presetCard.defaultProgramPresetId,
        name: pp?.name ?? "Loyalty Program",
        shortName: pp?.shortName ?? "Points",
        unitName: pp?.unitName ?? "points",
        programType: pp?.programType ?? "airline",
        brandPrimary: pp?.brandPrimary,
        brandSecondary: pp?.brandSecondary,
        brandCode: pp?.brandCode,
      };
    }
    return null;
  }, [walletCard, presetCard, workspace.programs, catalogPrograms]);

  if (!displayCard) {
    return (
      <div className="py-16 text-center space-y-4 animate-page-enter">
        <h1 className="font-editorial text-3xl text-[#171614]">Card not found</h1>
        <PageLink
          href={`${countryPrefix}/cards`}
          onNavigateHref={onNavigateHref}
          className="mp-btn-secondary inline-flex"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to All Cards &amp; Brands
        </PageLink>
      </div>
    );
  }

  const maxRate = Math.max(
    ...displayCard.categories.map((c) => c.rate + (c.deferredRate || 0)),
    0
  );

  const simPreview = previewSingleTransaction(
    {
      id: "sim",
      programId: "sim",
      name: displayCard.name,
      issuer: displayCard.issuer,
      currency: displayCard.currency,
      blockSize: displayCard.blockSize,
      roundingMode: displayCard.roundingMode,
      unlockEnabled: displayCard.unlockEnabled,
      unlockLabel: displayCard.unlockLabel,
      unlockTarget: displayCard.unlockTarget,
      unlockPeriod: displayCard.unlockPeriod,
      unlockBonusType: displayCard.unlockBonusType,
      unlockLumpSumPoints: displayCard.unlockLumpSumPoints,
      stackEnabled: displayCard.stackEnabled,
      stackName: displayCard.stackName,
      stackTransferNote: displayCard.stackTransferNote,
      categories: displayCard.categories,
      accentTone: displayCard.accentTone,
      createdAt: "",
    },
    simCatKey,
    parseFloat(simAmount) || 0,
    parseFloat(simStack) || 0
  );

  const cardTxs = matchedWalletCard
    ? [...summary.computedTransactions]
        .reverse()
        .filter((t) => t.card.id === matchedWalletCard.id)
    : [];

  const cardMetrics = matchedWalletCard
    ? summary.cardMetricsMap[matchedWalletCard.id]
    : undefined;

  return (
    <div className="space-y-12 animate-page-enter">
      {/* Breadcrumb */}
      <PageLink
        href={`${countryPrefix}/cards`}
        onNavigateHref={onNavigateHref}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5850] hover:text-[#171614] transition"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to All Global Cards &amp; Brands
      </PageLink>

      {/* Hero Split: Large Realistic Card Visual + Details */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-9 items-center">
        <div className="lg:col-span-5 max-w-[400px] w-full mx-auto">
          <CreditCardGraphic
            presetId={presetCard?.presetId}
            name={displayCard.name}
            issuer={displayCard.issuer}
            programShort={programInfo?.shortName}
            currency={displayCard.currency}
            topRateLabel={`Up to ${maxRate.toFixed(maxRate < 1 ? 2 : 1)}×`}
            visualStyle={presetCard?.visualStyle}
            network={presetCard?.network}
            cardTier={presetCard?.cardTier}
          />
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const pType = getCardProductType(presetCard ?? displayCard);
                return (
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5 rounded-[3px] border ${
                      pType === "debit"
                        ? "bg-[#EAF3FA] text-[#1D5488] border-[#C6DDF2]"
                        : pType === "loyalty"
                          ? "bg-[#FFF3E6] text-[#B85414] border-[#F2D3B3]"
                          : "bg-[#FAF7F2] text-[#5C5850] border-[#E5DFD3]"
                    }`}
                  >
                    {pType === "debit"
                      ? "Debit Card"
                      : pType === "loyalty"
                        ? "Loyalty Card"
                        : "Credit Card"}
                  </span>
                );
              })()}
              <p className="mp-kicker text-[#C85A32]">
                {displayCard.issuer} · {displayCard.currency}
                {presetCard ? ` · ${presetCard.region}` : ""}
              </p>
            </div>
            <h1 className="font-editorial text-[34px] sm:text-[42px] leading-[1.08] text-[#171614] mt-1.5">
              {displayCard.name}
            </h1>
            {presetCard?.tagline && (
              <p className="text-sm text-[#5C5850] mt-2 leading-relaxed">
                {presetCard.tagline}
              </p>
            )}
          </div>

          {/* Linked Brand Pill (Clickable to Brand Detail Page) */}
          {programInfo && (
            <PageLink
              href={`${countryPrefix}/brand/${encodeURIComponent(programInfo.id)}`}
              onNavigateHref={onNavigateHref}
              className="inline-flex items-center gap-3 p-2.5 pr-4 bg-[#FAF7F2] hover:bg-[#F3EDE3] border border-[#E5DFD3] rounded-[4px] transition"
            >
              <BrandEmblemBadge
                name={programInfo.name}
                shortName={programInfo.shortName}
                programType={programInfo.programType}
                brandPrimary={programInfo.brandPrimary}
                brandSecondary={programInfo.brandSecondary}
                brandCode={programInfo.brandCode}
                size="sm"
              />
              <div className="text-left">
                <p className="text-[10px] uppercase tracking-[0.12em] text-[#8B867C]">
                  Earns Rewards In
                </p>
                <p className="text-xs font-semibold text-[#171614]">
                  {programInfo.name} →
                </p>
              </div>
            </PageLink>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {matchedWalletCard ? (
              <>
                <PageLink
                  href={`${countryPrefix}`}
                  onNavigateHref={onNavigateHref}
                  className="mp-btn-accent text-xs"
                >
                  Log Spend on This Card
                  <ArrowRight className="w-3.5 h-3.5" />
                </PageLink>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B6B5A] bg-[#E8F4F0] border border-[#BDE0D4] px-3 py-2 rounded-[3px]">
                  <Check className="w-3.5 h-3.5" />
                  Active in Your Wallet
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      window.confirm(
                        `Remove ${matchedWalletCard.name} and its logged purchases from your wallet?`
                      )
                    ) {
                      await onDeleteCard(matchedWalletCard.id);
                      onNavigateHref(`${countryPrefix}/cards`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#8E3B3B] hover:underline px-2 py-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </>
            ) : presetCard ? (
              <button
                type="button"
                disabled={adding}
                onClick={async () => {
                  setAdding(true);
                  try {
                    await onAddPresetCard(presetCard);
                  } finally {
                    setAdding(false);
                  }
                }}
                className="mp-btn-accent text-xs"
              >
                <Plus className="w-4 h-4" />
                {adding ? "Adding to Wallet..." : "Add This Card to My Wallet"}
              </button>
            ) : null}
          </div>

          {/* Quick Spec Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-5 border-t border-[#F1ECE3] text-xs">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">
                Earning Block
              </p>
              <p className="font-mono font-medium text-[#171614] mt-0.5">
                {displayCard.blockSize > 0
                  ? `${formatMoney(displayCard.blockSize, displayCard.currency, 0)} (${displayCard.roundingMode})`
                  : "Exact amount"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">
                Portal Stacking
              </p>
              <p className="font-medium text-[#171614] mt-0.5">
                {displayCard.stackName || "Supported"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">
                Milestone Rule
              </p>
              <p className="font-medium text-[#171614] mt-0.5">
                {displayCard.unlockEnabled
                  ? formatMoney(displayCard.unlockTarget, displayCard.currency, 0) + " target"
                  : "No min. spend"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Split: Earn Rates Table + Instant Single-Card Simulator */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-5">
          <div>
            <p className="mp-kicker">Earning Schedule</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              How this card earns {programInfo?.unitName ?? "points"}
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E5DFD3] text-[10px] uppercase tracking-[0.12em] text-[#8B867C]">
                  <th className="py-2.5 text-left font-semibold">Spend Category</th>
                  <th className="py-2.5 text-right font-semibold">Base Rate</th>
                  <th className="py-2.5 text-right font-semibold">Bonus Rate</th>
                  <th className="py-2.5 text-right font-semibold">Cap / Rule</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1ECE3]">
                {displayCard.categories.map((cat) => (
                  <tr key={cat.key}>
                    <td className="py-3 pr-3 font-medium text-[#171614]">{cat.label}</td>
                    <td className="py-3 px-2 text-right font-mono text-[#171614]">
                      {cat.rate}×
                    </td>
                    <td className="py-3 px-2 text-right font-mono">
                      {cat.deferredRate > 0 ? (
                        <span className="text-[#B86B19] font-medium">
                          +{cat.deferredRate}×
                        </span>
                      ) : (
                        <span className="text-[#CFC9BC]">—</span>
                      )}
                    </td>
                    <td className="py-3 pl-2 text-right text-[#5C5850]">
                      {cat.monthlyCapSpend
                        ? `${formatMoney(cat.monthlyCapSpend, displayCard.currency, 0)}/mo`
                        : cat.countsTowardUnlock
                          ? "Counts to unlock"
                          : "Uncapped"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {displayCard.stackTransferNote && (
            <p className="text-xs text-[#5C5850] bg-[#FAF7F2] border border-[#E5DFD3] rounded-[4px] p-4 leading-relaxed">
              <strong className="text-[#171614]">Pro Tip:</strong>{" "}
              {displayCard.stackTransferNote}
            </p>
          )}
        </div>

        {/* Live Single-Card Calculator */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-4">
          <div>
            <p className="mp-kicker text-[#1B6B5A]">Instant Test</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              Calculate a purchase
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mp-label">Amount ({displayCard.currency})</label>
              <input
                type="number"
                step="0.01"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="mp-input font-mono"
              />
            </div>
            <div>
              <label className="mp-label">Category</label>
              <select
                value={simCatKey}
                onChange={(e) => setSimCatKey(e.target.value)}
                className="mp-input text-xs"
              >
                {displayCard.categories.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mp-label">Optional Extra Portal Bonus (×)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={simStack}
                onChange={(e) => setSimStack(e.target.value)}
                className="mp-input font-mono text-xs"
              />
            </div>
          </div>

          <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[4px] p-4 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#5C5850]">
              <span>Qualifying block</span>
              <span className="font-mono text-[#171614]">
                {formatMoney(simPreview.qualifyingSpend, displayCard.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#5C5850]">
              <span>Rounding remainder</span>
              <span className="font-mono text-[#8B867C]">
                {formatMoney(simPreview.wastedSpend, displayCard.currency)}
              </span>
            </div>
            <div className="flex justify-between text-[#5C5850]">
              <span>Card miles</span>
              <span className="font-mono text-[#171614]">
                {formatPoints(simPreview.statementPoints)}
              </span>
            </div>
            {simPreview.stackPoints > 0 && (
              <div className="flex justify-between text-[#24476B]">
                <span>Portal bonus</span>
                <span className="font-mono font-medium">
                  +{formatPoints(simPreview.stackPoints)}
                </span>
              </div>
            )}
            {simPreview.deferredPoints > 0 && (
              <div className="flex justify-between text-[#B86B19]">
                <span>Unlock bonus</span>
                <span className="font-mono">
                  +{formatPoints(simPreview.deferredPoints)}
                </span>
              </div>
            )}
            <div className="pt-2 mt-2 border-t border-[#E5DFD3] flex justify-between font-semibold text-[#1B6B5A]">
              <span>Total Yield</span>
              <span className="font-mono">
                {formatPoints(simPreview.totalPointsIfUnlocked)} (
                {simPreview.effectiveRate.toFixed(2)}×)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Logged Transactions on This Card (if in wallet) */}
      {cardMetrics && cardTxs.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-editorial text-2xl text-[#171614]">
              Your logged purchases on this card ({cardTxs.length})
            </h2>
            <span className="font-mono text-xs text-[#1B6B5A]">
              {formatPoints(cardMetrics.totalEffectivePoints)} total earned
            </span>
          </div>
          <div className="divide-y divide-[#F1ECE3]">
            {cardTxs.map((row) => (
              <PageLink
                key={row.tx.id}
                href={`${countryPrefix}/entry/${encodeURIComponent(row.tx.id)}`}
                onNavigateHref={onNavigateHref}
                className="py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF7F2] px-3 -mx-3 rounded-[4px] transition"
              >
                <div>
                  <p className="text-sm font-medium text-[#171614]">{row.tx.merchant}</p>
                  <p className="text-xs text-[#66625B]">
                    {row.tx.txDate} · {row.category.label}
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-xs text-[#171614]">
                    {formatMoney(row.tx.amount, row.card.currency)}
                  </p>
                  <p className="text-xs font-semibold text-[#1B6B5A]">
                    +{formatPoints(row.totalEffectivePoints)}
                  </p>
                </div>
              </PageLink>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------- 2. DEDICATED BRAND / LOYALTY PROGRAM DETAIL PAGE ----------

export function BrandDetailPage({
  slug,
  countryPrefix,
  workspace,
  summary,
  homeCurrency,
  catalogCards,
  catalogPrograms,
  programLinks,
  onOpenProgramSync,
  onNavigateHref,
  onAddProgram,
  onUpdateProgram,
  onAddPresetCard,
}: {
  slug: string;
  countryPrefix: string;
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  programLinks: ProgramAccountLink[];
  onOpenProgramSync: (target: SyncTargetProgram) => void;
  onNavigateHref: (href: string) => void;
  onAddProgram: (p: Omit<LoyaltyProgram, "id" | "createdAt">) => Promise<LoyaltyProgram>;
  onUpdateProgram: (
    id: string,
    p: Omit<LoyaltyProgram, "id" | "createdAt">
  ) => Promise<void>;
  onAddPresetCard: (preset: CardPreset) => Promise<void>;
}) {
  const presetProgram =
    catalogPrograms.find((p) => p.presetId === slug) ??
    catalogPrograms.find((p) => {
      const byId = workspace.programs.find((wp) => wp.id === slug);
      if (!byId) return false;
      return (
        p.shortName.toLowerCase() === byId.shortName.toLowerCase() ||
        p.name.toLowerCase() === byId.name.toLowerCase()
      );
    });

  const walletProgram =
    workspace.programs.find((p) => p.id === slug) ??
    (presetProgram
      ? workspace.programs.find(
          (p) =>
            p.shortName.toLowerCase() === presetProgram.shortName.toLowerCase() ||
            p.name.toLowerCase() === presetProgram.name.toLowerCase()
        )
      : undefined);

  const displayProgram = walletProgram ?? presetProgram;
  const [balStr, setBalStr] = useState(
    String(walletProgram?.startingBalance ?? 0)
  );
  const [cppStr, setCppStr] = useState(
    String(displayProgram?.valuationCpp ?? 1.8)
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setBalStr(String(walletProgram?.startingBalance ?? 0));
    setCppStr(String(displayProgram?.valuationCpp ?? 1.8));
  }, [walletProgram?.id, walletProgram?.startingBalance, displayProgram?.valuationCpp]);

  if (!displayProgram) {
    return (
      <div className="py-16 text-center space-y-4 animate-page-enter">
        <h1 className="font-editorial text-3xl text-[#171614]">Brand not found</h1>
        <PageLink
          href={`${countryPrefix}/cards`}
          onNavigateHref={onNavigateHref}
          className="mp-btn-secondary inline-flex"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Cards &amp; Brands
        </PageLink>
      </div>
    );
  }

  const pm = walletProgram ? summary.programMetricsMap[walletProgram.id] : undefined;
  const matchingCatalogCards = catalogCards.filter(
    (c) =>
      c.defaultProgramPresetId === presetProgram?.presetId ||
      c.defaultProgramPresetId === slug
  );
  const linkedAccount =
    programLinks.find(
      (l) =>
        (walletProgram && l.programId === walletProgram.id) ||
        (presetProgram && l.programId === presetProgram.presetId) ||
        l.programId === slug ||
        l.programName.toLowerCase() === displayProgram.name.toLowerCase() ||
        (presetProgram && l.programName.toLowerCase() === presetProgram.name.toLowerCase())
    ) ?? null;
  const portalInfo = resolveProgramPortalInfo(
    displayProgram.name,
    displayProgram.shortName,
    presetProgram?.presetId || walletProgram?.id || slug
  );
  const expiryInfo = linkedAccount
    ? getExpiryWarning(linkedAccount.pointsExpiryDate)
    : null;
  const trackedEarned = pm ? Math.max(0, pm.totalCurrentBalance - pm.startingBalance) : 0;

  function openSync() {
    if (!displayProgram) return;
    onOpenProgramSync({
      programId: walletProgram ? walletProgram.id : presetProgram?.presetId || slug,
      presetId: presetProgram?.presetId,
      name: displayProgram.name,
      shortName: displayProgram.shortName,
      programType: displayProgram.programType,
      unitName: displayProgram.unitName,
      currentTrackedEarned: trackedEarned,
      currentTotalBalance: pm
        ? pm.totalCurrentBalance
        : linkedAccount?.syncedBalance ?? 0,
      brandPrimary: presetProgram?.brandPrimary,
      brandSecondary: presetProgram?.brandSecondary,
      brandCode: presetProgram?.brandCode,
    });
  }

  return (
    <div className="space-y-12 animate-page-enter">
      <PageLink
        href={`${countryPrefix}/cards`}
        onNavigateHref={onNavigateHref}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5850] hover:text-[#171614]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to All Cards &amp; Brands
      </PageLink>

      {/* Brand Hero */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-4">
            <BrandEmblemBadge
              name={displayProgram.name}
              shortName={displayProgram.shortName}
              programType={displayProgram.programType}
              brandPrimary={presetProgram?.brandPrimary}
              brandSecondary={presetProgram?.brandSecondary}
              brandCode={presetProgram?.brandCode}
              size="lg"
            />
            <div>
              <p className="mp-kicker text-[#C85A32]">
                {displayProgram.programType} rewards brand
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-0.5">
                {displayProgram.name}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#5C5850] leading-relaxed max-w-2xl">
            {displayProgram.notes}
          </p>

          {displayProgram.transferPartners.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="mp-kicker">Transfer Partners &amp; Ecosystem</p>
              <div className="flex flex-wrap gap-2">
                {displayProgram.transferPartners.map((partner) => (
                  <span
                    key={partner}
                    className="text-xs px-3 py-1 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[3px] text-[#171614]"
                  >
                    {partner}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Balance & Valuation Card */}
        <div className="lg:col-span-4 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] p-6 space-y-4">
          {walletProgram ? (
            <>
              <div>
                <p className="mp-kicker">Your Live Balance</p>
                <p className="font-editorial text-4xl text-[#171614] tabular-nums mt-1">
                  {formatPoints(pm?.totalCurrentBalance ?? walletProgram.startingBalance)}
                </p>
                <p className="text-xs text-[#1B6B5A] font-mono mt-0.5">
                  ≈ {formatMoney(pm?.estimatedValue ?? 0, homeCurrency, 0)} est. value
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#E5DFD3]">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[#5C5850] block mb-1">
                    Starting Balance
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={balStr}
                    onChange={(e) => setBalStr(e.target.value)}
                    className="mp-input py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[#5C5850] block mb-1">
                    Value (¢/unit)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={cppStr}
                    onChange={(e) => setCppStr(e.target.value)}
                    className="mp-input py-1.5 font-mono text-xs"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateProgram(walletProgram.id, {
                    name: walletProgram.name,
                    shortName: walletProgram.shortName,
                    programType: walletProgram.programType,
                    unitName: walletProgram.unitName,
                    startingBalance: parseFloat(balStr) || 0,
                    valuationCpp: parseFloat(cppStr) || walletProgram.valuationCpp,
                    transferPartners: walletProgram.transferPartners,
                    notes: walletProgram.notes,
                  });
                  setSavedMsg("Balance & valuation updated.");
                }}
                className="mp-btn-accent w-full text-xs"
              >
                Save Balance Changes
              </button>
              {savedMsg && <p className="text-xs text-[#1B6B5A]">{savedMsg}</p>}
            </>
          ) : presetProgram ? (
            <div className="space-y-3">
              <p className="mp-kicker">Track This Brand</p>
              <p className="text-xs text-[#5C5850] leading-relaxed">
                Add {presetProgram.shortName} to your portfolio to track your existing
                points, card earnings, and travel goals.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const created = await onAddProgram({
                    name: presetProgram.name,
                    shortName: presetProgram.shortName,
                    programType: presetProgram.programType,
                    unitName: presetProgram.unitName,
                    startingBalance: 0,
                    valuationCpp: presetProgram.valuationCpp,
                    transferPartners: presetProgram.transferPartners,
                    notes: presetProgram.notes,
                  });
                  onNavigateHref(`${countryPrefix}/brand/${encodeURIComponent(created.id)}`);
                }}
                className="mp-btn-accent w-full text-xs"
              >
                <Plus className="w-4 h-4" />
                Add {presetProgram.shortName} to My Wallet
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Linked Loyalty Status & Point Sync Hub for this Brand */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="mp-kicker text-[#1B6B5A] flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              Company Account Link &amp; Point Status Sync
            </p>
            <h2 className="font-editorial text-2xl text-[#171614]">
              {linkedAccount
                ? `${displayProgram.shortName} linked (${linkedAccount.tierStatus})`
                : `Sync your live ${displayProgram.shortName} status`}
            </h2>
            <p className="text-xs text-[#5C5850] max-w-2xl">
              {linkedAccount
                ? `Last synced ${formatRelativeSyncTime(linkedAccount.lastSyncedAt)} · ${linkedAccount.memberIdMasked || "Member linked"} · Automatically reconciled with your Milepost spend ledger.`
                : portalInfo.syncTip}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {portalInfo.portalUrl && (
              <a
                href={portalInfo.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mp-btn-secondary text-xs py-2"
              >
                {portalInfo.portalLabel}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={openSync}
              className="mp-btn-accent text-xs py-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {linkedAccount ? "Update / Sync Points" : `Link ${displayProgram.shortName} Account`}
            </button>
          </div>
        </div>

        {linkedAccount ? (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-4 border-t border-[#F1ECE3]">
            <div className="p-3.5 bg-[#F4F8F5] border border-[#D4E7DF] rounded-[5px]">
              <p className="text-[10px] uppercase tracking-wider text-[#2E5B4D]">Sync Status</p>
              <p className="text-sm font-semibold text-[#1B6B5A] mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Synced ({formatRelativeSyncTime(linkedAccount.lastSyncedAt)})
              </p>
            </div>
            <div className="p-3.5 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px]">
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">Status Tier</p>
              <p className="text-sm font-semibold text-[#171614] mt-1">
                {linkedAccount.tierStatus}
              </p>
              {linkedAccount.memberIdMasked && (
                <p className="text-[11px] font-mono text-[#5C5850] mt-0.5">
                  ID {linkedAccount.memberIdMasked}
                </p>
              )}
            </div>
            <div className="p-3.5 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px]">
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">Last Synced Balance</p>
              <p className="font-mono text-base font-semibold text-[#171614] mt-1">
                {formatPoints(linkedAccount.syncedBalance)} {displayProgram.unitName}
              </p>
            </div>
            <div
              className={`p-3.5 rounded-[5px] border ${
                expiryInfo?.urgent
                  ? "bg-[#FFF6EC] border-[#F0CFA8]"
                  : "bg-[#FAF7F2] border-[#E5DFD3]"
              }`}
            >
              <p className="text-[10px] uppercase tracking-wider text-[#8B867C]">Points Expiry</p>
              <p
                className={`text-sm font-medium mt-1 flex items-center gap-1.5 ${
                  expiryInfo?.urgent ? "text-[#B85414]" : "text-[#171614]"
                }`}
              >
                {expiryInfo?.urgent && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                {expiryInfo ? expiryInfo.label : "No expiry date set"}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-[#5C5850] pt-3 border-t border-[#F1ECE3]">
            <ShieldCheck className="w-4 h-4 text-[#1B6B5A] shrink-0" />
            <span>
              Zero passwords required — use Quick Sync, upload a screenshot from your {displayProgram.shortName} app, or paste a statement snippet for instant AI extraction.
            </span>
          </div>
        )}
      </section>

      {/* Cards that earn into this Brand */}
      {matchingCatalogCards.length > 0 && (
        <section className="space-y-5">
          <div>
            <p className="mp-kicker">Compatible Cards</p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              Cards that earn {displayProgram.shortName} ({matchingCatalogCards.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {matchingCatalogCards.map((card) => {
              const maxRate = Math.max(
                ...card.categories.map((c) => c.rate + (c.deferredRate || 0)),
                0
              );
              return (
                <div
                  key={card.presetId}
                  className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-4 flex flex-col justify-between gap-4 hover:border-[#C85A32] transition"
                >
                  <PageLink
                    href={`${countryPrefix}/card/${encodeURIComponent(card.presetId)}`}
                    onNavigateHref={onNavigateHref}
                    className="block space-y-3"
                  >
                    <CreditCardGraphic
                      presetId={card.presetId}
                      name={card.name}
                      issuer={card.issuer}
                      programShort={displayProgram.shortName}
                      currency={card.currency}
                      topRateLabel={`Up to ${maxRate.toFixed(maxRate < 1 ? 2 : 1)}×`}
                      visualStyle={card.visualStyle}
                      network={card.network}
                      cardTier={card.cardTier}
                      compact
                    />
                    <div>
                      <h3 className="font-editorial text-lg text-[#171614] leading-snug">
                        {card.name}
                      </h3>
                      <p className="text-xs text-[#5C5850] mt-1 line-clamp-2">
                        {card.tagline}
                      </p>
                    </div>
                  </PageLink>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F1ECE3]">
                    <PageLink
                      href={`${countryPrefix}/card/${encodeURIComponent(card.presetId)}`}
                      onNavigateHref={onNavigateHref}
                      className="text-xs font-medium text-[#171614] hover:text-[#C85A32]"
                    >
                      Inspect Card →
                    </PageLink>
                    <button
                      type="button"
                      onClick={() => void onAddPresetCard(card)}
                      className="mp-btn-secondary text-[11px] py-1 px-2.5"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

// ---------- 3. DEDICATED TRANSACTION ENTRY RECEIPT PAGE ----------

export function EntryDetailPage({
  txId,
  countryPrefix,
  summary,
  catalogCards,
  onNavigateHref,
  onDeleteTransaction,
}: {
  txId: string;
  countryPrefix: string;
  summary: PortfolioSummary;
  catalogCards: CardPreset[];
  onNavigateHref: (href: string) => void;
  onDeleteTransaction: (id: string) => Promise<void>;
}) {
  const row = summary.computedTransactions.find((t) => t.tx.id === txId);
  if (!row) {
    return (
      <div className="py-16 text-center space-y-4 animate-page-enter">
        <h1 className="font-editorial text-3xl text-[#171614]">Purchase entry not found</h1>
        <PageLink
          href={countryPrefix}
          onNavigateHref={onNavigateHref}
          className="mp-btn-secondary inline-flex"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Ledger
        </PageLink>
      </div>
    );
  }

  const presetMatch = catalogCards.find(
    (c) => c.name.toLowerCase() === row.card.name.toLowerCase()
  );

  return (
    <div className="max-w-3xl space-y-8 animate-page-enter">
      <PageLink
        href={countryPrefix}
        onNavigateHref={onNavigateHref}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5850] hover:text-[#171614]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to My Ledger
      </PageLink>

      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-9 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b border-[#F1ECE3]">
          <div className="space-y-2">
            <p className="mp-kicker text-[#C85A32]">
              Purchase Receipt · {row.tx.txDate}
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614]">
              {row.tx.merchant}
            </h1>
            <p className="text-sm text-[#5C5850]">
              {row.category.label} · Paid with{" "}
              <PageLink
                href={`${countryPrefix}/card/${encodeURIComponent(row.card.id)}`}
                onNavigateHref={onNavigateHref}
                className="font-medium text-[#171614] underline underline-offset-4"
              >
                {row.card.name}
              </PageLink>
            </p>
          </div>
          <div className="w-full sm:w-56 shrink-0">
            <PageLink
              href={`${countryPrefix}/card/${encodeURIComponent(row.card.id)}`}
              onNavigateHref={onNavigateHref}
              className="block"
            >
              <CreditCardGraphic
                presetId={presetMatch?.presetId}
                name={row.card.name}
                issuer={row.card.issuer}
                programShort={row.program.shortName}
                currency={row.card.currency}
                visualStyle={presetMatch?.visualStyle}
                network={presetMatch?.network}
                compact
              />
            </PageLink>
          </div>
        </div>

        {/* Exact Math Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
          <div>
            <p className="mp-kicker">Amount Paid</p>
            <p className="font-mono text-xl text-[#171614] mt-1">
              {formatMoney(row.tx.amount, row.card.currency)}
            </p>
          </div>
          <div>
            <p className="mp-kicker">Qualifying Block</p>
            <p className="font-mono text-xl text-[#171614] mt-1">
              {formatMoney(row.qualifyingSpend, row.card.currency)}
            </p>
          </div>
          <div>
            <p className="mp-kicker">Rounding Remainder</p>
            <p className="font-mono text-xl text-[#8B867C] mt-1">
              {formatMoney(row.wastedSpend, row.card.currency)}
            </p>
          </div>
          <div>
            <p className="mp-kicker">Effective Yield</p>
            <p className="font-mono text-xl text-[#1B6B5A] font-semibold mt-1">
              {row.effectiveRate.toFixed(2)}×
            </p>
          </div>
        </div>

        <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#5C5850]">Card Statement Miles</span>
            <span className="font-mono text-[#171614]">
              {formatPoints(row.statementPoints)} {row.program.unitName}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C5850]">
              Portal Stack ({row.tx.stackSource || "None"})
            </span>
            <span className="font-mono text-[#24476B]">
              +{formatPoints(row.stackPoints)} {row.program.unitName}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C5850]">
              Deferred Unlock Bonus ({row.deferredUnlocked ? "Unlocked" : "Pending"})
            </span>
            <span className="font-mono text-[#B86B19]">
              +{formatPoints(row.deferredPoints)} {row.program.unitName}
            </span>
          </div>
          <div className="pt-3 border-t border-[#E5DFD3] flex justify-between font-semibold text-[#1B6B5A] text-base">
            <span>Total Effective Earned</span>
            <span className="font-mono">
              {formatPoints(row.totalEffectivePoints)} {row.program.unitName}
            </span>
          </div>
        </div>

        {row.tx.notes && (
          <div className="text-sm text-[#5C5850]">
            <p className="mp-kicker mb-1">Your Note</p>
            <p>{row.tx.notes}</p>
          </div>
        )}

        <div className="pt-4 border-t border-[#F1ECE3] flex items-center justify-between">
          <PageLink
            href={`${countryPrefix}/brand/${encodeURIComponent(row.program.id)}`}
            onNavigateHref={onNavigateHref}
            className="text-xs font-medium text-[#171614] underline underline-offset-4"
          >
            View {row.program.name} Balance →
          </PageLink>
          <button
            type="button"
            onClick={async () => {
              if (window.confirm(`Delete "${row.tx.merchant}" from your ledger?`)) {
                await onDeleteTransaction(row.tx.id);
                onNavigateHref(countryPrefix);
              }
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E3B3B] hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Entry
          </button>
        </div>
      </section>
    </div>
  );
}

// ---------- 4. DEDICATED TRIP GOAL DETAIL PAGE ----------

export function GoalDetailPage({
  goalId,
  countryPrefix,
  workspace,
  summary,
  homeCurrency,
  catalogPrograms,
  onNavigateHref,
  onDeleteGoal,
}: {
  goalId: string;
  countryPrefix: string;
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  catalogPrograms: ProgramPreset[];
  onNavigateHref: (href: string) => void;
  onDeleteGoal: (id: string) => Promise<void>;
}) {
  const goal: RedemptionGoal | undefined = workspace.goals.find((g) => g.id === goalId);
  if (!goal) {
    return (
      <div className="py-16 text-center space-y-4 animate-page-enter">
        <h1 className="font-editorial text-3xl text-[#171614]">Trip goal not found</h1>
        <PageLink
          href={`${countryPrefix}/goals`}
          onNavigateHref={onNavigateHref}
          className="mp-btn-secondary inline-flex"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Trip Goals
        </PageLink>
      </div>
    );
  }

  const prog = workspace.programs.find((p) => p.id === goal.programId);
  const presetProg = catalogPrograms.find(
    (p) => p.shortName.toLowerCase() === (prog?.shortName ?? "").toLowerCase()
  );
  const pm = summary.programMetricsMap[goal.programId];
  const available = pm?.totalCurrentBalance ?? 0;
  const pct = Math.min(100, (available / goal.targetPoints) * 100);
  const remaining = Math.max(0, goal.targetPoints - available);
  const impliedCpp =
    goal.cashPriceEstimate > 0
      ? (goal.cashPriceEstimate / goal.targetPoints) * 100
      : 0;

  return (
    <div className="max-w-3xl space-y-8 animate-page-enter">
      <PageLink
        href={`${countryPrefix}/goals`}
        onNavigateHref={onNavigateHref}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5850] hover:text-[#171614]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to All Trip Goals
      </PageLink>

      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-9 space-y-7">
        <div className="flex items-start gap-4">
          {prog && (
            <BrandEmblemBadge
              name={prog.name}
              shortName={prog.shortName}
              programType={prog.programType}
              brandPrimary={presetProg?.brandPrimary}
              brandSecondary={presetProg?.brandSecondary}
              brandCode={presetProg?.brandCode}
              size="lg"
            />
          )}
          <div>
            <p className="mp-kicker text-[#C85A32]">
              {prog?.name ?? "Loyalty Program"}
              {goal.targetDate ? ` · Target ${goal.targetDate}` : ""}
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-1">
              {goal.title}
            </h1>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="w-full h-2 bg-[#F1ECE3] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                remaining === 0 ? "bg-[#1B6B5A]" : "bg-[#C85A32]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-sm">
            <span className="text-[#171614] font-medium">
              {formatPoints(available)} / {formatPoints(goal.targetPoints)}{" "}
              {prog?.unitName ?? "points"}
            </span>
            <span className="text-[#1B6B5A] font-semibold">
              {remaining === 0
                ? "Ready to Book!"
                : `${formatPoints(remaining)} more needed`}
            </span>
          </div>
        </div>

        {impliedCpp > 0 && (
          <div className="bg-[#E8F4F0] border border-[#BDE0D4] rounded-[4px] p-4 flex items-center justify-between">
            <span className="text-xs text-[#13473C]">
              Redeeming instead of paying{" "}
              <strong>{formatMoney(goal.cashPriceEstimate, homeCurrency, 0)}</strong> cash
              gives you:
            </span>
            <span className="font-mono text-base font-semibold text-[#1B6B5A]">
              {impliedCpp.toFixed(2)}¢ / {prog?.unitName.slice(0, -1) ?? "pt"}
            </span>
          </div>
        )}

        {goal.notes && (
          <p className="text-sm text-[#5C5850] leading-relaxed">{goal.notes}</p>
        )}

        <div className="pt-4 border-t border-[#F1ECE3] flex items-center justify-between">
          {prog && (
            <PageLink
              href={`${countryPrefix}/brand/${encodeURIComponent(prog.id)}`}
              onNavigateHref={onNavigateHref}
              className="text-xs font-medium text-[#171614] underline underline-offset-4"
            >
              See All Cards Earning {prog.shortName} →
            </PageLink>
          )}
          <button
            type="button"
            onClick={async () => {
              await onDeleteGoal(goal.id);
              onNavigateHref(`${countryPrefix}/goals`);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#8E3B3B] hover:underline cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Goal
          </button>
        </div>
      </section>
    </div>
  );
}
