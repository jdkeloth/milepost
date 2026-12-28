import { ArrowRight, Globe2, Layers, ShieldCheck, Sparkles } from "lucide-react";
import { BrandMark } from "./BrandMark.tsx";
import { PageLink } from "./DetailViews.tsx";
import { COUNTRY_LIST, type CountryCode } from "../../shared/countries.ts";

interface AboutViewProps {
  countryCode: CountryCode;
  countryPrefix: string;
  cardCount: number;
  programCount: number;
  onNavigateHref: (href: string) => void;
  onSwitchCountry: (code: CountryCode) => void;
}

export function AboutView({
  countryCode,
  countryPrefix,
  cardCount,
  programCount,
  onNavigateHref,
  onSwitchCountry,
}: AboutViewProps) {
  return (
    <div className="space-y-16 animate-page-enter">
      {/* Brand Story Hero */}
      <section className="pt-4 pb-12 border-b border-[#E5DFD3] grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-8 space-y-5">
          <p className="mp-kicker text-[#C85A32]">About Milepost · Chee Loong App Studios</p>
          <h1 className="font-editorial text-[42px] sm:text-[54px] leading-[1.06] font-normal text-[#171614]">
            A calmer, smarter home for every mile and travel point you earn.
          </h1>
          <p className="text-base text-[#5C5850] leading-relaxed max-w-2xl">
            Most travelers juggle cards across banks, airlines, and hotels — each with its own
            rounding blocks, monthly bonus caps, portal multipliers, and spend milestones.
            Milepost removes the spreadsheet headaches so anyone can track, compare, and redeem
            travel rewards effortlessly.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <PageLink
              href={countryPrefix}
              onNavigateHref={onNavigateHref}
              className="mp-btn-accent"
            >
              Open My Ledger
              <ArrowRight className="w-4 h-4" strokeWidth={1.7} />
            </PageLink>
            <PageLink
              href={`${countryPrefix}/cards`}
              onNavigateHref={onNavigateHref}
              className="mp-btn-secondary"
            >
              Browse Global Cards ({cardCount}+)
            </PageLink>
            <a
              href="https://chee-loong-studios.clappstudio.workers.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-[#FFFFFF] border border-[#E5DFD3] hover:border-[#171614] rounded-[4px] text-[#171614] transition"
            >
              <img
                src="/chee-loong-logo.png"
                alt="Chee Loong App Studios"
                className="w-5 h-5 rounded-[4px] object-contain"
              />
              Chee Loong App Studios ↗
            </a>
          </div>
        </div>

        {/* Sculptural Logo Showcase Card */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-8 text-center space-y-5 shadow-[0_12px_36px_rgba(23,22,20,0.04)]">
          <BrandMark className="w-24 h-24 mx-auto" variant="badge" />
          <div className="space-y-1">
            <p className="font-editorial text-2xl tracking-[0.16em] text-[#171614]">
              MILEPOST
            </p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#8B867C]">
              The Meridian Arch Emblem
            </p>
          </div>
          <p className="text-xs text-[#66625B] leading-relaxed">
            Our emblem blends a classic waymarker monolith with an aircraft window framing
            a zenith compass star — symbolizing clarity across every journey.
          </p>
        </div>
      </section>

      {/* Four Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 space-y-3">
          <div className="w-10 h-10 rounded-[4px] bg-[#FDF1EB] text-[#C85A32] flex items-center justify-center">
            <Globe2 className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <h2 className="font-editorial text-2xl text-[#171614]">
            Built for travelers everywhere
          </h2>
          <p className="text-sm text-[#5C5850] leading-relaxed">
            Pre-loaded with {cardCount}+ global miles cards and {programCount}+ loyalty
            programs across Singapore, the United States, the United Kingdom, Australia,
            Hong Kong, Japan, Canada, Malaysia, Europe, the UAE, and India — localized into
            11 languages with dedicated regional routes.
          </p>
        </article>

        <article className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 space-y-3">
          <div className="w-10 h-10 rounded-[4px] bg-[#E8F4F0] text-[#1B6B5A] flex items-center justify-center">
            <Layers className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <h2 className="font-editorial text-2xl text-[#171614]">
            Future-proof rewards engine
          </h2>
          <p className="text-sm text-[#5C5850] leading-relaxed">
            Credit card earn rates and airline rules evolve constantly. Milepost runs on a
            live updatable catalog alongside an open custom rule builder, so any new miles
            card, currency, cap change, or portal stack can be added immediately without
            waiting for an app rewrite.
          </p>
        </article>

        <article className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 space-y-3">
          <div className="w-10 h-10 rounded-[4px] bg-[#FBF2E3] text-[#B86B19] flex items-center justify-center">
            <Sparkles className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <h2 className="font-editorial text-2xl text-[#171614]">
            Simple enough for everyday life
          </h2>
          <p className="text-sm text-[#5C5850] leading-relaxed">
            No formulas to memorize. Type what you spent and Milepost handles bank block
            rounding, monthly category caps, deferred unlock milestones, and instant shopping
            portal stacks — plus an integrated AI Guide ready to answer any question.
          </p>
        </article>

        <article className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 space-y-3">
          <div className="w-10 h-10 rounded-[4px] bg-[#EDF2F7] text-[#24476B] flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" strokeWidth={1.6} />
          </div>
          <h2 className="font-editorial text-2xl text-[#171614]">
            Private by design
          </h2>
          <p className="text-sm text-[#5C5850] leading-relaxed">
            Milepost never connects to your bank logins or reads your credit card numbers.
            Your logged portfolio is isolated under your own account with strict database
            Row Level Security, and you can export or delete your data anytime.
          </p>
          <PageLink
            href={`${countryPrefix}/privacy`}
            onNavigateHref={onNavigateHref}
            className="text-xs font-medium text-[#171614] underline underline-offset-4 cursor-pointer inline-block"
          >
            Read our Privacy Policy →
          </PageLink>
        </article>
      </section>

      {/* Supported Regional Editions */}
      <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[4px] p-7 sm:p-9 space-y-5">
        <div>
          <p className="mp-kicker">Global Sub-Links</p>
          <h2 className="font-editorial text-3xl text-[#171614] mt-1">
            Regional editions &amp; local languages
          </h2>
          <p className="text-sm text-[#5C5850] mt-1">
            Switch to any regional edition below to load local currency defaults, top local
            cards, regional languages, and seasonal themes.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {COUNTRY_LIST.map((c) => {
            const active = c.code === countryCode;
            return (
              <a
                key={c.code}
                href={`/${c.code}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onSwitchCountry(c.code);
                }}
                className={`block text-left p-4 rounded-[3px] border transition cursor-pointer ${
                  active
                    ? "border-[#C85A32] bg-[#FDF6F2]"
                    : "border-[#E5DFD3] bg-[#FAF7F2] hover:border-[#171614]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase text-[#C85A32]">
                    /{c.code}/
                  </span>
                  <span className="font-mono text-[11px] text-[#8B867C]">{c.currency}</span>
                </div>
                <p className="font-medium text-sm text-[#171614] mt-1">{c.name}</p>
                <p className="text-[11px] text-[#66625B] mt-0.5 truncate">
                  {c.languages.join(" · ").toUpperCase()}
                </p>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
