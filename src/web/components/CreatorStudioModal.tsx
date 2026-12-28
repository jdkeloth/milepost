import { useEffect, useState } from "react";
import { Check, Crown, Globe2, Plus, Sparkles, X } from "lucide-react";
import {
  COUNTRY_LIST,
  type CountryCode,
  type HolidayThemeId,
} from "../../shared/countries.ts";
import type { CardCategory, RoundingMode } from "../../shared/types.ts";
import type { CardPreset, ProgramPreset } from "../../shared/presets.ts";
import {
  fetchCardRequests,
  publishCatalogCard,
  updateAppSettings,
  updateCardRequestStatus,
  type CardRequestItem,
  type GlobalAppSettings,
} from "../lib/api.ts";
import { HOLIDAY_THEMES, HolidayMotifSvg } from "./HolidayThemes.tsx";

interface CreatorStudioModalProps {
  open: boolean;
  settings: GlobalAppSettings;
  catalogPrograms: ProgramPreset[];
  onClose: () => void;
  onSettingsUpdated: (next: GlobalAppSettings) => void;
  onCatalogUpdated: () => Promise<void>;
}

const THEME_OPTIONS: { id: string; label: string }[] = [
  { id: "auto", label: "Auto-Match Each User's Country & Calendar" },
  ...Object.values(HOLIDAY_THEMES)
    .filter((t) => t.id !== "none")
    .map((t) => ({ id: t.id, label: `Pin Globally: ${t.label}` })),
];

export function CreatorStudioModal({
  open,
  settings,
  catalogPrograms,
  onClose,
  onSettingsUpdated,
  onCatalogUpdated,
}: CreatorStudioModalProps) {
  const [tab, setTab] = useState<"themes" | "catalog" | "requests">("themes");
  const [holidayEnabled, setHolidayEnabled] = useState(settings.holidayThemesEnabled);
  const [themeMode, setThemeMode] = useState(settings.activeThemeMode);
  const [disabledCountries, setDisabledCountries] = useState<string[]>(
    settings.disabledCountries
  );
  const [announcement, setAnnouncement] = useState(settings.announcementBanner);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Requests
  const [requests, setRequests] = useState<CardRequestItem[]>([]);

  // Publish New / Updated Global Card Form
  const [presetId, setPresetId] = useState("");
  const [cardName, setCardName] = useState("");
  const [issuer, setIssuer] = useState("");
  const [countryCode, setCountryCode] = useState<CountryCode>("sg");
  const [currency, setCurrency] = useState("SGD");
  const [programPresetId, setProgramPresetId] = useState(
    catalogPrograms[0]?.presetId ?? "krisflyer"
  );
  const [blockSize, setBlockSize] = useState("1");
  const [roundingMode, setRoundingMode] = useState<RoundingMode>("floor");
  const [tagline, setTagline] = useState("");
  const [topCatLabel, setTopCatLabel] = useState("Dining & Travel");
  const [topCatRate, setTopCatRate] = useState("4.0");
  const [topCatCap, setTopCatCap] = useState("1000");
  const [baseRate, setBaseRate] = useState("1.2");

  useEffect(() => {
    if (open) {
      setHolidayEnabled(settings.holidayThemesEnabled);
      setThemeMode(settings.activeThemeMode);
      setDisabledCountries(settings.disabledCountries);
      setAnnouncement(settings.announcementBanner);
      setMessage(null);
      setError(null);
      void fetchCardRequests().then(setRequests);
    }
  }, [open, settings]);

  if (!open) return null;

  async function handleSaveThemeSettings() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await updateAppSettings({
        holidayThemesEnabled: holidayEnabled,
        activeThemeMode: themeMode,
        disabledCountries,
        announcementBanner: announcement.trim(),
      });
      onSettingsUpdated(updated);
      setMessage(
        holidayEnabled
          ? "Holiday themes are now ENABLED across all Milepost users."
          : "Holiday themes are now DISABLED globally for all users."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save creator settings.");
    } finally {
      setSaving(false);
    }
  }

  function toggleCountryHoliday(code: string) {
    setDisabledCountries((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handlePublishGlobalCard(e: React.FormEvent) {
    e.preventDefault();
    if (!cardName.trim() || !issuer.trim()) return;
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const slug =
        presetId.trim() ||
        `${countryCode}-${cardName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}`;
      const countryObj = COUNTRY_LIST.find((c) => c.code === countryCode);
      const cats: CardCategory[] = [
        {
          key: "bonus_main",
          label: topCatLabel.trim() || "Bonus Category",
          groupTag: "dining",
          rate: parseFloat(topCatRate) || 3,
          deferredRate: 0,
          countsTowardUnlock: false,
          monthlyCapSpend: parseFloat(topCatCap) || undefined,
          baseRateAfterCap: parseFloat(baseRate) || 1,
        },
        {
          key: "general",
          label: "General Everyday Spend",
          groupTag: "general",
          rate: parseFloat(baseRate) || 1,
          deferredRate: 0,
          countsTowardUnlock: false,
        },
      ];

      const card: CardPreset = {
        presetId: slug,
        defaultProgramPresetId: programPresetId,
        name: cardName.trim(),
        issuer: issuer.trim(),
        countryCode,
        region: countryObj?.name ?? "Global",
        currency: currency.toUpperCase(),
        blockSize: parseFloat(blockSize) || 0,
        roundingMode,
        unlockEnabled: false,
        unlockLabel: "",
        unlockTarget: 0,
        unlockPeriod: "annual",
        unlockBonusType: "deferred_rate",
        unlockLumpSumPoints: 0,
        stackEnabled: true,
        stackName: "Shopping Portal / App",
        stackTransferNote: "",
        accentTone: "forest",
        tagline:
          tagline.trim() ||
          `${currency} ${blockSize} blocks · ${topCatRate}× ${topCatLabel} · ${baseRate}× base`,
        categories: cats,
      };

      await publishCatalogCard(card);
      await onCatalogUpdated();
      setPresetId("");
      setCardName("");
      setIssuer("");
      setTagline("");
      setMessage(
        `Published "${card.name}" live to the global Milepost directory. Every user can add it immediately.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish card.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/50 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#FFFFFF] border border-[#D9D4C9] rounded-[4px] shadow-[0_24px_60px_rgba(23,22,20,0.22)]">
        {/* Header */}
        <div className="px-7 py-6 border-b border-[#E5DFD3] flex items-start justify-between gap-4 bg-[#FAF7F2]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-[#171614] text-[#DFB878] flex items-center justify-center">
              <Crown className="w-5 h-5" strokeWidth={1.6} />
            </div>
            <div>
              <p className="mp-kicker text-[#C85A32]">Creator Studio · Chee Loong App Studios</p>
              <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                Global Themes &amp; Future Card Catalog
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#66625B] hover:text-[#171614] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-7 border-b border-[#E5DFD3] flex gap-6 bg-[#FFFFFF]">
          {[
            { id: "themes" as const, label: "Holiday Themes" },
            { id: "catalog" as const, label: "Publish Global Card / Update" },
            { id: "requests" as const, label: `User Card Requests (${requests.filter((r) => r.status === "pending").length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setMessage(null);
                setError(null);
              }}
              className={`py-3.5 text-xs uppercase tracking-[0.12em] font-medium border-b-2 transition cursor-pointer ${
                tab === t.id
                  ? "border-[#C85A32] text-[#171614]"
                  : "border-transparent text-[#8B867C] hover:text-[#171614]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-7 overflow-y-auto space-y-6">
          {error && (
            <div className="px-4 py-3 text-xs bg-[#F7EBEB] text-[#8E3B3B] border border-[#E5C5C5] rounded-[3px]">
              {error}
            </div>
          )}
          {message && (
            <div className="px-4 py-3 text-xs bg-[#E8F4F0] text-[#1B6B5A] border border-[#BDE0D4] rounded-[3px]">
              {message}
            </div>
          )}

          {tab === "themes" && (
            <div className="space-y-6">
              {/* Master Global Switch */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[4px]">
                <div>
                  <p className="text-sm font-semibold text-[#171614]">
                    Enable Country Holiday Themes Across All Users
                  </p>
                  <p className="text-xs text-[#66625B] mt-0.5">
                    When turned off, every visitor worldwide sees the clean Classic Warm
                    Editorial theme without seasonal banners.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={holidayEnabled}
                  onClick={() => setHolidayEnabled((v) => !v)}
                  className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full transition cursor-pointer ${
                    holidayEnabled ? "bg-[#1B6B5A]" : "bg-[#CFC9BC]"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                      holidayEnabled ? "translate-x-7" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {/* Active Mode & Preview */}
              <div className="space-y-3">
                <label className="mp-label">Seasonal Theme Selection</label>
                <select
                  value={themeMode}
                  onChange={(e) => setThemeMode(e.target.value)}
                  className="mp-input"
                >
                  {THEME_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {/* Visual gallery of designed SVG motifs */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                  {(Object.keys(HOLIDAY_THEMES) as HolidayThemeId[])
                    .filter((id) => id !== "none")
                    .map((id) => {
                      const meta = HOLIDAY_THEMES[id];
                      const selected = themeMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setThemeMode(selected ? "auto" : id)}
                          className={`p-3 rounded-[3px] border text-center transition cursor-pointer ${
                            selected
                              ? "border-[#171614] bg-[#FAF7F2]"
                              : "border-[#E5DFD3] hover:border-[#B9B2A4]"
                          }`}
                        >
                          <HolidayMotifSvg theme={id} className="w-8 h-8 mx-auto" />
                          <p className="text-[10px] font-medium text-[#171614] mt-1.5 leading-tight">
                            {meta.label}
                          </p>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Per-country controls */}
              <div className="space-y-2.5">
                <label className="mp-label">Per-Country Holiday Visibility</label>
                <div className="flex flex-wrap gap-2">
                  {COUNTRY_LIST.map((c) => {
                    const enabled = !disabledCountries.includes(c.code);
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => toggleCountryHoliday(c.code)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-[3px] border transition cursor-pointer ${
                          enabled
                            ? "border-[#1B6B5A] bg-[#E8F4F0] text-[#13473C]"
                            : "border-[#E5DFD3] bg-[#F7F5F0] text-[#9A958C] line-through"
                        }`}
                      >
                        <Globe2 className="w-3 h-3" />
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Global Notice */}
              <div>
                <label className="mp-label">
                  Optional Global Update Banner (e.g. New Bank Point Rules Live)
                </label>
                <input
                  type="text"
                  placeholder="Leave blank for none — e.g. Updated 2027 UOB & Chase earn rates now live"
                  value={announcement}
                  onChange={(e) => setAnnouncement(e.target.value)}
                  className="mp-input text-xs"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveThemeSettings()}
                  className="mp-btn-accent"
                >
                  <Check className="w-4 h-4" />
                  {saving ? "Saving..." : "Apply Globally to All Users"}
                </button>
              </div>
            </div>
          )}

          {tab === "catalog" && (
            <form onSubmit={handlePublishGlobalCard} className="space-y-4">
              <div className="p-4 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[3px] text-xs text-[#5C5850] leading-relaxed">
                <strong className="text-[#171614]">Future-Proof Live Catalog:</strong> Publish
                any new credit card or override an existing card's `preset_id` (e.g. `uob-kf`
                or `chase-csp`) whenever banks update their earn rates, caps, or blocks. All
                users see the updated card instantly without a code deploy.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Card Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Standard Chartered Journey Card"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    className="mp-input"
                  />
                </div>
                <div>
                  <label className="mp-label">Bank / Issuer</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Standard Chartered"
                    value={issuer}
                    onChange={(e) => setIssuer(e.target.value)}
                    className="mp-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="mp-label">Country</label>
                  <select
                    value={countryCode}
                    onChange={(e) => {
                      const c = e.target.value as CountryCode;
                      setCountryCode(c);
                      const found = COUNTRY_LIST.find((item) => item.code === c);
                      if (found) setCurrency(found.currency);
                    }}
                    className="mp-input"
                  >
                    {COUNTRY_LIST.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mp-label">Currency</label>
                  <input
                    type="text"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="mp-input font-mono"
                  />
                </div>
                <div>
                  <label className="mp-label">Block Size</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={blockSize}
                    onChange={(e) => setBlockSize(e.target.value)}
                    className="mp-input font-mono"
                  />
                </div>
                <div>
                  <label className="mp-label">Rounding</label>
                  <select
                    value={roundingMode}
                    onChange={(e) => setRoundingMode(e.target.value as RoundingMode)}
                    className="mp-input"
                  >
                    <option value="floor">Floor</option>
                    <option value="round">Round</option>
                    <option value="exact">Exact</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Linked Rewards Program</label>
                  <select
                    value={programPresetId}
                    onChange={(e) => setProgramPresetId(e.target.value)}
                    className="mp-input"
                  >
                    {catalogPrograms.map((p) => (
                      <option key={p.presetId} value={p.presetId}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mp-label">Preset ID (Optional — overrides existing)</label>
                  <input
                    type="text"
                    placeholder="Auto-generated if blank"
                    value={presetId}
                    onChange={(e) => setPresetId(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="col-span-2">
                  <label className="mp-label">Top Bonus Category</label>
                  <input
                    type="text"
                    value={topCatLabel}
                    onChange={(e) => setTopCatLabel(e.target.value)}
                    className="mp-input text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Bonus Rate (×)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={topCatRate}
                    onChange={(e) => setTopCatRate(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Monthly Cap</label>
                  <input
                    type="number"
                    placeholder="Optional"
                    value={topCatCap}
                    onChange={(e) => setTopCatCap(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mp-label">Base Spend Rate (×)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={baseRate}
                    onChange={(e) => setBaseRate(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mp-label">Short Summary Tagline</label>
                  <input
                    type="text"
                    placeholder="e.g. S$1 blocks · 3.0 mpd dining, transport & groceries · 1.2 base"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="mp-input text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button type="submit" disabled={saving} className="mp-btn-accent">
                  <Plus className="w-4 h-4" />
                  {saving ? "Publishing..." : "Publish Card Live Worldwide"}
                </button>
              </div>
            </form>
          )}

          {tab === "requests" && (
            <div className="space-y-3">
              {requests.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#66625B] space-y-2">
                  <Sparkles className="w-5 h-5 mx-auto text-[#C6944A]" />
                  <p>No user card requests yet. Users can submit missing cards from the Card Library.</p>
                </div>
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 border border-[#E5DFD3] rounded-[3px] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-[#171614]">
                        {req.cardName}{" "}
                        <span className="text-xs font-normal text-[#66625B]">
                          · {req.issuer || "Unknown issuer"} ({req.countryCode.toUpperCase()})
                        </span>
                      </p>
                      {req.details && (
                        <p className="text-xs text-[#66625B] mt-1">{req.details}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] uppercase tracking-wider font-mono text-[#66625B]">
                        {req.status}
                      </span>
                      {req.status === "pending" && (
                        <>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateCardRequestStatus(req.id, "added");
                              setRequests((prev) =>
                                prev.map((r) =>
                                  r.id === req.id ? { ...r, status: "added" } : r
                                )
                              );
                            }}
                            className="mp-btn-secondary text-[11px] py-1 px-2.5"
                          >
                            Mark Added
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateCardRequestStatus(req.id, "dismissed");
                              setRequests((prev) =>
                                prev.map((r) =>
                                  r.id === req.id ? { ...r, status: "dismissed" } : r
                                )
                              );
                            }}
                            className="text-[11px] text-[#8E3B3B] hover:underline px-2 cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
