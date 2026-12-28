import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type {
  CardCategory,
  CardProductType,
  LoyaltyProgram,
  PortfolioSummary,
  ProgramAccountLink,
  ProgramType,
  RewardCard,
  RoundingMode,
  UnitName,
  WorkspaceState,
} from "../../shared/types.ts";
import {
  CURRENCY_SYMBOLS,
  formatMoney,
  formatPoints,
} from "../../shared/engine.ts";
import {
  getCardProductType,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { COUNTRY_LIST, type CountryCode } from "../../shared/countries.ts";
import { submitCardRequest } from "../lib/api.ts";
import { FEATURED_BANK_LOGOS } from "../lib/brandLogos.ts";
import { BrandEmblemBadge, CreditCardGraphic } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";
import {
  formatRelativeSyncTime,
  getExpiryWarning,
  type SyncTargetProgram,
} from "./ProgramSyncModal.tsx";

interface PortfolioViewProps {
  workspace: WorkspaceState;
  summary: PortfolioSummary;
  homeCurrency: string;
  countryCode: CountryCode;
  countryPrefix: string;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  programLinks: ProgramAccountLink[];
  onOpenProgramSync: (target: SyncTargetProgram) => void;
  onOpenCardCustomizer?: () => void;
  onNavigateHref: (href: string) => void;
  onAddProgram: (p: Omit<LoyaltyProgram, "id" | "createdAt">) => Promise<LoyaltyProgram>;
  onUpdateProgram: (
    id: string,
    p: Omit<LoyaltyProgram, "id" | "createdAt">
  ) => Promise<void>;
  onDeleteProgram: (id: string) => Promise<void>;
  onAddCard: (c: Omit<RewardCard, "id" | "createdAt">) => Promise<void>;
  onDeleteCard: (id: string) => Promise<void>;
}

const PROGRAM_TYPE_LABELS: Record<ProgramType, string> = {
  airline: "Airline",
  bank: "Bank Currency",
  hotel: "Hotel",
  travel: "Everyday & Travel",
};

const CARD_PRODUCT_LABELS: Record<CardProductType, string> = {
  credit: "Credit",
  debit: "Debit",
  loyalty: "Loyalty",
};

export function PortfolioView({
  workspace,
  summary,
  homeCurrency,
  countryCode,
  countryPrefix,
  catalogCards,
  catalogPrograms,
  programLinks,
  onOpenProgramSync,
  onOpenCardCustomizer,
  onNavigateHref,
  onAddProgram,
  onAddCard,
  onDeleteCard,
}: PortfolioViewProps) {
  // Show ALL global cards right on the page (local country sorted first!)
  const [regionFilter, setRegionFilter] = useState<string>("All");
  const [bankFilter, setBankFilter] = useState<string>("all");
  const [cardTypeFilter, setCardTypeFilter] = useState<"all" | CardProductType>("all");
  const [cardSearch, setCardSearch] = useState("");
  const [brandTypeFilter, setBrandTypeFilter] = useState<string>("all");
  const [busyPresetId, setBusyPresetId] = useState<string | null>(null);
  const [showCustomCard, setShowCustomCard] = useState(false);
  const [showAddProgram, setShowAddProgram] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);

  // Request new card / update
  const [reqCardName, setReqCardName] = useState("");
  const [reqIssuer, setReqIssuer] = useState("");
  const [reqDetails, setReqDetails] = useState("");
  const [reqStatus, setReqStatus] = useState<string | null>(null);

  // Custom Program Form
  const [progName, setProgName] = useState("");
  const [progShort, setProgShort] = useState("");
  const [progType, setProgType] = useState<ProgramType>("airline");
  const [progUnit, setProgUnit] = useState<UnitName>("miles");
  const [progBalance, setProgBalance] = useState("0");
  const [progCpp, setProgCpp] = useState("1.8");
  const [progPartners, setProgPartners] = useState("");
  const [progNotes, setProgNotes] = useState("");

  // Custom Card Form
  const [cName, setCName] = useState("");
  const [cIssuer, setCIssuer] = useState("");
  const [cCardCategory, setCCardCategory] = useState<CardProductType>("credit");
  const [cProgramId, setCProgramId] = useState(workspace.programs[0]?.id ?? "");
  const [cCurrency, setCCurrency] = useState(homeCurrency);
  const [cBlockSize, setCBlockSize] = useState("1");
  const [cRounding, setCRounding] = useState<RoundingMode>("floor");
  const [cUnlockEnabled, setCUnlockEnabled] = useState(false);
  const [cUnlockLabel, setCUnlockLabel] = useState("");
  const [cUnlockTarget, setCUnlockTarget] = useState("1000");
  const [cUnlockType, setCUnlockType] = useState<"deferred_rate" | "lump_sum">("lump_sum");
  const [cUnlockLumpSum, setCUnlockLumpSum] = useState("50000");
  const [cStackName, setCStackName] = useState("Shopping Portal / App");
  const [cCategories, setCCategories] = useState<CardCategory[]>([
    {
      key: "bonus_dining",
      label: "Dining & Restaurants",
      groupTag: "dining",
      rate: 4.0,
      deferredRate: 0,
      countsTowardUnlock: true,
      monthlyCapSpend: 1000,
      baseRateAfterCap: 1.0,
    },
    {
      key: "travel",
      label: "Flights & Hotels",
      groupTag: "flights",
      rate: 3.0,
      deferredRate: 0,
      countsTowardUnlock: true,
    },
    {
      key: "general",
      label: "General Everyday Spend",
      groupTag: "general",
      rate: 1.2,
      deferredRate: 0,
      countsTowardUnlock: true,
    },
  ]);

  async function handleQuickAddPresetCard(preset: CardPreset) {
    setBusyPresetId(preset.presetId);
    try {
      const presetProg = catalogPrograms.find(
        (p) => p.presetId === preset.defaultProgramPresetId
      );
      let programId = workspace.programs.find(
        (p) =>
          p.shortName.toLowerCase() === (presetProg?.shortName ?? "").toLowerCase() ||
          p.name.toLowerCase() === (presetProg?.name ?? "").toLowerCase()
      )?.id;

      if (!programId && presetProg) {
        const created = await onAddProgram({
          name: presetProg.name,
          shortName: presetProg.shortName,
          programType: presetProg.programType,
          unitName: presetProg.unitName,
          startingBalance: 0,
          valuationCpp: presetProg.valuationCpp,
          transferPartners: presetProg.transferPartners,
          notes: presetProg.notes,
        });
        programId = created.id;
      }

      if (!programId) {
        const fallback = workspace.programs[0];
        if (!fallback) return;
        programId = fallback.id;
      }

      await onAddCard({
        programId,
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
        cardCategory: getCardProductType(preset),
      });
    } finally {
      setBusyPresetId(null);
    }
  }

  async function handleCreateCustomProgram(e: React.FormEvent) {
    e.preventDefault();
    if (!progName.trim()) return;
    await onAddProgram({
      name: progName.trim(),
      shortName: progShort.trim() || progName.trim().slice(0, 18),
      programType: progType,
      unitName: progUnit,
      startingBalance: parseFloat(progBalance) || 0,
      valuationCpp: parseFloat(progCpp) || 1.5,
      transferPartners: progPartners
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      notes: progNotes.trim(),
    });
    setProgName("");
    setProgShort("");
    setProgBalance("0");
    setProgPartners("");
    setProgNotes("");
    setShowAddProgram(false);
  }

  async function handleCreateCustomCard(e: React.FormEvent) {
    e.preventDefault();
    const targetProgId = workspace.programs.some((p) => p.id === cProgramId)
      ? cProgramId
      : workspace.programs[0]?.id;
    if (!cName.trim() || !targetProgId) return;

    await onAddCard({
      programId: targetProgId,
      name: cName.trim(),
      issuer: cIssuer.trim() || "Custom Bank",
      currency: cCurrency,
      blockSize: parseFloat(cBlockSize) || 0,
      roundingMode: cRounding,
      unlockEnabled: cUnlockEnabled,
      unlockLabel: cUnlockLabel.trim() || "Spend Milestone",
      unlockTarget: parseFloat(cUnlockTarget) || 0,
      unlockPeriod: cUnlockType === "lump_sum" ? "welcome" : "annual",
      unlockBonusType: cUnlockType,
      unlockLumpSumPoints:
        cUnlockType === "lump_sum" ? parseFloat(cUnlockLumpSum) || 0 : 0,
      stackEnabled: true,
      stackName: cStackName.trim() || "Portal Stack",
      stackTransferNote: "",
      categories: cCategories.filter((cat) => cat.label.trim().length > 0),
      accentTone: "forest",
      cardCategory: cCardCategory,
    });

    setCName("");
    setCIssuer("");
    setShowCustomCard(false);
  }

  async function handleSubmitCardRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqCardName.trim()) return;
    try {
      await submitCardRequest({
        countryCode,
        cardName: reqCardName,
        issuer: reqIssuer,
        details: reqDetails,
      });
      setReqStatus("Request saved — thank you! We'll add it to the global catalog.");
      setReqCardName("");
      setReqIssuer("");
      setReqDetails("");
    } catch (err) {
      setReqStatus(
        err instanceof Error ? err.message : "Sign in to submit a card request."
      );
    }
  }

  const availableRegions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of catalogCards) {
      counts.set(c.region, (counts.get(c.region) ?? 0) + 1);
    }
    return [
      { label: "All", count: catalogCards.length },
      ...COUNTRY_LIST.filter((c) => c.code !== "global" && counts.has(c.name)).map(
        (c) => ({ label: c.name, count: counts.get(c.name) ?? 0 })
      ),
    ];
  }, [catalogCards]);

  // Sort so the user's current country's cards ALWAYS appear first when viewing "All"
  const displayedGlobalCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return [...catalogCards]
      .filter((c) => {
        const matchRegion = regionFilter === "All" || c.region === regionFilter;
        if (!matchRegion) return false;
        if (bankFilter !== "all") {
          const hay = `${c.issuer} ${c.name} ${c.defaultProgramPresetId}`.toLowerCase();
          if (!hay.includes(bankFilter)) return false;
        }
        if (cardTypeFilter !== "all" && getCardProductType(c) !== cardTypeFilter) {
          return false;
        }
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.issuer.toLowerCase().includes(q) ||
          c.region.toLowerCase().includes(q) ||
          c.tagline.toLowerCase().includes(q) ||
          c.defaultProgramPresetId.toLowerCase().includes(q) ||
          getCardProductType(c).includes(q)
        );
      })
      .sort((a, b) => {
        const aLocal = a.countryCode === countryCode ? 0 : 1;
        const bLocal = b.countryCode === countryCode ? 0 : 1;
        return aLocal - bLocal;
      });
  }, [catalogCards, regionFilter, bankFilter, cardTypeFilter, cardSearch, countryCode]);

  const cardTypeCounts = useMemo(() => {
    let credit = 0;
    let debit = 0;
    let loyalty = 0;
    for (const c of catalogCards) {
      const t = getCardProductType(c);
      if (t === "debit") debit++;
      else if (t === "loyalty") loyalty++;
      else credit++;
    }
    return { all: catalogCards.length, credit, debit, loyalty };
  }, [catalogCards]);

  const creditCardsList = useMemo(
    () => displayedGlobalCards.filter((c) => getCardProductType(c) === "credit"),
    [displayedGlobalCards]
  );
  const debitCardsList = useMemo(
    () => displayedGlobalCards.filter((c) => getCardProductType(c) === "debit"),
    [displayedGlobalCards]
  );
  const loyaltyCardsList = useMemo(
    () => displayedGlobalCards.filter((c) => getCardProductType(c) === "loyalty"),
    [displayedGlobalCards]
  );

  function findLinkForBrand(brand: ProgramPreset, owned?: LoyaltyProgram): ProgramAccountLink | null {
    return (
      programLinks.find(
        (l) =>
          (owned && l.programId === owned.id) ||
          l.programId === brand.presetId ||
          l.programName.toLowerCase() === brand.name.toLowerCase()
      ) ?? null
    );
  }

  function renderPresetCardTile(preset: CardPreset) {
    const prog = catalogPrograms.find(
      (p) => p.presetId === preset.defaultProgramPresetId
    );
    const alreadyInWallet = workspace.cards.some(
      (c) => c.name.toLowerCase() === preset.name.toLowerCase()
    );
    const maxRate = Math.max(
      ...preset.categories.map((c) => c.rate + (c.deferredRate || 0)),
      0
    );
    const productType = getCardProductType(preset);

    return (
      <article
        key={preset.presetId}
        className="group bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[6px] p-5 flex flex-col justify-between gap-4 transition shadow-[0_4px_18px_rgba(23,22,20,0.03)]"
      >
        <div className="space-y-4">
          <PageLink
            href={`${countryPrefix}/card/${encodeURIComponent(preset.presetId)}`}
            onNavigateHref={onNavigateHref}
            className="block transition-transform duration-300 group-hover:-translate-y-0.5"
          >
            <CreditCardGraphic
              presetId={preset.presetId}
              name={preset.name}
              issuer={preset.issuer}
              programShort={prog?.shortName}
              currency={preset.currency}
              topRateLabel={`Up to ${maxRate.toFixed(maxRate < 1 ? 2 : 1)}×`}
              visualStyle={preset.visualStyle}
              network={preset.network}
              cardTier={preset.cardTier}
            />
          </PageLink>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em] text-[#8B867C]">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <span
                  className={`px-1.5 py-0.5 rounded-[3px] font-semibold tracking-[0.1em] ${
                    productType === "debit"
                      ? "bg-[#EAF3FA] text-[#1D5488] border border-[#C6DDF2]"
                      : productType === "loyalty"
                        ? "bg-[#FFF3E6] text-[#B85414] border border-[#F2D3B3]"
                        : "bg-[#F4F0E8] text-[#5C5850] border border-[#E5DFD3]"
                  }`}
                >
                  {CARD_PRODUCT_LABELS[productType]}
                </span>
                <span className="truncate">
                  {preset.region} · {preset.currency}
                </span>
              </span>
              <span className="shrink-0 font-mono font-semibold text-[#1B6B5A] bg-[#F2F8F5] border border-[#D4E7DF] px-1.5 py-0.5 rounded-[3px] normal-case tracking-normal">
                Up to {maxRate.toFixed(maxRate < 1 ? 2 : 1)}×
              </span>
            </div>
            <PageLink
              href={`${countryPrefix}/card/${encodeURIComponent(preset.presetId)}`}
              onNavigateHref={onNavigateHref}
              className="font-editorial text-xl text-[#171614] hover:text-[#C85A32] block leading-snug transition"
            >
              {preset.name}
            </PageLink>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              {preset.tagline}
            </p>
          </div>
        </div>

        <div className="pt-3.5 border-t border-[#F1ECE3] flex items-center justify-between gap-2">
          <PageLink
            href={`${countryPrefix}/card/${encodeURIComponent(preset.presetId)}`}
            onNavigateHref={onNavigateHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#171614] hover:text-[#C85A32] transition"
          >
            View Card Details
            <ArrowRight className="w-3.5 h-3.5" />
          </PageLink>

          <button
            type="button"
            disabled={busyPresetId === preset.presetId}
            onClick={() => void handleQuickAddPresetCard(preset)}
            className={
              alreadyInWallet
                ? "inline-flex items-center gap-1 text-xs font-medium text-[#1B6B5A] bg-[#E8F4F0] border border-[#BDE0D4] px-3 py-1.5 rounded-[3px] cursor-pointer"
                : "mp-btn-primary text-xs py-1.5 px-3"
            }
          >
            {busyPresetId === preset.presetId ? (
              "Adding..."
            ) : alreadyInWallet ? (
              <>
                <Check className="w-3.5 h-3.5" />
                In Wallet
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Add Card
              </>
            )}
          </button>
        </div>
      </article>
    );
  }

  const displayedBrands = useMemo(() => {
    return catalogPrograms.filter(
      (p) => brandTypeFilter === "all" || p.programType === brandTypeFilter
    );
  }, [catalogPrograms, brandTypeFilter]);

  return (
    <div className="space-y-14">
      {/* Masthead */}
      <section className="pt-2 pb-8 border-b border-[#E5DFD3] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="mp-kicker text-[#C85A32]">
            Global Card &amp; Brand Directory · {catalogCards.length} Cards · {catalogPrograms.length} Brands
          </p>
          <h1 className="font-editorial text-[40px] sm:text-[48px] leading-[1.06] font-normal text-[#171614] mt-1">
            Every miles &amp; rewards card in one place
          </h1>
          <p className="text-sm text-[#5C5850] max-w-2xl mt-2 leading-relaxed">
            Browse cards from Singapore (including yuu &amp; KrisFlyer), Australia (Everyday
            Rewards, Flybuys &amp; Qantas), the US, UK, Japan, Hong Kong, Canada, Malaysia,
            Europe, UAE &amp; India. Click any card or brand to open its full page.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setShowAddProgram(true)}
            className="mp-btn-secondary text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Custom Brand
          </button>
          <button
            type="button"
            onClick={() => setShowCustomCard(true)}
            className="mp-btn-accent text-xs"
          >
            <Sliders className="w-3.5 h-3.5" />
            Build Custom Card
          </button>
        </div>
      </section>

      {/* SECTION 01: Your Active Wallet (Visual Card Showcase) */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="mp-kicker text-[#1B6B5A]">Section 01 · Your Active Wallet</p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[#171614] mt-0.5">
              Cards you are currently tracking ({workspace.cards.length})
            </h2>
          </div>
          <div className="flex items-center gap-3">
            {onOpenCardCustomizer && (
              <button
                type="button"
                onClick={onOpenCardCustomizer}
                className="mp-btn-secondary text-xs py-1.5 px-3 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5 text-[#C85A32]" />
                Customize Wallet Cards
              </button>
            )}
            <span className="font-mono text-xs text-[#5C5850]">
              Total Value: {formatMoney(summary.totalEstimatedValue, homeCurrency, 0)}
            </span>
          </div>
        </div>

        {workspace.cards.length === 0 ? (
          <div className="p-8 bg-[#FFFFFF] border-2 border-dashed border-[#D9D2C4] rounded-[8px] text-center space-y-3">
            <p className="font-editorial text-2xl text-[#171614]">
              Your wallet starts clean at 0 miles
            </p>
            <p className="text-xs text-[#5C5850] max-w-md mx-auto">
              Pick the exact credit, debit, or loyalty cards you carry below—or launch the
              quick card picker to add multiple cards at once.
            </p>
            {onOpenCardCustomizer && (
              <button
                type="button"
                onClick={onOpenCardCustomizer}
                className="mp-btn-accent text-xs py-2.5 px-5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Pick My Cards Now
              </button>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {workspace.cards.map((card) => {
            const cm = summary.cardMetricsMap[card.id];
            const prog = workspace.programs.find((p) => p.id === card.programId);
            const presetMatch = catalogCards.find(
              (p) => p.name.toLowerCase() === card.name.toLowerCase()
            );
            const maxRate = Math.max(
              ...card.categories.map((c) => c.rate + (c.deferredRate || 0)),
              0
            );
            const pType = getCardProductType(presetMatch ?? card);

            return (
              <div
                key={card.id}
                className="group bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[6px] p-4 flex flex-col justify-between gap-3.5 transition shadow-[0_4px_16px_rgba(23,22,20,0.03)]"
              >
                <PageLink
                  href={`${countryPrefix}/card/${encodeURIComponent(card.id)}`}
                  onNavigateHref={onNavigateHref}
                  className="block transition-transform duration-300 group-hover:-translate-y-0.5"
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
                </PageLink>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <PageLink
                      href={`${countryPrefix}/card/${encodeURIComponent(card.id)}`}
                      onNavigateHref={onNavigateHref}
                      className="font-medium text-[#171614] hover:text-[#C85A32] truncate pr-1"
                    >
                      {card.name}
                    </PageLink>
                    <span
                      className={`shrink-0 text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-[3px] ${
                        pType === "debit"
                          ? "bg-[#EAF3FA] text-[#1D5488]"
                          : pType === "loyalty"
                            ? "bg-[#FFF3E6] text-[#B85414]"
                            : "bg-[#F4F0E8] text-[#5C5850]"
                      }`}
                    >
                      {CARD_PRODUCT_LABELS[pType]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#5C5850]">
                    <span>
                      {formatMoney(cm?.totalSpend ?? 0, card.currency, 0)} spent
                    </span>
                    <span className="text-[#1B6B5A] font-medium">
                      +{formatPoints(cm?.totalEffectivePoints ?? 0)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#F1ECE3] flex items-center justify-between text-[11px]">
                    <PageLink
                      href={`${countryPrefix}/card/${encodeURIComponent(card.id)}`}
                      onNavigateHref={onNavigateHref}
                      className="text-[#5C5850] hover:text-[#171614] inline-flex items-center gap-1"
                    >
                      Inspect
                      <ArrowRight className="w-3 h-3" />
                    </PageLink>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Remove "${card.name}" from your active wallet?`)) {
                          void onDeleteCard(card.id);
                        }
                      }}
                      className="inline-flex items-center gap-1 text-[#8B867C] hover:text-[#9E2A2B] transition cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* SECTION 02: ALL GLOBAL CARDS VISUAL GALLERY (Displayed Directly on Page!) */}
      <section className="space-y-6 pt-4 border-t border-[#E5DFD3]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="mp-kicker text-[#C85A32]">
              Section 02 · Complete Global Directory ({displayedGlobalCards.length} shown)
            </p>
            <h2 className="font-editorial text-3xl text-[#171614] mt-0.5">
              All miles, airline, hotel &amp; everyday rewards cards
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#8B867C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={cardSearch}
                onChange={(e) => setCardSearch(e.target.value)}
                placeholder="Search yuu, Qantas, Everyday, Chase, Amex…"
                style={{ paddingLeft: "2.15rem" }}
                className="mp-input py-2 text-xs w-64 sm:w-72"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowRequestForm((v) => !v)}
              className="mp-btn-secondary text-xs py-2"
            >
              {showRequestForm ? "Close Request" : "Request Missing Card"}
            </button>
          </div>
        </div>

        {/* Card Product Type Switcher: Separate Credit, Debit & Loyalty Cards */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "All Card Types", count: cardTypeCounts.all },
              { id: "credit", label: "Credit Cards", count: cardTypeCounts.credit },
              { id: "debit", label: "Debit Cards", count: cardTypeCounts.debit },
              { id: "loyalty", label: "Loyalty & Membership Cards", count: cardTypeCounts.loyalty },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCardTypeFilter(tab.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-[5px] border transition cursor-pointer inline-flex items-center gap-1.5 ${
                cardTypeFilter === tab.id
                  ? tab.id === "debit"
                    ? "bg-[#1D5488] text-white border-[#1D5488]"
                    : "bg-[#C85A32] text-white border-[#C85A32]"
                  : "bg-[#FFFFFF] text-[#171614] border-[#DDD6C8] hover:border-[#171614]"
              }`}
            >
              {tab.id === "debit" ? (
                <Wallet className="w-3.5 h-3.5" />
              ) : (
                <CreditCard className="w-3.5 h-3.5" />
              )}
              <span>{tab.label}</span>
              <span className="font-mono text-[10px] opacity-80">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Region Filter Strip */}
        <div className="flex flex-wrap gap-2">
          {availableRegions.map((reg) => (
            <button
              key={reg.label}
              type="button"
              onClick={() => setRegionFilter(reg.label)}
              className={`px-3 py-1.5 text-xs rounded-[4px] border transition cursor-pointer ${
                regionFilter === reg.label
                  ? "bg-[#171614] text-[#FAF7F2] border-[#171614]"
                  : "bg-[#FFFFFF] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
              }`}
            >
              {reg.label}{" "}
              <span className="opacity-65 font-mono text-[10px]">({reg.count})</span>
            </button>
          ))}
        </div>

        {/* Official Bank & Card Brand Logo Showcase Strip */}
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#5C5850]">
              Official Card &amp; Bank Brands — Tap a brand logo to filter
            </p>
            {bankFilter !== "all" && (
              <button
                type="button"
                onClick={() => setBankFilter("all")}
                className="text-xs font-medium text-[#C85A32] hover:underline cursor-pointer"
              >
                Show All Brands ×
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBankFilter("all")}
              className={`h-10 px-3.5 rounded-[5px] border text-xs font-medium transition cursor-pointer ${
                bankFilter === "all"
                  ? "bg-[#171614] text-[#FAF7F2] border-[#171614]"
                  : "bg-[#FAF7F2] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
              }`}
            >
              All Brands
            </button>
            {FEATURED_BANK_LOGOS.map((brand) => {
              const active = bankFilter === brand.filterKey;
              return (
                <button
                  key={brand.slug}
                  type="button"
                  onClick={() =>
                    setBankFilter(active ? "all" : brand.filterKey)
                  }
                  title={`Filter by ${brand.label}`}
                  className={`h-10 px-3 rounded-[5px] border bg-[#FFFFFF] inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                    active
                      ? "border-[#C85A32] ring-2 ring-[#C85A32]/25 shadow-xs"
                      : "border-[#E5DFD3] hover:border-[#171614]"
                  }`}
                >
                  <img
                    src={brand.src}
                    alt={brand.label}
                    loading="lazy"
                    className="h-5 w-auto max-w-[74px] object-contain"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Community Card Request Box */}
        {showRequestForm && (
          <form
            onSubmit={handleSubmitCardRequest}
            className="p-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] space-y-3"
          >
            <p className="text-xs font-semibold text-[#171614]">
              Don't see your card or noticed a bank changed its points rate? Send it to our
              global live catalog:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Card name (e.g. ANZ Rewards Travel Adventures)"
                value={reqCardName}
                onChange={(e) => setReqCardName(e.target.value)}
                className="mp-input py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Bank / Brand"
                value={reqIssuer}
                onChange={(e) => setReqIssuer(e.target.value)}
                className="mp-input py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Earn rates, caps, or notes…"
                value={reqDetails}
                onChange={(e) => setReqDetails(e.target.value)}
                className="mp-input py-2 text-xs"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#1B6B5A]">{reqStatus ?? ""}</span>
              <button type="submit" className="mp-btn-accent text-xs py-2">
                Submit to Global Catalog
              </button>
            </div>
          </form>
        )}

        {/* SEPARATE DEDICATED SECTIONS: Credit Cards, Debit Cards & Loyalty Cards */}
        {displayedGlobalCards.length === 0 ? (
          <div className="p-10 text-center bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] space-y-2">
            <p className="font-editorial text-xl text-[#171614]">
              No cards match this filter combination
            </p>
            <p className="text-xs text-[#5C5850]">
              Try resetting your brand, region, or card type filter — or build a custom card rule above.
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {/* 2A. CREDIT CARDS SECTION */}
            {creditCardsList.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#E5DFD3]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C85A32]" />
                    <h3 className="font-editorial text-2xl text-[#171614]">
                      Credit Cards
                    </h3>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] text-[#5C5850]">
                      {creditCardsList.length}
                    </span>
                  </div>
                  <p className="text-xs text-[#8B867C]">
                    Airline miles, flexible bank points, hotel co-brands &amp; cashback credit cards
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {creditCardsList.map((preset) => renderPresetCardTile(preset))}
                </div>
              </div>
            )}

            {/* 2B. DEBIT CARDS SECTION */}
            {debitCardsList.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#D2E2F0]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1D5488]" />
                    <h3 className="font-editorial text-2xl text-[#171614]">
                      Debit Cards
                    </h3>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-[4px] bg-[#EAF3FA] border border-[#C6DDF2] text-[#1D5488]">
                      {debitCardsList.length}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5850]">
                    PAssion POSB yuu, DBS UnionPay, SAFRA DBS Debit, KrisFlyer UOB Debit, multi-currency &amp; global rewards debit cards
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {debitCardsList.map((preset) => renderPresetCardTile(preset))}
                </div>
              </div>
            )}

            {/* 2C. LOYALTY & MEMBERSHIP CARDS SECTION */}
            {loyaltyCardsList.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[#F0D9C2]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D96818]" />
                    <h3 className="font-editorial text-2xl text-[#171614]">
                      Loyalty &amp; Membership Cards
                    </h3>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-[4px] bg-[#FFF3E6] border border-[#F2D3B3] text-[#B85414]">
                      {loyaltyCardsList.length}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5850]">
                    Everyday supermarket, coalition &amp; retail scan cards that convert into airline points
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {loyaltyCardsList.map((preset) => renderPresetCardTile(preset))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* SECTION 03: LINKED LOYALTY ACCOUNTS & GLOBAL REWARDS BRANDS */}
      <section className="space-y-6 pt-6 border-t border-[#E5DFD3]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="mp-kicker text-[#1B6B5A]">
              Section 03 · Loyalty Account Linking &amp; Point Status Sync ({displayedBrands.length})
            </p>
            <h2 className="font-editorial text-3xl text-[#171614] mt-0.5">
              Link &amp; sync your point status with every rewards brand
            </h2>
            <p className="text-xs text-[#5C5850] mt-1 max-w-2xl">
              Connect your live points or cashback balance, elite status tier, and expiry dates for yuu
              Rewards, ShopBack, KrisFlyer, UOB Rewards, POSB Daily$, FairPrice Linkpoints, Grab,
              Rakuten, Cashrewards, TopCashback, Qantas, Everyday Rewards, and more — with zero passwords required.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "all", label: "All Brands" },
              { id: "airline", label: "Airlines" },
              { id: "bank", label: "Banks" },
              { id: "travel", label: "Cashback & Everyday (ShopBack, yuu, Linkpoints, Rakuten)" },
              { id: "hotel", label: "Hotels" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setBrandTypeFilter(f.id)}
                className={`px-3 py-1.5 text-xs rounded-[4px] border transition cursor-pointer ${
                  brandTypeFilter === f.id
                    ? "bg-[#1B6B5A] text-white border-[#1B6B5A]"
                    : "bg-[#FFFFFF] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Linked Sync Summary Banner */}
        <div className="bg-[#F4F8F5] border border-[#D4E7DF] rounded-[6px] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#1E473B]">
            <Link2 className="w-4 h-4 text-[#1B6B5A] shrink-0" />
            <span>
              <strong>{programLinks.length}</strong> loyalty{" "}
              {programLinks.length === 1 ? "account" : "accounts"} linked &amp; synced
              {programLinks.length > 0
                ? " — balances reconcile automatically with your card spend ledger."
                : " — tap Link & Sync on yuu, KrisFlyer, Qantas, or any brand below to sync your live points status."}
            </span>
          </div>
          <span className="text-[11px] font-mono text-[#1B6B5A]">
            Quick Sync · AI Statement Paste · Expiry Alerts
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedBrands.map((brand) => {
            const owned = workspace.programs.find(
              (p) =>
                p.shortName.toLowerCase() === brand.shortName.toLowerCase() ||
                p.name.toLowerCase() === brand.name.toLowerCase()
            );
            const pm = owned ? summary.programMetricsMap[owned.id] : undefined;
            const targetSlug = owned ? owned.id : brand.presetId;
            const link = findLinkForBrand(brand, owned);
            const expiry = link ? getExpiryWarning(link.pointsExpiryDate) : null;
            const trackedEarned = pm ? Math.max(0, pm.totalCurrentBalance - pm.startingBalance) : 0;

            return (
              <div
                key={brand.presetId}
                className="group bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[6px] p-5 flex flex-col justify-between gap-4 transition"
              >
                <PageLink
                  href={`${countryPrefix}/brand/${encodeURIComponent(targetSlug)}`}
                  onNavigateHref={onNavigateHref}
                  className="flex items-start gap-4"
                >
                  <BrandEmblemBadge
                    name={brand.name}
                    shortName={brand.shortName}
                    programType={brand.programType}
                    brandPrimary={brand.brandPrimary}
                    brandSecondary={brand.brandSecondary}
                    brandCode={brand.brandCode}
                    size="md"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] uppercase tracking-[0.12em] text-[#8B867C]">
                        {PROGRAM_TYPE_LABELS[brand.programType]}
                      </span>
                      <span className="font-mono text-[11px] text-[#5C5850]">
                        ~{brand.valuationCpp.toFixed(2)}¢/{brand.unitName.slice(0, -1)}
                      </span>
                    </div>
                    <h3 className="font-editorial text-lg text-[#171614] group-hover:text-[#C85A32] leading-snug truncate transition">
                      {brand.name}
                    </h3>
                    {link ? (
                      <div className="space-y-0.5 pt-0.5">
                        <p className="font-mono text-xs text-[#1B6B5A] font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          {formatPoints(pm ? pm.totalCurrentBalance : link.syncedBalance)}{" "}
                          {brand.unitName} · {link.tierStatus}
                        </p>
                        <p className="text-[10px] text-[#8B867C]">
                          Synced {formatRelativeSyncTime(link.lastSyncedAt)}
                          {expiry ? ` · ${expiry.label}` : ""}
                        </p>
                      </div>
                    ) : owned && pm ? (
                      <p className="font-mono text-xs text-[#1B6B5A] font-semibold">
                        {formatPoints(pm.totalCurrentBalance)} {owned.unitName} in wallet
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#66625B] line-clamp-1">
                        {brand.transferPartners.slice(0, 3).join(" · ")}
                      </p>
                    )}
                  </div>
                </PageLink>

                <div className="pt-3 border-t border-[#F1ECE3] flex items-center justify-between gap-2">
                  <PageLink
                    href={`${countryPrefix}/brand/${encodeURIComponent(targetSlug)}`}
                    onNavigateHref={onNavigateHref}
                    className="text-xs font-medium text-[#5C5850] hover:text-[#171614] transition"
                  >
                    Details &amp; Cards →
                  </PageLink>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenProgramSync({
                        programId: owned ? owned.id : brand.presetId,
                        presetId: brand.presetId,
                        name: owned ? owned.name : brand.name,
                        shortName: owned ? owned.shortName : brand.shortName,
                        programType: brand.programType,
                        unitName: brand.unitName,
                        currentTrackedEarned: trackedEarned,
                        currentTotalBalance: pm
                          ? pm.totalCurrentBalance
                          : link?.syncedBalance ?? 0,
                        brandPrimary: brand.brandPrimary,
                        brandSecondary: brand.brandSecondary,
                        brandCode: brand.brandCode,
                      })
                    }
                    className={
                      link
                        ? "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-[4px] bg-[#E8F4F0] text-[#1B6B5A] border border-[#BDE0D4] hover:border-[#1B6B5A] transition cursor-pointer"
                        : "inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-[4px] bg-[#FAF7F2] text-[#171614] border border-[#DDD6C8] hover:border-[#C85A32] hover:text-[#C85A32] transition cursor-pointer"
                    }
                  >
                    {link ? (
                      <>
                        <RefreshCw className="w-3 h-3" />
                        Sync Now
                      </>
                    ) : (
                      <>
                        <Link2 className="w-3 h-3" />
                        Link &amp; Sync
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Modal: Custom Loyalty Brand */}
      {showAddProgram && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddProgram(false);
          }}
        >
          <div className="w-full max-w-xl bg-[#FFFFFF] border border-[#D9D4C9] rounded-[6px] shadow-2xl overflow-hidden">
            <div className="px-7 py-5 border-b border-[#E5DFD3] flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#171614]">
                Create Custom Rewards Brand
              </h2>
              <button
                type="button"
                onClick={() => setShowAddProgram(false)}
                className="text-[#66625B] hover:text-[#171614] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomProgram} className="p-7 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Brand / Program Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Velocity Frequent Flyer"
                    value={progName}
                    onChange={(e) => setProgName(e.target.value)}
                    className="mp-input"
                  />
                </div>
                <div>
                  <label className="mp-label">Short Label</label>
                  <input
                    type="text"
                    placeholder="e.g. Velocity"
                    value={progShort}
                    onChange={(e) => setProgShort(e.target.value)}
                    className="mp-input"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="mp-label">Type</label>
                  <select
                    value={progType}
                    onChange={(e) => setProgType(e.target.value as ProgramType)}
                    className="mp-input"
                  >
                    <option value="airline">Airline</option>
                    <option value="bank">Bank</option>
                    <option value="hotel">Hotel</option>
                    <option value="travel">Everyday / Travel</option>
                  </select>
                </div>
                <div>
                  <label className="mp-label">Unit</label>
                  <select
                    value={progUnit}
                    onChange={(e) => setProgUnit(e.target.value as UnitName)}
                    className="mp-input"
                  >
                    <option value="miles">Miles</option>
                    <option value="points">Points</option>
                  </select>
                </div>
                <div>
                  <label className="mp-label">Starting Bal.</label>
                  <input
                    type="number"
                    min="0"
                    value={progBalance}
                    onChange={(e) => setProgBalance(e.target.value)}
                    className="mp-input font-mono"
                  />
                </div>
                <div>
                  <label className="mp-label">Value (¢/pt)</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    value={progCpp}
                    onChange={(e) => setProgCpp(e.target.value)}
                    className="mp-input font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mp-label">Transfer Partners</label>
                <input
                  type="text"
                  placeholder="Comma-separated partners…"
                  value={progPartners}
                  onChange={(e) => setProgPartners(e.target.value)}
                  className="mp-input"
                />
              </div>
              <div>
                <label className="mp-label">Notes</label>
                <input
                  type="text"
                  value={progNotes}
                  onChange={(e) => setProgNotes(e.target.value)}
                  className="mp-input"
                />
              </div>
              <button type="submit" className="mp-btn-accent w-full">
                Save Brand
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Custom Card Builder */}
      {showCustomCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 backdrop-blur-[2px] p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCustomCard(false);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FFFFFF] border border-[#D9D4C9] rounded-[6px] shadow-2xl">
            <div className="px-7 py-5 border-b border-[#E5DFD3] flex items-center justify-between">
              <h2 className="font-editorial text-2xl text-[#171614]">
                Build Any Custom Card Rule
              </h2>
              <button
                type="button"
                onClick={() => setShowCustomCard(false)}
                className="text-[#66625B] hover:text-[#171614] p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomCard} className="p-7 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mp-label">Card Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. PAssion POSB Debit"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="mp-input"
                  />
                </div>
                <div>
                  <label className="mp-label">Bank / Brand</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. POSB, DBS, ANZ"
                    value={cIssuer}
                    onChange={(e) => setCIssuer(e.target.value)}
                    className="mp-input"
                  />
                </div>
                <div>
                  <label className="mp-label">Card Type</label>
                  <select
                    value={cCardCategory}
                    onChange={(e) => setCCardCategory(e.target.value as CardProductType)}
                    className="mp-input"
                  >
                    <option value="credit">Credit Card</option>
                    <option value="debit">Debit Card</option>
                    <option value="loyalty">Loyalty / Membership Card</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="mp-label">Linked Program</label>
                  <select
                    value={cProgramId || workspace.programs[0]?.id || ""}
                    onChange={(e) => setCProgramId(e.target.value)}
                    className="mp-input"
                  >
                    {workspace.programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mp-label">Currency</label>
                  <select
                    value={cCurrency}
                    onChange={(e) => setCCurrency(e.target.value)}
                    className="mp-input"
                  >
                    {Object.keys(CURRENCY_SYMBOLS).map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mp-label">Block Size</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={cBlockSize}
                    onChange={(e) => setCBlockSize(e.target.value)}
                    className="mp-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Rounding Rule</label>
                  <select
                    value={cRounding}
                    onChange={(e) => setCRounding(e.target.value as RoundingMode)}
                    className="mp-input"
                  >
                    <option value="floor">Floor to block (e.g. UOB / DBS S$5)</option>
                    <option value="round">Round to nearest block</option>
                    <option value="exact">Exact amount</option>
                  </select>
                </div>
                <div>
                  <label className="mp-label">Default Stack / Portal Label</label>
                  <input
                    type="text"
                    value={cStackName}
                    onChange={(e) => setCStackName(e.target.value)}
                    className="mp-input"
                  />
                </div>
              </div>

              <div className="bg-[#FAF7F2] border border-[#E5DFD3] p-4 rounded-[4px] space-y-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[#171614] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cUnlockEnabled}
                    onChange={(e) => setCUnlockEnabled(e.target.checked)}
                    className="accent-[#C85A32]"
                  />
                  Track a spend milestone / welcome bonus
                </label>
                {cUnlockEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      placeholder="Milestone Name"
                      value={cUnlockLabel}
                      onChange={(e) => setCUnlockLabel(e.target.value)}
                      className="mp-input text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={cUnlockTarget}
                      onChange={(e) => setCUnlockTarget(e.target.value)}
                      className="mp-input font-mono text-xs"
                    />
                    <select
                      value={cUnlockType}
                      onChange={(e) =>
                        setCUnlockType(e.target.value as "deferred_rate" | "lump_sum")
                      }
                      className="mp-input text-xs"
                    >
                      <option value="lump_sum">Lump-sum points</option>
                      <option value="deferred_rate">Unlock bonus rate</option>
                    </select>
                    {cUnlockType === "lump_sum" && (
                      <input
                        type="number"
                        placeholder="Bonus points"
                        value={cUnlockLumpSum}
                        onChange={(e) => setCUnlockLumpSum(e.target.value)}
                        className="sm:col-span-3 mp-input font-mono text-xs"
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="mp-label mb-0">Earn Categories</label>
                  <button
                    type="button"
                    onClick={() =>
                      setCCategories((prev) => [
                        ...prev,
                        {
                          key: `cat_${Date.now()}`,
                          label: "Bonus Category",
                          groupTag: "general",
                          rate: 2.0,
                          deferredRate: 0,
                          countsTowardUnlock: true,
                        },
                      ])
                    }
                    className="text-xs text-[#C85A32] hover:underline cursor-pointer"
                  >
                    + Add category
                  </button>
                </div>

                {cCategories.map((cat, idx) => (
                  <div
                    key={cat.key}
                    className="grid grid-cols-12 gap-2 items-center bg-[#FAF7F2] border border-[#E5DFD3] p-2 rounded-[3px]"
                  >
                    <input
                      type="text"
                      value={cat.label}
                      onChange={(e) => {
                        const v = e.target.value;
                        setCCategories((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, label: v } : item))
                        );
                      }}
                      className="col-span-5 mp-input py-1 text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={cat.rate}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value) || 0;
                        setCCategories((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, rate: v } : item))
                        );
                      }}
                      className="col-span-2 mp-input py-1 font-mono text-xs"
                    />
                    <input
                      type="number"
                      step="0.1"
                      value={cat.deferredRate}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value) || 0;
                        setCCategories((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, deferredRate: v } : item
                          )
                        );
                      }}
                      className="col-span-2 mp-input py-1 font-mono text-xs"
                    />
                    <input
                      type="number"
                      placeholder="Cap"
                      value={cat.monthlyCapSpend ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setCCategories((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  monthlyCapSpend: raw ? parseFloat(raw) || 0 : undefined,
                                }
                              : item
                          )
                        );
                      }}
                      className="col-span-2 mp-input py-1 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={cCategories.length <= 1}
                      onClick={() =>
                        setCCategories((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-[#9A958C] hover:text-[#8E3B3B] flex justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCustomCard(false)}
                  className="mp-btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="mp-btn-accent text-xs">
                  Save Custom Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
