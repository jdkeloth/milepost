import {
  ArrowRight,
  Compass,
  CreditCard,
  Globe2,
  Link2,
  LogIn,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Wallet,
} from "lucide-react";
import type { CardPreset, ProgramPreset } from "../../shared/presets.ts";
import { FEATURED_BANK_LOGOS } from "../lib/brandLogos.ts";
import { BrandMark } from "./BrandMark.tsx";
import { CreditCardGraphic } from "./CardVisual.tsx";
import { PageLink } from "./DetailViews.tsx";

interface LandingShowcaseViewProps {
  countryName: string;
  countryCode: string;
  countryPrefix: string;
  catalogCards: CardPreset[];
  catalogPrograms: ProgramPreset[];
  onOpenAuth: (mode: "login" | "register") => void;
  onEnterGuestDemo: () => void;
  onNavigateHref: (href: string) => void;
}

const SHOWCASE_IDS_BY_COUNTRY: Record<string, string[]> = {
  sg: ["uob-kf", "dbs-yuu", "posb-passion", "dbs-takashimaya", "dbs-unionpay", "dbs-safra"],
  au: ["woolworths-everyday-au", "amex-qantas-ult", "qantas-pay-debit-au", "flybuys-coles-au", "anz-ff-black", "commbank-debit-au"],
  us: ["chase-csp", "amex-gold-us", "cap1-vx", "bilt-mc", "amex-plat-us", "marriott-boundless"],
  uk: ["ba-amex-pp", "barclaycard-avios-plus", "barclays-premier-debit-uk", "virgin-reward-plus", "amex-gold-uk", "hsbc-premier-we-uk"],
  my: ["maybank-2-premier", "cimb-travel-we", "uob-prvi-my", "maybank-debit-my"],
  hk: ["sc-cathay", "hsbc-everymile", "amex-explorer-hk"],
  jp: ["ana-jcb-gold", "jal-club-a-gold", "marriott-amex-jp"],
  ca: ["amex-cobalt-ca", "td-aeroplan-vi", "rbc-avion-vi", "scotia-passport-vi", "scotia-scene-debit-ca"],
  eu: ["amex-fb-gold-eu", "miles-and-more-gold-eu", "amex-plat-eu"],
  ae: ["enbd-skywards-inf", "adcb-etihad-inf"],
  in: ["hdfc-infinia-in", "axis-atlas-in", "amex-plat-travel-in", "hdfc-millennia-debit-in"],
  global: ["uob-kf", "chase-csp", "woolworths-everyday-au", "ba-amex-pp", "amex-cobalt-ca", "ana-jcb-gold"],
};

export function LandingShowcaseView({
  countryName,
  countryCode,
  countryPrefix,
  catalogCards,
  catalogPrograms,
  onOpenAuth,
  onEnterGuestDemo,
  onNavigateHref,
}: LandingShowcaseViewProps) {
  const preferredIds = SHOWCASE_IDS_BY_COUNTRY[countryCode];
  const curated = preferredIds
    ? preferredIds
        .map((id) => catalogCards.find((c) => c.presetId === id))
        .filter((c): c is CardPreset => Boolean(c))
    : [];
  const regionalCards =
    countryCode === "global"
      ? catalogCards.slice(0, 6)
      : catalogCards.filter((c) => c.countryCode === countryCode);
  const featuredCards = (curated.length > 0 ? curated : regionalCards).slice(0, 6);

  return (
    <div className="space-y-16 animate-page-enter">
      {/* Editorial Hero Section */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[8px] p-7 sm:p-12 shadow-[0_14px_44px_rgba(23,22,20,0.04)] overflow-hidden relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FAF7F2] border border-[#E5DFD3] rounded-full text-[11px] font-medium text-[#5C5850]">
              <BrandMark className="w-4 h-4 text-[#171614]" variant="outline" />
              <span>Global Miles, Debit &amp; Rewards Ledger · {countryName} Edition</span>
            </div>

            <h1 className="font-editorial text-[42px] sm:text-[54px] leading-[1.04] font-normal text-[#171614] tracking-[-0.015em]">
              Every mile, debit rebate &amp; everyday reward — in one calm place.
            </h1>

            <p className="text-sm sm:text-base text-[#5C5850] leading-relaxed max-w-xl">
              Milepost tracks all{" "}
              <strong className="font-semibold text-[#171614]">
                {catalogCards.length} credit, debit &amp; loyalty cards
              </strong>{" "}
              across {catalogPrograms.length} airline, bank, and everyday brands — from
              KrisFlyer UOB, DBS yuu &amp; PAssion POSB Debit to Qantas, Everyday Rewards,
              Chase, and Amex. Every new account starts cleanly at{" "}
              <strong className="font-semibold text-[#1B6B5A]">0 miles</strong>, customized
              strictly to the cards you carry.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenAuth("register")}
                className="mp-btn-accent text-xs sm:text-sm py-3 px-6 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Create Free Account (Starts at 0 Miles)
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth("login")}
                className="mp-btn-primary text-xs sm:text-sm py-3 px-5 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Log In
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-[#5C5850]">
              <PageLink
                href={`${countryPrefix}/cards`}
                onNavigateHref={onNavigateHref}
                className="inline-flex items-center gap-1.5 font-medium text-[#171614] hover:text-[#C85A32] transition"
              >
                Explore All {catalogCards.length} Real Cards
                <ArrowRight className="w-3.5 h-3.5" />
              </PageLink>
              <span className="text-[#D5CEC0]">|</span>
              <PageLink
                href={`${countryPrefix}/calculator`}
                onNavigateHref={onNavigateHref}
                className="inline-flex items-center gap-1.5 font-medium text-[#171614] hover:text-[#C85A32] transition"
              >
                Try Best Card Calculator
                <ArrowRight className="w-3.5 h-3.5" />
              </PageLink>
              <span className="text-[#D5CEC0]">|</span>
              <button
                type="button"
                onClick={onEnterGuestDemo}
                className="font-medium text-[#1B6B5A] hover:underline underline-offset-4 cursor-pointer"
              >
                Preview Interactive Demo Sandbox →
              </button>
            </div>
          </div>

          {/* Real Physical Card Showcase Grid */}
          <div className="lg:col-span-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {featuredCards.map((card) => (
                <PageLink
                  key={card.presetId}
                  href={`${countryPrefix}/card/${encodeURIComponent(card.presetId)}`}
                  onNavigateHref={onNavigateHref}
                  className="group bg-[#FAF7F2] border border-[#E5DFD3] hover:border-[#C85A32] rounded-[8px] p-2.5 space-y-2 transition hover:-translate-y-0.5"
                >
                  <CreditCardGraphic
                    presetId={card.presetId}
                    name={card.name}
                    issuer={card.issuer}
                    currency={card.currency}
                    visualStyle={card.visualStyle}
                    network={card.network}
                    compact
                  />
                  <p className="text-[11px] font-medium text-[#171614] truncate px-0.5 group-hover:text-[#C85A32] transition">
                    {card.name}
                  </p>
                </PageLink>
              ))}
            </div>
            <p className="text-[11px] text-[#8B867C] mt-3 text-right">
              Authentic card faces · Credit Cards, Debit Cards &amp; Loyalty Programs
            </p>
          </div>
        </div>

        {/* Official Partner Bank & Rewards Brand Strip */}
        <div className="mt-10 pt-7 border-t border-[#EFEAE0] space-y-3">
          <p className="text-[10px] uppercase tracking-[0.16em] font-semibold text-[#8B867C]">
            Supported Global Banks, Airlines &amp; Everyday Loyalty Brands
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            {FEATURED_BANK_LOGOS.slice(0, 18).map((brand) => (
              <PageLink
                key={brand.slug}
                href={`${countryPrefix}/cards`}
                onNavigateHref={onNavigateHref}
                className="h-9 px-3 bg-[#FAF7F2] border border-[#E8E2D6] hover:border-[#171614] rounded-[5px] inline-flex items-center justify-center transition"
              >
                <img
                  src={brand.src}
                  alt={brand.label}
                  loading="lazy"
                  className="h-4.5 w-auto max-w-[68px] object-contain"
                />
              </PageLink>
            ))}
          </div>
        </div>
      </section>

      {/* How Milepost Works (Zero-Confusion 4-Column Overview) */}
      <section className="space-y-6">
        <div className="max-w-2xl">
          <p className="mp-kicker text-[#C85A32]">What Milepost Does For You</p>
          <h2 className="font-editorial text-3xl sm:text-4xl text-[#171614] mt-1">
            Built so anyone can maximize rewards without spreadsheets
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
            <span className="w-10 h-10 rounded-[6px] bg-[#FDF1EB] text-[#C85A32] inline-flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-xl text-[#171614]">
              Starts Clean at 0 Miles
            </h3>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              Sign up and immediately choose only the credit, debit, and loyalty cards in
              your actual wallet. Every account is private, cloud-synced, and unique to you.
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
            <span className="w-10 h-10 rounded-[6px] bg-[#EAF3FA] text-[#1D5488] inline-flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-xl text-[#171614]">
              Credit, Debit &amp; Loyalty
            </h3>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              Separate sections for Credit Cards, Debit Cards (PAssion POSB yuu, DBS
              UnionPay, SAFRA, KrisFlyer UOB Debit, Qantas Pay), and Everyday Loyalty cards.
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
            <span className="w-10 h-10 rounded-[6px] bg-[#E8F4F0] text-[#1B6B5A] inline-flex items-center justify-center">
              <Link2 className="w-5 h-5" />
            </span>
            <h3 className="font-editorial text-xl text-[#171614]">
              Company Point Sync
            </h3>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              Link and sync live balances, status tiers, and expiry dates for yuu Points,
              KrisFlyer, POSB Daily$, SAFRA, Takashimaya, Qantas, and Everyday Rewards — zero
              passwords needed.
            </p>
          </div>

          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
            <span className="w-10 h-10 rounded-[6px] bg-[#F5F1EA] text-[#171614] inline-flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#C85A32]" />
            </span>
            <h3 className="font-editorial text-xl text-[#171614]">
              Exact Math &amp; AI Guide
            </h3>
            <p className="text-xs text-[#5C5850] leading-relaxed">
              Automatically calculates bank block rounding (S$5 / S$10 / ¥1,000), monthly
              bonus caps, Kris+ / ShopBack stacking, and answers questions in plain language.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Call-to-Action Strip */}
      <section className="bg-[#171614] text-[#FAF7F2] rounded-[8px] p-8 sm:p-11 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#DFB878] font-semibold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Free Personal Account · Zero Bank Passwords Ever Requested
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl leading-tight">
            Ready to build your personal rewards wallet?
          </h2>
          <p className="text-sm text-[#C8C2B6] leading-relaxed">
            Create an account in seconds with Google or email. We&apos;ll start your ledger
            at 0 miles and walk you through picking the exact cards you want to track.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenAuth("register")}
            className="mp-btn-accent text-xs sm:text-sm py-3 px-6 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Get Started Free
          </button>
          <PageLink
            href={`${countryPrefix}/calculator`}
            onNavigateHref={onNavigateHref}
            className="inline-flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-medium border border-[#45413B] hover:border-[#DFB878] text-[#FAF7F2] rounded-[3px] transition"
          >
            <Compass className="w-4 h-4 text-[#DFB878]" />
            Best Card Finder
          </PageLink>
          <PageLink
            href={`${countryPrefix}/about`}
            onNavigateHref={onNavigateHref}
            className="inline-flex items-center gap-1.5 px-3 py-3 text-xs text-[#C8C2B6] hover:text-white transition"
          >
            <Globe2 className="w-3.5 h-3.5" />
            About Milepost
          </PageLink>
        </div>
      </section>
    </div>
  );
}
