import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Search,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import type { CardProductType } from "../../shared/types.ts";
import {
  getCardProductType,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { COUNTRIES, COUNTRY_LIST, type CountryCode } from "../../shared/countries.ts";
import { CreditCardGraphic } from "./CardVisual.tsx";

interface FirstTimeOnboardingModalProps {
  open: boolean;
  displayName: string;
  initialCountry: CountryCode;
  initialCurrency: string;
  existingWalletCardNames: string[];
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  isFirstTime: boolean;
  onComplete: (result: {
    countryCode: CountryCode;
    homeCurrency: string;
    selectedPresets: CardPreset[];
    programStartingBalances: Record<string, number>;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
}

export function FirstTimeOnboardingModal({
  open,
  displayName,
  initialCountry,
  initialCurrency,
  existingWalletCardNames,
  catalogCards,
  catalogPrograms,
  isFirstTime,
  onComplete,
  onSkip,
}: FirstTimeOnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [country, setCountry] = useState<CountryCode>(initialCountry);
  const [currency, setCurrency] = useState<string>(initialCurrency);
  const [typeFilter, setTypeFilter] = useState<"all" | CardProductType>("all");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (isFirstTime) return [];
    const lowerSet = new Set(existingWalletCardNames.map((n) => n.toLowerCase()));
    return catalogCards
      .filter((c) => lowerSet.has(c.name.toLowerCase()))
      .map((c) => c.presetId);
  });
  const [startingBalances, setStartingBalances] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...catalogCards]
      .filter((c) => {
        if (typeFilter !== "all" && getCardProductType(c) !== typeFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.issuer.toLowerCase().includes(q) ||
          c.region.toLowerCase().includes(q) ||
          c.tagline.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aLocal = a.countryCode === country ? 0 : 1;
        const bLocal = b.countryCode === country ? 0 : 1;
        return aLocal - bLocal;
      });
  }, [catalogCards, typeFilter, search, country]);

  const selectedPresets = useMemo(
    () =>
      selectedIds
        .map((id) => catalogCards.find((c) => c.presetId === id))
        .filter((c): c is CardPreset => Boolean(c)),
    [selectedIds, catalogCards]
  );

  const selectedPrograms = useMemo(() => {
    const seen = new Set<string>();
    const out: ProgramPreset[] = [];
    for (const card of selectedPresets) {
      const prog = catalogPrograms.find(
        (p) => p.presetId === card.defaultProgramPresetId
      );
      if (prog && !seen.has(prog.presetId)) {
        seen.add(prog.presetId);
        out.push(prog);
      }
    }
    return out;
  }, [selectedPresets, catalogPrograms]);

  if (!open) return null;

  function toggleCard(presetId: string) {
    setSelectedIds((prev) =>
      prev.includes(presetId)
        ? prev.filter((id) => id !== presetId)
        : [...prev, presetId]
    );
  }

  async function handleFinish() {
    setSaving(true);
    try {
      const numericBalances: Record<string, number> = {};
      for (const prog of selectedPrograms) {
        const raw = parseFloat((startingBalances[prog.presetId] || "0").replace(/,/g, ""));
        numericBalances[prog.presetId] = Number.isFinite(raw) && raw > 0 ? raw : 0;
      }
      await onComplete({
        countryCode: country,
        homeCurrency: currency,
        selectedPresets,
        programStartingBalances: numericBalances,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/55 backdrop-blur-[3px] p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-[#FFFFFF] border border-[#D9D4C9] rounded-[10px] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-[#E5DFD3] bg-[#FAF7F2] flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C85A32] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {isFirstTime
                ? `Welcome, ${displayName} · Personal Setup (Starts at 0 Miles)`
                : "Customize Your Active Cards"}
            </p>
            <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
              {step === 1
                ? "Set up your personal Milepost account"
                : step === 2
                  ? "Which cards would you like to add to your wallet?"
                  : "Confirm your starting balances (Default: 0)"}
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[11px] font-mono text-[#5C5850] px-2.5 py-1 bg-[#FFFFFF] border border-[#E5DFD3] rounded-full">
              Step {step} / 3
            </span>
            {!isFirstTime && (
              <button
                type="button"
                onClick={() => void onSkip()}
                className="text-[#66625B] hover:text-[#171614] p-1 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 1 && (
            <div className="max-w-xl mx-auto space-y-6 py-4">
              <div className="p-4 bg-[#F4F8F5] border border-[#D4E7DF] rounded-[6px] text-xs text-[#1E473B] leading-relaxed">
                <strong>Your account is completely private and starts cleanly at 0 miles &amp; 0 points.</strong>{" "}
                Choose your home country below, and on the next screen pick the exact credit,
                debit, or loyalty cards you carry. You can add or remove cards anytime.
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mp-label">Your Primary Country / Market</label>
                  <select
                    value={country}
                    onChange={(e) => {
                      const nextC = e.target.value as CountryCode;
                      setCountry(nextC);
                      setCurrency(COUNTRIES[nextC].currency);
                    }}
                    className="mp-input"
                  >
                    {COUNTRY_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mp-label">Preferred Home Currency</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mp-input font-mono"
                  >
                    {["SGD", "AUD", "USD", "GBP", "HKD", "JPY", "CAD", "MYR", "EUR", "AED", "INR"].map(
                      (code) => (
                        <option key={code} value={code}>
                          {code}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {/* Filter & Search Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "all", label: "All Cards" },
                      { id: "credit", label: "Credit Cards" },
                      { id: "debit", label: "Debit Cards" },
                      { id: "loyalty", label: "Loyalty Cards" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTypeFilter(t.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-[4px] border transition cursor-pointer inline-flex items-center gap-1.5 ${
                        typeFilter === t.id
                          ? t.id === "debit"
                            ? "bg-[#1D5488] text-white border-[#1D5488]"
                            : "bg-[#171614] text-white border-[#171614]"
                          : "bg-[#FAF7F2] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
                      }`}
                    >
                      {t.id === "debit" ? (
                        <Wallet className="w-3 h-3" />
                      ) : (
                        <CreditCard className="w-3 h-3" />
                      )}
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8B867C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search PAssion, KrisFlyer, yuu, DBS, Qantas…"
                    style={{ paddingLeft: "2.1rem" }}
                    className="mp-input py-1.5 text-xs w-full sm:w-64"
                  />
                </div>
              </div>

              {/* Selected Cards Quick-Remove Chips */}
              {selectedPresets.length > 0 && (
                <div className="p-3 bg-[#F4F8F5] border border-[#D4E7DF] rounded-[6px] flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[#1B6B5A]">
                    Selected ({selectedPresets.length}):
                  </span>
                  {selectedPresets.map((c) => (
                    <button
                      key={c.presetId}
                      type="button"
                      onClick={() => toggleCard(c.presetId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#FFFFFF] border border-[#BFDCD2] hover:border-[#9E2A2B] rounded-full text-[11px] text-[#171614] cursor-pointer"
                    >
                      <span>{c.name}</span>
                      <X className="w-3 h-3 text-[#8B867C]" />
                    </button>
                  ))}
                </div>
              )}

              {/* Visual Real-Card Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCards.map((card) => {
                  const selected = selectedIds.includes(card.presetId);
                  const pType = getCardProductType(card);
                  return (
                    <button
                      key={card.presetId}
                      type="button"
                      onClick={() => toggleCard(card.presetId)}
                      className={`text-left p-3.5 rounded-[8px] border-2 transition cursor-pointer flex flex-col gap-2.5 relative ${
                        selected
                          ? "border-[#1B6B5A] bg-[#F4F8F5] shadow-sm"
                          : "border-[#E5DFD3] bg-[#FFFFFF] hover:border-[#C85A32]"
                      }`}
                    >
                      <div className="relative">
                        <CreditCardGraphic
                          presetId={card.presetId}
                          name={card.name}
                          issuer={card.issuer}
                          currency={card.currency}
                          visualStyle={card.visualStyle}
                          network={card.network}
                          compact
                        />
                        {selected && (
                          <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#1B6B5A] text-white flex items-center justify-center shadow-md">
                            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider">
                          <span
                            className={`font-semibold ${
                              pType === "debit"
                                ? "text-[#1D5488]"
                                : pType === "loyalty"
                                  ? "text-[#B85414]"
                                  : "text-[#8B867C]"
                            }`}
                          >
                            {pType} · {card.region}
                          </span>
                          <span className="font-mono text-[#5C5850]">
                            {selected ? "Added" : "+ Tap to add"}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#171614] leading-snug">
                          {card.name}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="max-w-2xl mx-auto space-y-5 py-2">
              <div className="p-4 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] text-xs text-[#3A3833] leading-relaxed">
                All selected rewards programs default cleanly to <strong>0 miles / 0 points</strong>.
                Leave them at <strong>0</strong> to start fresh, or optionally enter your current
                balance (you can also link &amp; sync yuu, KrisFlyer, or bank accounts later).
              </div>

              {selectedPrograms.length === 0 ? (
                <div className="p-8 text-center bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] space-y-2">
                  <p className="font-editorial text-xl text-[#171614]">
                    Starting with an empty wallet (0 miles)
                  </p>
                  <p className="text-xs text-[#5C5850]">
                    You can add any of the 74 credit, debit, or loyalty cards—or build custom
                    cards—from Cards &amp; Points anytime.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedPrograms.map((prog) => (
                    <div
                      key={prog.presetId}
                      className="p-4 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-medium text-sm text-[#171614]">{prog.name}</p>
                        <p className="text-[11px] text-[#8B867C]">
                          Starting balance in {prog.unitName} (defaults to 0)
                        </p>
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="0"
                        value={startingBalances[prog.presetId] ?? "0"}
                        onChange={(e) =>
                          setStartingBalances((prev) => ({
                            ...prev,
                            [prog.presetId]: e.target.value,
                          }))
                        }
                        className="mp-input font-mono text-sm w-full sm:w-40 text-right"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-4 border-t border-[#E5DFD3] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="mp-btn-secondary text-xs py-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSkip()}
                className="text-xs text-[#5C5850] hover:text-[#171614] hover:underline cursor-pointer"
              >
                Skip for now (start at 0 miles)
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="mp-btn-accent text-xs py-2.5 px-5 cursor-pointer"
              >
                {step === 1
                  ? "Next: Pick Your Cards"
                  : `Continue (${selectedIds.length} selected)`}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="mp-btn-accent text-xs py-2.5 px-6 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {saving
                  ? "Creating your personal wallet..."
                  : `Save My Wallet (${selectedPresets.length} cards)`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
