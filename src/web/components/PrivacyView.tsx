import { Lock, Database, FileCheck2, Mail } from "lucide-react";
import { PageLink } from "./DetailViews.tsx";

interface PrivacyViewProps {
  countryPrefix: string;
  onNavigateHref: (href: string) => void;
}

export function PrivacyView({ countryPrefix, onNavigateHref }: PrivacyViewProps) {
  return (
    <div className="max-w-4xl space-y-12 animate-page-enter">
      {/* Header */}
      <section className="pt-4 pb-8 border-b border-[#E5DFD3] space-y-3">
        <p className="mp-kicker text-[#1B6B5A]">Privacy Policy · Effective December 2026</p>
        <h1 className="font-editorial text-[40px] sm:text-[48px] leading-[1.08] font-normal text-[#171614]">
          Your miles ledger belongs strictly to you.
        </h1>
        <p className="text-sm text-[#5C5850] leading-relaxed max-w-2xl">
          Milepost is designed by <strong>Chee Loong App Studios</strong> to give travelers
          total clarity over their rewards without sacrificing financial privacy. Here is
          exactly what we store, why we store it, and how you stay in control.
        </p>
      </section>

      {/* Plain-Language Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <Lock className="w-5 h-5 text-[#1B6B5A]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">No Bank Passwords</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            We never ask for credit card numbers, CVVs, or banking credentials. You only log
            the spending figures you choose.
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <Database className="w-5 h-5 text-[#C85A32]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">Per-User Isolation</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            Cloud accounts use database-level Row Level Security so only your authenticated
            account can read or modify your entries.
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-5 space-y-2">
          <FileCheck2 className="w-5 h-5 text-[#24476B]" strokeWidth={1.6} />
          <h2 className="font-editorial text-lg text-[#171614]">Zero Data Resale</h2>
          <p className="text-xs text-[#66625B] leading-relaxed">
            We do not sell, broker, or share your spending history or loyalty balances with
            advertisers or third-party data brokers.
          </p>
        </div>
      </section>

      {/* Detailed Sections */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 sm:p-10 space-y-8 text-sm text-[#3A3833] leading-relaxed">
        <div className="space-y-2">
          <h2 className="font-editorial text-2xl text-[#171614]">1. Information You Provide</h2>
          <p>
            <strong>Guest Mode:</strong> When browsing without an account, your cards,
            loyalty balances, transactions, and trip goals are saved solely inside your own
            browser's local storage (`localStorage`). This data never leaves your device
            unless you choose to import it during account creation.
          </p>
          <p>
            <strong>Cloud Account Mode:</strong> When you sign up using Email, Magic Link,
            or Google Sign-In, we store your email address, display name, preferred currency,
            and the rewards portfolio data you enter (programs, card configurations,
            logged spend entries, and redemption goals) so your ledger syncs across devices.
          </p>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            2. Country Routing &amp; Language Preferences
          </h2>
          <p>
            When you visit the root URL, our edge server reads your approximate country code
            solely to route you to the matching regional edition (such as `/sg/` or `/us/`)
            with relevant local cards, currency, and language options. We do not store IP
            geolocation history or build location profiles.
          </p>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            3. Milepost AI Assistant
          </h2>
          <p>
            When you send a message to the Milepost AI Assistant, your prompt and a minimal
            summary of your active card rules and point totals are processed strictly to
            generate your answer in real time. Chat conversations are kept in memory for
            your current browser session and are not sold or used for advertising.
          </p>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">
            4. Your Export, Control &amp; Deletion Rights
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Export your full transaction log to CSV at any time from your Ledger.</li>
            <li>Download a complete JSON backup of your entire workspace from Account Settings.</li>
            <li>Delete individual transactions, cards, programs, or clear your entire transaction log instantaneously.</li>
            <li>Request permanent account deletion by contacting Chee Loong App Studios.</li>
          </ul>
        </div>

        <div className="space-y-2 pt-6 border-t border-[#EFECE5]">
          <h2 className="font-editorial text-2xl text-[#171614]">5. Contact</h2>
          <p className="flex items-center gap-2 text-[#5C5850]">
            <Mail className="w-4 h-4 text-[#C85A32]" strokeWidth={1.6} />
            <span>
              Questions or privacy requests? Reach out to{" "}
              <strong className="text-[#171614]">Chee Loong App Studios</strong> via our
              app account settings or support channel.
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
