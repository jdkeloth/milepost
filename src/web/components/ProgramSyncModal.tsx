import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  ProgramAccountLink,
  ProgramSyncMethod,
  UnitName,
} from "../../shared/types.ts";
import { resolveProgramPortalInfo } from "../../shared/programSync.ts";
import { formatPoints } from "../../shared/engine.ts";
import { parseScreenshotWithAI, parseStatementWithAI } from "../lib/api.ts";
import { BrandEmblemBadge } from "./CardVisual.tsx";

export interface SyncTargetProgram {
  programId: string;
  presetId?: string;
  name: string;
  shortName: string;
  programType: string;
  unitName: UnitName;
  currentTrackedEarned: number;
  currentTotalBalance: number;
  brandPrimary?: string;
  brandSecondary?: string;
  brandCode?: string;
}

interface ProgramSyncModalProps {
  open: boolean;
  target: SyncTargetProgram | null;
  existingLink: ProgramAccountLink | null;
  isSignedIn: boolean;
  onClose: () => void;
  onSaveSync: (payload: {
    programId: string;
    presetId?: string;
    programName: string;
    memberIdMasked: string;
    tierStatus: string;
    syncedBalance: number;
    reconcileLedger: boolean;
    pointsExpiryDate: string;
    syncMethod: ProgramSyncMethod;
    portalUrl: string;
    note: string;
  }) => Promise<void>;
  onUnlink?: (programId: string) => Promise<void>;
}

export function formatRelativeSyncTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "Just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function getExpiryWarning(expiryDate: string): {
  urgent: boolean;
  label: string;
} | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return null;
  const diffDays = Math.ceil(
    (new Date(`${expiryDate}T23:59:59`).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) {
    return { urgent: true, label: `Expired ${Math.abs(diffDays)}d ago` };
  }
  if (diffDays <= 90) {
    return { urgent: true, label: `Expires in ${diffDays} days (${expiryDate})` };
  }
  return { urgent: false, label: `Valid until ${expiryDate}` };
}

export function ProgramSyncModal({
  open,
  target,
  existingLink,
  isSignedIn,
  onClose,
  onSaveSync,
  onUnlink,
}: ProgramSyncModalProps) {
  const [tab, setTab] = useState<"quick" | "ai">("quick");
  const [balanceStr, setBalanceStr] = useState("0");
  const [tierStatus, setTierStatus] = useState("");
  const [memberIdMasked, setMemberIdMasked] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [reconcileLedger, setReconcileLedger] = useState(true);
  const [note, setNote] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncMethod, setSyncMethod] = useState<ProgramSyncMethod>("manual");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    const portal = resolveProgramPortalInfo(target.name, target.shortName, target.presetId || target.programId);
    setTab("quick");
    setBalanceStr(
      String(
        existingLink
          ? Math.round(existingLink.syncedBalance)
          : Math.round(target.currentTotalBalance)
      )
    );
    setTierStatus(existingLink?.tierStatus || portal.suggestedTiers[0] || "Member");
    setMemberIdMasked(existingLink?.memberIdMasked || "");
    setExpiryDate(existingLink?.pointsExpiryDate || "");
    setReconcileLedger(true);
    setNote("");
    setPasteText("");
    setScreenshotPreview(null);
    setAiFeedback(null);
    setError(null);
    setSyncMethod("manual");
  }, [open, target, existingLink]);

  if (!open || !target) return null;

  const portal = resolveProgramPortalInfo(
    target.name,
    target.shortName,
    target.presetId || target.programId
  );

  async function compressImageToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Unsupported image format. Please use PNG, JPG, or WEBP."));
        img.onload = () => {
          const maxDim = 1024;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(String(reader.result));
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.84));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleScreenshotFile(file: File) {
    if (!target) return;
    setAiBusy(true);
    setAiFeedback(null);
    setError(null);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setScreenshotPreview(dataUrl);
      const parsed = await parseScreenshotWithAI(target.name, dataUrl);
      const found: string[] = [];
      if (parsed.balance !== null) {
        setBalanceStr(String(parsed.balance));
        found.push(`Balance: ${formatPoints(parsed.balance)} ${target.unitName}`);
      }
      if (parsed.tierStatus) {
        setTierStatus(parsed.tierStatus);
        found.push(`Status: ${parsed.tierStatus}`);
      }
      if (parsed.expiryDate) {
        setExpiryDate(parsed.expiryDate);
        found.push(`Expiry: ${parsed.expiryDate}`);
      }
      if (parsed.memberIdMasked) {
        setMemberIdMasked(parsed.memberIdMasked);
      }
      setSyncMethod("ai_statement");
      setNote("AI screenshot scan");
      if (found.length > 0) {
        setAiFeedback(`Scanned from screenshot: ${found.join(" · ")} — review below and tap Sync.`);
        setTab("quick");
      } else {
        setAiFeedback("Screenshot uploaded, but no clear points balance was detected. You can type the balance directly or crop closer to your points total.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not scan screenshot.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleParseAI() {
    if (!target || !pasteText.trim()) return;
    setAiBusy(true);
    setAiFeedback(null);
    setError(null);
    try {
      const parsed = await parseStatementWithAI(target.name, pasteText.trim());
      const found: string[] = [];
      if (parsed.balance !== null) {
        setBalanceStr(String(parsed.balance));
        found.push(`Balance: ${formatPoints(parsed.balance)} ${target.unitName}`);
      }
      if (parsed.tierStatus) {
        setTierStatus(parsed.tierStatus);
        found.push(`Status: ${parsed.tierStatus}`);
      }
      if (parsed.expiryDate) {
        setExpiryDate(parsed.expiryDate);
        found.push(`Expiry: ${parsed.expiryDate}`);
      }
      if (parsed.memberIdMasked) {
        setMemberIdMasked(parsed.memberIdMasked);
      }
      setSyncMethod("ai_statement");
      setNote("AI statement sync");
      if (found.length > 0) {
        setAiFeedback(`Extracted ${found.join(" · ")} — review below and tap Save & Sync.`);
        setTab("quick");
      } else {
        setAiFeedback("Could not detect a clear number in that snippet. Try pasting the line showing your points balance.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse text.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    const numericBalance = parseFloat(balanceStr.replace(/,/g, ""));
    if (!Number.isFinite(numericBalance) || numericBalance < 0) {
      setError("Please enter a valid point or mile balance (0 or greater).");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSaveSync({
        programId: target.programId,
        presetId: target.presetId,
        programName: target.name,
        memberIdMasked: memberIdMasked.trim(),
        tierStatus: tierStatus.trim() || "Member",
        syncedBalance: numericBalance,
        reconcileLedger,
        pointsExpiryDate: expiryDate.trim(),
        syncMethod,
        portalUrl: portal.portalUrl,
        note: note.trim() || (syncMethod === "ai_statement" ? "AI statement sync" : "Quick balance sync"),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save sync.");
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
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-[#FFFFFF] border border-[#D9D4C9] rounded-[8px] shadow-2xl">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E5DFD3] flex items-start justify-between gap-4 bg-[#FAF7F2]">
          <div className="flex items-center gap-3.5 min-w-0">
            <BrandEmblemBadge
              name={target.name}
              shortName={target.shortName}
              programType={target.programType}
              brandPrimary={target.brandPrimary}
              brandSecondary={target.brandSecondary}
              brandCode={target.brandCode}
              size="md"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1B6B5A] flex items-center gap-1.5">
                <Link2 className="w-3 h-3" />
                Link &amp; Sync Loyalty Status
              </p>
              <h2 className="font-editorial text-2xl text-[#171614] leading-tight truncate mt-0.5">
                {target.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#66625B] hover:text-[#171614] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Zero-Password Security Assurance + Official Portal Jump */}
          <div className="p-3.5 bg-[#F4F8F5] border border-[#D4E7DF] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1B6B5A] shrink-0 mt-0.5" />
              <div className="text-xs text-[#2E4D42] leading-relaxed">
                <strong className="font-semibold">Read-only sync — zero passwords needed.</strong>{" "}
                {portal.syncTip}
              </div>
            </div>
            {portal.portalUrl && (
              <a
                href={portal.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setSyncMethod("portal")}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#BFDCD2] hover:border-[#1B6B5A] text-[#1B6B5A] text-xs font-medium rounded-[4px] transition"
              >
                Open Portal
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-[#F3EFE7] rounded-[6px]">
            <button
              type="button"
              onClick={() => setTab("quick")}
              className={`py-2 px-3 rounded-[4px] text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "quick"
                  ? "bg-[#FFFFFF] text-[#171614] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Quick Status &amp; Balance Sync
            </button>
            <button
              type="button"
              onClick={() => setTab("ai")}
              className={`py-2 px-3 rounded-[4px] text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "ai"
                  ? "bg-[#FFFFFF] text-[#171614] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C85A32]" />
              AI Screenshot &amp; Statement Sync
            </button>
          </div>

          {aiFeedback && (
            <div className="p-3 bg-[#FFF8F3] border border-[#EBCBB8] rounded-[5px] text-xs text-[#7D361C] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
              <span>{aiFeedback}</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-[#FDF2F2] border border-[#F0C8C8] rounded-[5px] text-xs text-[#9E2A2B] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {tab === "ai" ? (
            <div className="space-y-5">
              {/* Screenshot Vision AI Upload */}
              <div className="p-4 bg-[#FAF7F2] border border-dashed border-[#C85A32]/60 rounded-[6px] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <Camera className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#171614]">
                        Upload App Screenshot ({target.shortName})
                      </p>
                      <p className="text-[11px] text-[#5C5850] mt-0.5 leading-relaxed">
                        Take a screenshot of your {target.shortName} home screen (yuu, ShopBack, KrisFlyer, UOB TMRW, DBS digibank, etc.) and Milepost Vision AI reads your balance automatically.
                      </p>
                    </div>
                  </div>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleScreenshotFile(file);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="mp-btn-accent text-xs py-2 px-4 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {aiBusy ? "Scanning screenshot with AI..." : "Choose App Screenshot (PNG/JPG)"}
                  </button>
                  {screenshotPreview && (
                    <img
                      src={screenshotPreview}
                      alt="Uploaded loyalty screenshot"
                      className="h-11 w-16 object-cover rounded-[4px] border border-[#E5DFD3]"
                    />
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-[#E5DFD3]" />
                <span className="text-[10px] uppercase tracking-[0.14em] text-[#8B867C]">
                  Or Paste Text / E-Statement
                </span>
                <span className="h-px flex-1 bg-[#E5DFD3]" />
              </div>

              <div>
                <label className="mp-label">
                  Paste text from your {target.shortName} app, SMS alert, or e-statement
                </label>
                <textarea
                  rows={4}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={`Example:\n"Your ${target.shortName} balance is 48,250 ${target.unitName} as of today. Member ID 8890-4821. 4,200 expire 31 Dec 2027."`}
                  className="mp-input text-xs leading-relaxed"
                />
                <p className="text-[11px] text-[#8B867C] mt-1.5">
                  Milepost AI extracts your live balance, tier status, and expiry date automatically — zero passwords stored.
                </p>
              </div>
              <button
                type="button"
                disabled={aiBusy || !pasteText.trim()}
                onClick={() => void handleParseAI()}
                className="mp-btn-secondary w-full text-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C85A32]" />
                {aiBusy ? "Extracting balance with Milepost AI..." : "Extract & Auto-Fill from Text"}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mp-label">
                    Live {target.shortName} Balance ({target.unitName})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={balanceStr}
                    onChange={(e) => setBalanceStr(e.target.value)}
                    className="mp-input font-mono text-base font-semibold"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {[500, 1000, 5000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(balanceStr.replace(/,/g, "")) || 0;
                          setBalanceStr(String(Math.round(cur + inc)));
                        }}
                        className="px-2 py-0.5 text-[10px] font-mono bg-[#FAF7F2] hover:bg-[#EFE9DE] border border-[#E5DFD3] rounded-[3px] text-[#5C5850] cursor-pointer"
                      >
                        +{inc.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="mp-label">{portal.memberIdLabel}</label>
                  <input
                    type="text"
                    placeholder={portal.memberIdExample}
                    value={memberIdMasked}
                    onChange={(e) => setMemberIdMasked(e.target.value)}
                    className="mp-input font-mono text-xs"
                  />
                </div>
              </div>

              {/* Status Tier Selection */}
              <div className="space-y-2">
                <label className="mp-label">Membership / Elite Tier Status</label>
                <div className="flex flex-wrap gap-1.5">
                  {portal.suggestedTiers.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setTierStatus(tier)}
                      className={`px-2.5 py-1 text-[11px] rounded-[4px] border transition cursor-pointer ${
                        tierStatus === tier
                          ? "bg-[#171614] text-[#FAF7F2] border-[#171614]"
                          : "bg-[#FAF7F2] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={tierStatus}
                  onChange={(e) => setTierStatus(e.target.value)}
                  placeholder="Or type any custom status tier…"
                  className="mp-input text-xs py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mp-label flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    Next Points Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="mp-input text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="mp-label">Sync Note (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Checked yuu App after groceries"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mp-input text-xs"
                  />
                </div>
              </div>

              {/* Smart Reconciliation Option */}
              <label className="flex items-start gap-2.5 p-3 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reconcileLedger}
                  onChange={(e) => setReconcileLedger(e.target.checked)}
                  className="mt-0.5 accent-[#1B6B5A]"
                />
                <span className="text-xs text-[#3A3833] leading-relaxed">
                  <strong className="font-medium text-[#171614]">
                    Sync live balance into my Milepost total
                  </strong>{" "}
                  — automatically adjusts baseline against your{" "}
                  <span className="font-mono">
                    +{formatPoints(target.currentTrackedEarned)}
                  </span>{" "}
                  tracked card {target.unitName} so nothing is double-counted.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1ECE3]">
                {existingLink && onUnlink ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await onUnlink(target.programId);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#9E2A2B] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Unlink Account
                  </button>
                ) : (
                  <span className="text-[11px] text-[#8B867C]">
                    {isSignedIn
                      ? "Saves & syncs across all your devices"
                      : "Saves locally now · sign in anytime to sync to cloud"}
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="mp-btn-secondary text-xs py-2"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="mp-btn-accent text-xs py-2 px-5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${saving ? "animate-spin" : ""}`} />
                    {saving ? "Syncing..." : existingLink ? "Update & Sync Balance" : "Link & Sync Points"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Sync History Trail */}
          {existingLink && existingLink.syncHistory.length > 0 && (
            <div className="pt-4 border-t border-[#E5DFD3] space-y-2">
              <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#8B867C]">
                Recent Sync History
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {existingLink.syncHistory.slice(0, 5).map((entry, i) => (
                  <div
                    key={`${entry.syncedAt}-${i}`}
                    className="flex items-center justify-between text-xs px-3 py-1.5 bg-[#FAF7F2] rounded-[4px]"
                  >
                    <div className="min-w-0 truncate pr-2">
                      <span className="font-mono font-semibold text-[#171614]">
                        {formatPoints(entry.balance)} {target.unitName}
                      </span>
                      {entry.delta !== 0 && (
                        <span
                          className={`ml-2 font-mono text-[11px] ${
                            entry.delta > 0 ? "text-[#1B6B5A]" : "text-[#9E2A2B]"
                          }`}
                        >
                          ({entry.delta > 0 ? "+" : ""}
                          {formatPoints(entry.delta)})
                        </span>
                      )}
                      <span className="ml-2 text-[11px] text-[#8B867C]">
                        · {entry.note}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[#8B867C] shrink-0">
                      {formatRelativeSyncTime(entry.syncedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
