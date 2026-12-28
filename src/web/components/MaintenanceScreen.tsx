import { useEffect, useState } from "react";
import { RefreshCw, Shield, Sparkles } from "lucide-react";
import type { GlobalAppSettings } from "../lib/api.ts";
import { BrandMark } from "./BrandMark.tsx";

interface MaintenanceScreenProps {
  settings: GlobalAppSettings;
  onRefreshStatus: () => Promise<void>;
  onOpenDiscreetCreatorLogin: () => void;
}

/**
 * Calm, welcoming full-screen Maintenance Gate displayed to all visitors
 * whenever Maintenance Mode is enabled (either manually by the Creator or
 * via Antigravity / Google AI automated update lock).
 *
 * Only the Creator can discreetly enter login (Shift+C, clicking the
 * Chee Loong App Studios mark, or navigating directly to /creator).
 */
export function MaintenanceScreen({
  settings,
  onRefreshStatus,
  onOpenDiscreetCreatorLogin,
}: MaintenanceScreenProps) {
  const [checking, setChecking] = useState(false);

  // Discreet keyboard shortcut (Shift + C) for Creator access
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.shiftKey && (e.key === "C" || e.key === "c") && !e.metaKey && !e.ctrlKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        onOpenDiscreetCreatorLogin();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenDiscreetCreatorLogin]);

  async function handleCheckAgain() {
    setChecking(true);
    try {
      await onRefreshStatus();
    } finally {
      setTimeout(() => setChecking(false), 350);
    }
  }

  const badgeText =
    settings.maintenanceSource === "antigravity"
      ? "Scheduled App Upgrade in Progress"
      : settings.maintenanceSource === "google_ai"
        ? "Automated App Update in Progress"
        : "Temporary Maintenance";

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#171614] flex flex-col justify-between px-5 py-10">
      {/* Subtle Top Brand Mark */}
      <div className="max-w-3xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="w-9 h-9" variant="badge" />
          <div>
            <p className="font-editorial text-lg tracking-[0.16em] text-[#171614] leading-none">
              MILEPOST
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#8B867C] mt-1">
              Global Miles &amp; Travel Rewards
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#B86B19] bg-[#FBF2E3] border border-[#EBD2A7] px-3 py-1 rounded-full">
          <Sparkles className="w-3 h-3" />
          {badgeText}
        </span>
      </div>

      {/* Central Welcoming Editorial Card */}
      <main className="max-w-2xl w-full mx-auto my-12">
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[8px] p-8 sm:p-12 text-center space-y-6 shadow-[0_18px_50px_rgba(23,22,20,0.05)]">
          <BrandMark className="w-16 h-16 mx-auto" variant="badge" />

          <div className="space-y-3">
            <p className="mp-kicker text-[#C85A32]">Milepost Status Update</p>
            <h1 className="font-editorial text-[36px] sm:text-[46px] leading-[1.08] font-normal text-[#171614]">
              {settings.maintenanceTitle || "We Will Be Right Back"}
            </h1>
            <p className="text-sm sm:text-base text-[#5C5850] leading-relaxed max-w-lg mx-auto">
              {settings.maintenanceMessage ||
                "Milepost is currently receiving a quick upgrade to bring you new cards, fresh rates, and smoother performance. Thank you for your patience!"}
            </p>
          </div>

          {settings.maintenanceEta && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] text-xs font-mono text-[#171614]">
              <span>Estimated return:</span>
              <strong className="text-[#1B6B5A]">{settings.maintenanceEta}</strong>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleCheckAgain()}
              disabled={checking}
              className="mp-btn-accent text-xs"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`}
                strokeWidth={1.8}
              />
              {checking ? "Checking status…" : "Check Again"}
            </button>
          </div>

          <div className="pt-5 border-t border-[#F1ECE3] flex items-center justify-center gap-2 text-xs text-[#66625B]">
            <Shield className="w-3.5 h-3.5 text-[#1B6B5A] shrink-0" />
            <span>
              Your cloud account, cards, and logged miles remain completely safe while we
              update.
            </span>
          </div>
        </div>
      </main>

      {/* Clean Footer — Discreet Creator Entry via Logo Mark */}
      <footer className="max-w-3xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-[#E5DFD3] text-xs text-[#8B867C]">
        <span>Milepost · Global Travel Rewards Ledger</span>
        <button
          type="button"
          onClick={onOpenDiscreetCreatorLogin}
          className="inline-flex items-center gap-2.5 text-xs font-medium text-[#171614] hover:opacity-85 transition cursor-pointer"
          title="Chee Loong App Studios"
        >
          <img
            src="/chee-loong-logo.png"
            alt="Chee Loong App Studios"
            className="w-7 h-7 rounded-[6px] object-contain shadow-xs"
          />
          <span>Chee Loong App Studios</span>
        </button>
      </footer>
    </div>
  );
}
