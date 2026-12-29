import { useState } from "react";
import { Lock, Database, FileCheck2, Mail, ShieldCheck, Trash2, CheckCircle2 } from "lucide-react";
import { purgeAllPdpaSyncData } from "../lib/api.ts";
import { PageLink } from "./DetailViews.tsx";

interface PrivacyViewProps {
  countryPrefix: string;
  onNavigateHref: (href: string) => void;
}

export function PrivacyView({ countryPrefix, onNavigateHref }: PrivacyViewProps) {
  const [purging, setPurging] = useState(false);
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);

  async function handlePdpaPurge() {
    if (
      !window.confirm(
        "Withdraw all automated sync consents and immediately purge all personal sync keys & program linkages? (Your manually logged miles stay intact.)"
      )
    ) {
      return;
    }
    setPurging(true);
    setPurgeMsg(null);
    try {
      await purgeAllPdpaSyncData();
      setPurgeMsg("All automated sync tokens, pending sync inbox items, and program linkages have been permanently erased under Singapore PDPA.");
    } catch (err) {
      setPurgeMsg(err instanceof Error ? err.message : "Sign in to purge cloud sync linkages.");
    } finally {
      setPurging(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-12 animate-page-enter">
      {/* Header */}
      <section className="pt-4 pb-8 border-b border-[#E5DFD3] space-y-3">
        <p className="mp-kicker text-[#1B6B5A]">
          Privacy Policy &amp; Singapore PDPA 2012 Governance · Effective December 2026
        </p>
        <h1 className="font-editorial text-[40px] sm:text-[48px] leading-[1.08] font-normal text-[#171614]">
          Built for Singapore's strict data protection laws.
        </h1>
        <p className="text-sm text-[#5C5850] leading-relaxed max-w-2xl">
          Milepost by <strong>Chee Loong App Studios</strong> is engineered from the ground up
          to comply with the <strong>Singapore Personal Data Protection Act 2012 (PDPA)</strong>{" "}
          and MAS technology risk principles across Web, Apple, Android, and HarmonyOS.
        </p>
      </section>

      {/* Plain-Language Security Guarantees */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <Lock className="w-5 h-5 text-[#1B6B5A]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">Zero Bank Passwords</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            We never ask for or store bank logins, PINs, OTPs, CVVs, or full card numbers.
            Automated sync uses SHA-256 hashed personal push tokens and zero-retention parsing.
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <Database className="w-5 h-5 text-[#C85A32]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">Strict RLS &amp; Hardware Vaults</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            Cloud data is locked by Postgres Row Level Security (`auth.uid() = user_id`), TLS 1.3,
            and hardware Keychain / AndroidKeyStore / HarmonyOS HUKS AES-256-GCM encryption.
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <FileCheck2 className="w-5 h-5 text-[#24476B]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">Zero Raw Retention</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            Screenshots, forwarded alerts, and uploaded statements are parsed transiently in memory
            and discarded immediately — never retained or sold to third parties.
          </p>
        </div>
      </section>

      {/* Detailed PDPA Compliance Sections */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 sm:p-10 space-y-8 text-sm text-[#3A3833] leading-relaxed">
        <div className="space-y-2">
          <h2 className="font-editorial text-2xl text-[#171614]">
            1. Consent &amp; Purpose Limitation Obligation (SG PDPA)
          </h2>
          <p>
            Before activating any automated account linkage (yuu, ShopBack, Kris+, KrisFlyer, UOB,
            DBS/POSB, OCBC, Citi, HSBC, AMEX, etc.), Milepost captures explicit, timestamped user
            consent logged to your private audit table (`milepost_pdpa_consents`). Data is used
            solely to display and reconcile your personal miles, points, and cashback ledger. Manual
            tracking remains fully available without enabling any linkage.
          </p>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            2. Protection Obligation &amp; Aegis Command Cyber Defense
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong>Transport &amp; Edge:</strong> TLS 1.2/1.3 enforced, HSTS preload, strict Content Security Policy, and Chee Loong Aegis Command Edge WAF blocking SQLi, XSS, scanners, and automated scraping bots.</li>
            <li><strong>Personal Sync Tokens:</strong> 256-bit cryptographically random tokens; only irreversible SHA-256 hashes are stored on our servers.</li>
            <li><strong>Native Security (Apple, Android, HarmonyOS):</strong> Hardware-backed encryption, root/jailbreak/Frida anti-tamper checks, and privacy screen capture shields (`FLAG_SECURE` / HarmonyOS Privacy Window).</li>
            <li><strong>Breach Monitoring:</strong> Continuous automated posture auditing and real-time Creator breach notifications via Chee Loong App Studios · Aegis Command.</li>
          </ul>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            3. Retention Limitation &amp; Withdrawal of Consent
          </h2>
          <p>
            Incoming notification snippets, uploaded screenshots, and CSV/EML statement files are
            processed transiently in memory and immediately purged once your numeric points total is
            extracted. You may withdraw consent, revoke personal sync keys, or export your data at
            any time.
          </p>
          <div className="pt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={purging}
              onClick={() => void handlePdpaPurge()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#9E2A2B] bg-[#FDF2F2] hover:bg-[#FBE4E4] border border-[#F0C8C8] rounded-[4px] transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {purging ? "Purging sync data…" : "Withdraw Consent & Purge All Sync Linkages (PDPA)"}
            </button>
          </div>
          {purgeMsg && (
            <div className="mt-3 p-3 bg-[#F4F8F5] border border-[#CBE2D8] rounded-[5px] text-xs text-[#1B6B5A] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{purgeMsg}</span>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            4. Data Protection Officer (DPO) &amp; Access Requests
          </h2>
          <p className="flex items-center gap-2 text-[#5C5850]">
            <ShieldCheck className="w-4 h-4 text-[#1B6B5A] shrink-0" />
            <span>
              <strong>Data Protection Officer:</strong> Chee Loong App Studios DPO (Singapore) —{" "}
              <a href="mailto:jdkeloth@gmail.com" className="text-[#1B6B5A] font-medium underline">
                jdkeloth@gmail.com
              </a>
            </span>
          </p>
          <p className="flex items-center gap-2 text-[#5C5850] text-xs">
            <Mail className="w-4 h-4 text-[#C85A32] shrink-0" />
            <span>
              Requests for data access, correction, portability, or full account deletion are
              processed promptly in accordance with Singapore PDPA statutory timelines.
            </span>
          </p>
        </div>
      </section>

      <div>
        <PageLink
          href={countryPrefix}
          onNavigateHref={onNavigateHref}
          className="mp-btn-secondary text-xs inline-flex"
        >
          ← Return to My Ledger
        </PageLink>
      </div>
    </div>
  );
}
