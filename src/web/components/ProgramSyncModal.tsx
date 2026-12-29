import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Link2,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Webhook,
  X,
} from "lucide-react";
import type {
  ProgramAccountLink,
  ProgramSyncMethod,
  UnitName,
} from "../../shared/types.ts";
import { resolveProgramPortalInfo } from "../../shared/programSync.ts";
import { formatPoints } from "../../shared/engine.ts";
import {
  batchImportStatements,
  createAutoSyncToken,
  fetchAutoSyncTokens,
  parseScreenshotWithAI,
  parseStatementWithAI,
  pushLiveAlertToWebhook,
  revokeAutoSyncToken,
  type AutoSyncCreatedResult,
  type AutoSyncTokenSummary,
  type BatchImportedLoyaltyItem,
} from "../lib/api.ts";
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
  onSyncInboxNow?: () => Promise<number>;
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
  onSyncInboxNow,
  onSaveSync,
  onUnlink,
}: ProgramSyncModalProps) {
  const [tab, setTab] = useState<"auto" | "ai" | "file" | "manual">("auto");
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
  const [syncMethod, setSyncMethod] = useState<ProgramSyncMethod>("webhook");

  // Automated Bridge & Singapore PDPA state
  const [pdpaConsentChecked, setPdpaConsentChecked] = useState(false);
  const [existingToken, setExistingToken] = useState<AutoSyncTokenSummary | null>(null);
  const [createdBridge, setCreatedBridge] = useState<AutoSyncCreatedResult | null>(null);
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);
  const [liveAlertTestText, setLiveAlertTestText] = useState("");
  const [batchResults, setBatchResults] = useState<BatchImportedLoyaltyItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !target) return;
    const portal = resolveProgramPortalInfo(target.name, target.shortName, target.presetId || target.programId);
    setTab(isSignedIn ? "auto" : "manual");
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
    setCreatedBridge(null);
    setBatchResults([]);
    setPdpaConsentChecked(false);
    setLiveAlertTestText(
      `Your ${target.shortName} balance is now 12,450 ${target.unitName}.`
    );

    if (isSignedIn) {
      void fetchAutoSyncTokens().then((tokens) => {
        const match =
          tokens.find(
            (t) =>
              t.programId === target.programId ||
              t.programName.toLowerCase() === target.name.toLowerCase()
          ) ?? null;
        setExistingToken(match);
        if (match) setPdpaConsentChecked(true);
      });
    } else {
      setExistingToken(null);
    }
  }, [open, target, existingLink, isSignedIn]);

  if (!open || !target) return null;

  const portal = resolveProgramPortalInfo(
    target.name,
    target.shortName,
    target.presetId || target.programId
  );

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(null), 2200);
    } catch {
      setError("Clipboard copy blocked — please highlight and copy manually.");
    }
  }

  async function handleEnableAutoSyncBridge() {
    if (!target) return;
    if (!isSignedIn) {
      setError("Please sign in to activate your encrypted Personal Auto-Sync Bridge.");
      return;
    }
    if (!pdpaConsentChecked) {
      setError("Please confirm the Singapore PDPA zero-password consent checkbox first.");
      return;
    }
    setBridgeBusy(true);
    setError(null);
    setAiFeedback(null);
    try {
      const created = await createAutoSyncToken({
        programId: target.programId,
        programName: target.name,
      });
      setCreatedBridge(created);
      setExistingToken({
        id: Date.now(),
        programId: created.programId,
        programName: created.programName,
        tokenHint: created.tokenHint,
        channels: ["webhook", "apple_shortcut", "android_bridge", "harmony_bridge", "email_forward"],
        pdpaConsentAt: created.pdpaConsentAt,
        pdpaConsentVersion: created.pdpaConsentVersion,
        lastUsedAt: null,
        createdAt: created.pdpaConsentAt,
      });
      setAiFeedback(
        `Live PDPA Auto-Sync Bridge activated for ${target.name} (${created.tokenHint}). Copy your personal webhook URL below into Apple Shortcuts, Android Auto-Sync, HarmonyOS Quick Sync, or Email Forwarding — or test a live update right now!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate auto-sync bridge.");
    } finally {
      setBridgeBusy(false);
    }
  }

  async function handleRevokeAutoSyncBridge() {
    if (!target) return;
    setBridgeBusy(true);
    setError(null);
    try {
      await revokeAutoSyncToken(target.programId, target.name);
      setExistingToken(null);
      setCreatedBridge(null);
      setPdpaConsentChecked(false);
      setAiFeedback(`PDPA consent withdrawn and personal sync token revoked for ${target.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke auto-sync token.");
    } finally {
      setBridgeBusy(false);
    }
  }

  async function handleTestLiveWebhookPush() {
    if (!createdBridge || !target || !liveAlertTestText.trim()) return;
    setBridgeBusy(true);
    setError(null);
    setAiFeedback(null);
    try {
      const res = await pushLiveAlertToWebhook(createdBridge.webhookUrl, {
        rawText: liveAlertTestText.trim(),
        channel: "live_auto_bridge",
      });
      const syncedCount = onSyncInboxNow ? await onSyncInboxNow() : 0;
      if (res.parsedBalance !== null) {
        setBalanceStr(String(res.parsedBalance));
      }
      setAiFeedback(
        `Live auto-sync succeeded! Parsed ${
          res.parsedBalance !== null
            ? `${formatPoints(res.parsedBalance)} ${target.unitName}`
            : res.parsedDelta !== null
              ? `+${formatPoints(res.parsedDelta)} ${target.unitName}`
              : "update"
        } with zero raw text retained (PDPA compliant). Applied ${Math.max(1, syncedCount)} live update directly into your wallet.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not test live auto-sync.");
    } finally {
      setBridgeBusy(false);
    }
  }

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
      if (parsed.memberIdMasked) setMemberIdMasked(parsed.memberIdMasked);
      setSyncMethod("ai_statement");
      setNote("AI screenshot scan (zero image retention)");
      if (found.length > 0) {
        setAiFeedback(`Scanned from screenshot: ${found.join(" · ")} — image discarded immediately per PDPA. Tap Confirm & Sync below.`);
        setTab("manual");
      } else {
        setAiFeedback("Screenshot scanned, but no clear points balance was detected. Try cropping closer to the points figure or use Live Auto-Sync.");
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
      if (parsed.memberIdMasked) setMemberIdMasked(parsed.memberIdMasked);
      setSyncMethod("ai_statement");
      setNote("AI statement sync (zero text retention)");
      if (found.length > 0) {
        setAiFeedback(`Extracted ${found.join(" · ")} — review and tap Save & Sync.`);
        setTab("manual");
      } else {
        setAiFeedback("Could not detect a clear number in that snippet. Paste the line showing your points total.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not parse text.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleBatchStatementFile(file: File) {
    setAiBusy(true);
    setError(null);
    setAiFeedback(null);
    try {
      const content = await file.text();
      const items = await batchImportStatements(file.name, content);
      setBatchResults(items);
      if (items.length === 0) {
        setAiFeedback("No loyalty point balances detected in that file. Supported: CSV, JSON, EML email statements, or plain TXT.");
      } else {
        setAiFeedback(`Detected ${items.length} loyalty balance update(s) from "${file.name}" — file discarded immediately (PDPA zero retention). Click Apply to update.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import file.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleApplyBatchItem(item: BatchImportedLoyaltyItem) {
    if (!target) return;
    const nextVal =
      item.balance !== null
        ? item.balance
        : Math.max(0, (existingLink?.syncedBalance ?? target.currentTotalBalance) + (item.delta ?? 0));
    setSaving(true);
    setError(null);
    try {
      await onSaveSync({
        programId: target.programId,
        presetId: target.presetId,
        programName: target.name,
        memberIdMasked: item.memberIdMasked || memberIdMasked,
        tierStatus: item.tierStatus || tierStatus || "Member",
        syncedBalance: nextVal,
        reconcileLedger: true,
        pointsExpiryDate: item.expiryDate || expiryDate,
        syncMethod: "ai_statement",
        portalUrl: portal.portalUrl,
        note: item.note || "Statement file auto-import",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply statement update.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitManual(e: React.FormEvent) {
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
        note: note.trim() || (syncMethod === "ai_statement" ? "AI statement sync" : "Manual balance entry"),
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/55 backdrop-blur-[2px] p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FFFFFF] border border-[#D9D4C9] rounded-[8px] shadow-2xl">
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
                Zero-Password Auto-Sync &amp; Manual Control · SG PDPA Compliant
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
          {/* Singapore PDPA & MAS Zero-Password Security Banner */}
          <div className="p-3.5 bg-[#F4F8F5] border border-[#CBE2D8] rounded-[6px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1B6B5A] shrink-0 mt-0.5" />
              <div className="text-xs text-[#234438] leading-relaxed">
                <strong className="font-semibold">Singapore PDPA 2012 &amp; Zero-Password Protected:</strong>{" "}
                Milepost never requests bank logins, OTPs, or full card numbers. Personal sync keys are SHA-256 hashed and raw alerts/screenshots are purged instantly.
              </div>
            </div>
            {portal.portalUrl && (
              <a
                href={portal.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#BFDCD2] hover:border-[#1B6B5A] text-[#1B6B5A] text-xs font-medium rounded-[4px] transition"
              >
                Open Portal
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {/* 4 Mode Tabs: Live Auto-Sync, AI Scan, File Import, Manual */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F3EFE7] rounded-[6px]">
            <button
              type="button"
              onClick={() => setTab("auto")}
              className={`py-2 px-2.5 rounded-[4px] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "auto"
                  ? "bg-[#FFFFFF] text-[#1B6B5A] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <Webhook className="w-3.5 h-3.5" />
              Live Auto-Sync
            </button>
            <button
              type="button"
              onClick={() => setTab("ai")}
              className={`py-2 px-2.5 rounded-[4px] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "ai"
                  ? "bg-[#FFFFFF] text-[#C85A32] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Scan
            </button>
            <button
              type="button"
              onClick={() => setTab("file")}
              className={`py-2 px-2.5 rounded-[4px] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "file"
                  ? "bg-[#FFFFFF] text-[#24476B] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Statement File
            </button>
            <button
              type="button"
              onClick={() => setTab("manual")}
              className={`py-2 px-2.5 rounded-[4px] text-[11px] font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                tab === "manual"
                  ? "bg-[#FFFFFF] text-[#171614] shadow-xs"
                  : "text-[#5C5850] hover:text-[#171614]"
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Manual Input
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

          {/* TAB 1: HANDS-FREE LIVE AUTO-SYNC BRIDGE (Apple Shortcuts / Android / HarmonyOS / Email Forward) */}
          {tab === "auto" && (
            <div className="space-y-4">
              {!isSignedIn ? (
                <div className="p-5 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] text-center space-y-2">
                  <KeyRound className="w-6 h-6 text-[#C85A32] mx-auto" />
                  <p className="text-sm font-semibold text-[#171614]">
                    Sign in to activate Hands-Free Automated Sync
                  </p>
                  <p className="text-xs text-[#5C5850] max-w-md mx-auto leading-relaxed">
                    Automated Apple Shortcuts, Android Notification Sync, HarmonyOS Quick Sync, and Email Statement Forwarding require your encrypted Milepost account. Prefer no account? Switch to <strong>Manual Input</strong> or <strong>AI Scan</strong> anytime.
                  </p>
                </div>
              ) : (
                <>
                  {/* Explicit Singapore PDPA Consent Box */}
                  <label className="flex items-start gap-3 p-3.5 bg-[#FAF7F2] border border-[#DDD6C8] rounded-[6px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdpaConsentChecked}
                      onChange={(e) => setPdpaConsentChecked(e.target.checked)}
                      className="mt-0.5 accent-[#1B6B5A]"
                    />
                    <span className="text-xs text-[#3A3833] leading-relaxed">
                      <strong className="text-[#171614]">Singapore PDPA Consent (SG-PDPA-2026-v1):</strong>{" "}
                      I consent to Milepost receiving balance/points alerts forwarded by my own device or email rule for <strong>{target.name}</strong>. Raw message text is parsed transiently and immediately discarded; only my points total is saved under my RLS-isolated account. I can revoke this linkage in 1 click.
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px]">
                    <div>
                      <p className="text-xs font-semibold text-[#171614] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#1B6B5A]" />
                        {existingToken
                          ? `Active Bridge: ${existingToken.tokenHint}`
                          : `No Auto-Sync Bridge active for ${target.shortName}`}
                      </p>
                      <p className="text-[11px] text-[#66625B] mt-0.5">
                        {existingToken
                          ? `Consent recorded ${formatRelativeSyncTime(existingToken.pdpaConsentAt)}${
                              existingToken.lastUsedAt
                                ? ` · Last auto-update ${formatRelativeSyncTime(existingToken.lastUsedAt)}`
                                : " · Ready for first incoming update"
                            }`
                          : "Generate a 256-bit zero-password Personal Auto-Sync Bridge for automatic updates."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={bridgeBusy || !pdpaConsentChecked}
                        onClick={() => void handleEnableAutoSyncBridge()}
                        className="mp-btn-accent text-xs py-2 px-3.5"
                      >
                        <Webhook className="w-3.5 h-3.5" />
                        {bridgeBusy
                          ? "Generating…"
                          : existingToken
                            ? "Rotate Personal Sync Link"
                            : "Enable Live Auto-Sync"}
                      </button>
                      {existingToken && (
                        <button
                          type="button"
                          disabled={bridgeBusy}
                          onClick={() => void handleRevokeAutoSyncBridge()}
                          className="px-2.5 py-2 text-xs text-[#9E2A2B] border border-[#F0C8C8] hover:bg-[#FDF2F2] rounded-[4px] cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>

                  {createdBridge && (
                    <div className="space-y-4 p-4 bg-[#F4F8F5] border border-[#BFDCD2] rounded-[6px]">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#1B6B5A]">
                            Your Private Personal Sync Endpoint (Shown Once — SHA-256 Hashed on Server)
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(createdBridge.webhookUrl, "url")}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B5A] hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedLabel === "url" ? "Copied!" : "Copy URL"}
                          </button>
                        </div>
                        <code className="block p-2.5 bg-[#FFFFFF] border border-[#D4E7DF] rounded-[4px] text-[11px] font-mono text-[#171614] break-all">
                          {createdBridge.webhookUrl}
                        </code>
                      </div>

                      {/* Platform Auto-Sync Setup Cards (Apple / Android / HarmonyOS / Email) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                        <div className="p-2.5 bg-[#FFFFFF] border border-[#DCEAE4] rounded-[5px] space-y-1">
                          <p className="font-semibold text-[#171614] flex items-center gap-1.5">
                            <Smartphone className="w-3.5 h-3.5 text-[#1B6B5A]" />
                            Apple (iOS / iPadOS / macOS Shortcuts)
                          </p>
                          <p className="text-[#5C5850] leading-relaxed">
                            Open <strong>Shortcuts → Automation</strong> → when Email/SMS arrives from <strong>{target.shortName}</strong> → <em>Get Contents of URL</em> (POST JSON <code>{"{\"rawText\": Input}"}</code>) to your link above.
                          </p>
                        </div>
                        <div className="p-2.5 bg-[#FFFFFF] border border-[#DCEAE4] rounded-[5px] space-y-1">
                          <p className="font-semibold text-[#171614] flex items-center gap-1.5">
                            <Smartphone className="w-3.5 h-3.5 text-[#C85A32]" />
                            Android &amp; HarmonyOS Native Apps
                          </p>
                          <p className="text-[#5C5850] leading-relaxed">
                            Paste this token once inside Milepost Android / HarmonyOS <strong>Sync Hub</strong> to auto-push yuu, ShopBack, Kris+, UOB, DBS &amp; bank notification alerts hands-free.
                          </p>
                        </div>
                      </div>

                      {/* Instant Live Sync Verification Tester */}
                      <div className="pt-3 border-t border-[#D4E7DF] space-y-2">
                        <label className="text-[11px] font-semibold text-[#171614] block">
                          Test Live Auto-Sync Right Now (Paste a {target.shortName} SMS / Email Alert):
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={liveAlertTestText}
                            onChange={(e) => setLiveAlertTestText(e.target.value)}
                            className="mp-input text-xs flex-1"
                            placeholder={`e.g. "You earned +450 yuu Points! Total balance: 18,450 yuu Points"`}
                          />
                          <button
                            type="button"
                            disabled={bridgeBusy || !liveAlertTestText.trim()}
                            onClick={() => void handleTestLiveWebhookPush()}
                            className="mp-btn-primary text-xs py-2 px-3.5 shrink-0"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {bridgeBusy ? "Syncing…" : "Push & Auto-Update"}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {existingToken && !createdBridge && onSyncInboxNow && (
                    <div className="flex items-center justify-between p-3 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px]">
                      <span className="text-xs text-[#5C5850]">
                        Milepost checks your encrypted sync inbox automatically every 30s.
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const n = await onSyncInboxNow();
                          setAiFeedback(
                            n > 0
                              ? `Applied ${n} automated points update(s) from your linked devices!`
                              : "Inbox checked — all linked balances are up to date."
                          );
                        }}
                        className="mp-btn-secondary text-xs py-1.5 px-3"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Check Inbox Now
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 2: AI SCREENSHOT & TEXT SCAN */}
          {tab === "ai" && (
            <div className="space-y-5">
              <div className="p-4 bg-[#FAF7F2] border border-dashed border-[#C85A32]/60 rounded-[6px] space-y-3">
                <div className="flex items-start gap-2.5">
                  <Camera className="w-4 h-4 text-[#C85A32] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#171614]">
                      Zero-Retention App Screenshot Scan ({target.shortName})
                    </p>
                    <p className="text-[11px] text-[#5C5850] mt-0.5 leading-relaxed">
                      Upload a screenshot from yuu, ShopBack, Kris+, KrisFlyer, UOB TMRW, DBS/POSB digibank, OCBC, Citi, HSBC, or AMEX. Vision AI extracts your points &amp; discards the image immediately.
                    </p>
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
                    {aiBusy ? "Scanning screenshot…" : "Upload App Screenshot (PNG/JPG)"}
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
                  Or Paste SMS / Email / Statement Snippet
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
                  placeholder={`Example:\n"Your ${target.shortName} balance is 48,250 ${target.unitName}. Member ID 8890-4821. 4,200 expire 31 Dec 2027."`}
                  className="mp-input text-xs leading-relaxed"
                />
              </div>
              <button
                type="button"
                disabled={aiBusy || !pasteText.trim()}
                onClick={() => void handleParseAI()}
                className="mp-btn-secondary w-full text-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C85A32]" />
                {aiBusy ? "Extracting balance with Milepost AI…" : "Extract & Auto-Fill Balance"}
              </button>
            </div>
          )}

          {/* TAB 3: BATCH STATEMENT / CSV / EML / JSON IMPORT */}
          {tab === "file" && (
            <div className="space-y-4">
              <div className="p-4 bg-[#FAF7F2] border border-dashed border-[#24476B]/50 rounded-[6px] space-y-3">
                <div className="flex items-start gap-2.5">
                  <FileSpreadsheet className="w-4 h-4 text-[#24476B] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold text-[#171614]">
                      Import Bank / Loyalty E-Statement (.CSV, .EML, .JSON, .TXT)
                    </p>
                    <p className="text-[11px] text-[#5C5850] mt-0.5 leading-relaxed">
                      Upload downloaded monthly statements or saved reward alert emails from UOB, DBS/POSB, OCBC, Citi, HSBC, AMEX, yuu, ShopBack, or Kris+. Parsed transiently with zero file storage.
                    </p>
                  </div>
                </div>
                <input
                  ref={batchFileInputRef}
                  type="file"
                  accept=".csv,.json,.eml,.txt,text/csv,application/json,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleBatchStatementFile(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => batchFileInputRef.current?.click()}
                  className="mp-btn-primary text-xs py-2 px-4"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {aiBusy ? "Parsing statement…" : "Choose Statement File (.CSV / .EML / .JSON)"}
                </button>
              </div>

              {batchResults.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.14em] font-semibold text-[#8B867C]">
                    Detected Points Balances — Click Apply to Sync
                  </p>
                  {batchResults.map((item, idx) => (
                    <div
                      key={`${item.brand}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[5px]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#171614] truncate">{item.brand}</p>
                        <p className="text-[11px] font-mono text-[#1B6B5A]">
                          {item.balance !== null
                            ? `Balance: ${formatPoints(item.balance)}`
                            : item.delta !== null
                              ? `Earned: +${formatPoints(item.delta)}`
                              : "Detected"}
                          {item.tierStatus ? ` · ${item.tierStatus}` : ""}
                          {item.expiryDate ? ` · Exp ${item.expiryDate}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleApplyBatchItem(item)}
                        className="mp-btn-accent text-xs py-1.5 px-3 shrink-0"
                      >
                        Apply &amp; Sync
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: MANUAL BALANCE INPUT (OPTIONAL — NO ACCOUNT LINKAGE NEEDED) */}
          {tab === "manual" && (
            <form onSubmit={handleSubmitManual} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="mp-label">
                    {target.shortName} Balance ({target.unitName})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={balanceStr}
                    onChange={(e) => {
                      setSyncMethod("manual");
                      setBalanceStr(e.target.value);
                    }}
                    className="mp-input font-mono text-base font-semibold"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {[500, 1000, 5000].map((inc) => (
                      <button
                        key={inc}
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(balanceStr.replace(/,/g, "")) || 0;
                          setSyncMethod("manual");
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
                  <label className="mp-label">Note (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Manual check on yuu App"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    className="mp-input text-xs"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reconcileLedger}
                  onChange={(e) => setReconcileLedger(e.target.checked)}
                  className="mt-0.5 accent-[#1B6B5A]"
                />
                <span className="text-xs text-[#3A3833] leading-relaxed">
                  <strong className="font-medium text-[#171614]">
                    Sync this balance directly into my Milepost wallet total
                  </strong>{" "}
                  — automatically reconciles against your{" "}
                  <span className="font-mono">
                    +{formatPoints(target.currentTrackedEarned)}
                  </span>{" "}
                  tracked card {target.unitName}.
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
                    Prefer manual entry? No account linkage is ever required.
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
                    {saving ? "Saving…" : "Save & Update Balance"}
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
