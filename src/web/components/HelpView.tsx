import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LifeBuoy,
  MessageSquare,
  Search,
  Send,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type { UserProfile } from "../../shared/types.ts";
import type { CountryCode } from "../../shared/countries.ts";
import {
  fetchMySupportTickets,
  submitSupportTicket,
  type GlobalAppSettings,
  type SupportTicketItem,
} from "../lib/api.ts";
import { PageLink } from "./DetailViews.tsx";

interface HelpViewProps {
  user: UserProfile | null;
  countryCode: CountryCode;
  countryPrefix: string;
  settings: GlobalAppSettings;
  onNavigateHref: (href: string) => void;
  onOpenAuth: (mode: "login" | "register") => void;
}

interface FaqItem {
  id: string;
  category: "getting-started" | "miles-math" | "cards-brands" | "account-privacy";
  categoryLabel: string;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "guest-mode",
    category: "getting-started",
    categoryLabel: "Getting Started",
    question: "Can I use Milepost without creating an account?",
    answer:
      "Yes! Milepost works immediately in Guest Mode — no sign-up required. Your cards, balances, logged purchases, and trip goals are saved locally inside your browser. Whenever you are ready to sync across your phone and laptop, click 'Save My Miles' to sign in with Google, Email, or Magic Link and carry your Guest data straight into your cloud account.",
  },
  {
    id: "countries-languages",
    category: "getting-started",
    categoryLabel: "Getting Started",
    question: "How do country editions and local languages work?",
    answer:
      "Milepost automatically opens your local regional edition (such as /sg for Singapore, /au for Australia, /us for the United States, /uk, /hk, /jp, /ca, /my, /eu, /ae, or /in). You can switch countries or languages anytime from the top header — for example, Singapore (/sg) supports English, 中文, Bahasa Melayu, and தமிழ்.",
  },
  {
    id: "rounding-blocks",
    category: "miles-math",
    categoryLabel: "Miles & Points Math",
    question: "What are bank rounding blocks (like S$5 blocks) and rounding remainder?",
    answer:
      "Some banks only award miles in fixed spending chunks. For example, UOB and DBS in Singapore often calculate miles per S$5 block rounded down. If you spend S$14.80 on a S$5-block card, only S$10 qualifies for card miles and S$4.80 is unrewarded remainder. Milepost tracks that automatically so you see your real effective earn rate.",
  },
  {
    id: "portal-stacking",
    category: "miles-math",
    categoryLabel: "Miles & Points Math",
    question: "How does portal & app stacking (Kris+, Rakuten, Everyday Rewards) work?",
    answer:
      "When you pay through a partner app like Kris+, Rakuten, or a shopping portal, you earn instant portal miles on the exact spend amount ON TOP of your credit card's miles. Simply toggle the portal bonus box when logging a purchase and Milepost combines both rewards automatically.",
  },
  {
    id: "caps-milestones",
    category: "miles-math",
    categoryLabel: "Miles & Points Math",
    question: "What are monthly bonus caps and annual spend unlock milestones?",
    answer:
      "Many bonus cards earn a high rate (such as 4 mpd or 36× yuu points) up to a monthly cap, then drop to a base rate once the cap is full. Other cards (like KrisFlyer UOB or POSB Everyday) unlock bonus rates only after reaching a spend threshold. Milepost displays live progress bars for both so you never accidentally overspend past a cap.",
  },
  {
    id: "add-cards",
    category: "cards-brands",
    categoryLabel: "Cards & Brands",
    question: "How do I find my bank or add a card that isn't listed?",
    answer:
      "Open 'Cards & Points' to view all 59+ global cards and 34+ brands with their official bank logos (including UOB, DBS, POSB, AMEX, OCBC, Citi, HSBC, Standard Chartered, Woolworths Everyday Rewards, Coles Flybuys, Qantas, Chase, and more). Tap any bank logo to filter, click any card to inspect its dedicated page, or click 'Build Custom Card' to define any custom card rule yourself.",
  },
  {
    id: "best-card-tool",
    category: "cards-brands",
    categoryLabel: "Cards & Brands",
    question: "How do I know which card to swipe before paying?",
    answer:
      "Open 'Best Card' in the top bar, enter your purchase amount and category (Dining, Flights, Online, Groceries, etc.), and Milepost ranks every card side-by-side by total miles earned, rounding loss, and estimated cash value.",
  },
  {
    id: "bank-security",
    category: "account-privacy",
    categoryLabel: "Account & Privacy",
    question: "Does Milepost connect to my bank account or store credit card numbers?",
    answer:
      "Never. Milepost is strictly non-custodial — we never ask for card numbers, CVVs, or banking passwords. Accounts are protected by encrypted authentication and strict per-account isolation so only you can view or modify your saved portfolio.",
  },
  {
    id: "export-backup",
    category: "account-privacy",
    categoryLabel: "Account & Privacy",
    question: "How do I export my portfolio to an Excel spreadsheet?",
    answer:
      "Signed-in users can click their name in the top right → Settings & Export → Download Excel Spreadsheet (.xlsx) to save a formatted multi-tab workbook with their profile, cards, loyalty programs, purchases, and trip goals. You can also export transactions to CSV anytime from My Ledger.",
  },
];

const CATEGORIES = [
  { id: "all", label: "All Topics" },
  { id: "getting-started", label: "Getting Started" },
  { id: "miles-math", label: "Miles & Points Math" },
  { id: "cards-brands", label: "Cards & Brands" },
  { id: "account-privacy", label: "Account & Privacy" },
] as const;

export function HelpView({
  user,
  countryCode,
  countryPrefix,
  settings,
  onNavigateHref,
  onOpenAuth,
}: HelpViewProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [openFaqId, setOpenFaqId] = useState<string | null>("guest-mode");

  // Support / Contact Form (works with OR without an account!)
  const [name, setName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [topic, setTopic] = useState("getting-started");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [myTickets, setMyTickets] = useState<SupportTicketItem[]>([]);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.displayName);
      setEmail((prev) => prev || user.email);
      void fetchMySupportTickets().then(setMyTickets);
    } else {
      setMyTickets([]);
    }
  }, [user]);

  const filteredFaqs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FAQ_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 5) {
      setSubmitError("Please write a short description (at least 5 characters).");
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      await submitSupportTicket({
        name: name.trim() || (user ? user.displayName : "Milepost Guest"),
        email: email.trim(),
        topic,
        countryCode,
        message: message.trim(),
      });
      setMessage("");
      setSubmitSuccess(
        "Your help message has been sent to Chee Loong App Studios. Thank you!"
      );
      if (user) {
        const refreshed = await fetchMySupportTickets();
        setMyTickets(refreshed);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not send message. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const store = settings.storeLinks;
  const visibleStores = [
    {
      name: "Apple App Store (iOS / Mac)",
      url: store.appleUrl,
      status: store.appleStatus,
    },
    {
      name: "Google Play (Android)",
      url: store.googlePlayUrl,
      status: store.googlePlayStatus,
    },
    {
      name: "Huawei AppGallery (HarmonyOS)",
      url: store.huaweiUrl,
      status: store.huaweiStatus,
    },
  ].filter((s) => s.status !== "hidden");

  return (
    <div className="space-y-12 animate-page-enter">
      {/* Warm Editorial Help Masthead */}
      <section className="pt-4 pb-10 border-b border-[#E5DFD3] grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-8 space-y-4">
          <p className="mp-kicker text-[#1B6B5A]">
            Help Center · Open to All Users (With or Without an Account)
          </p>
          <h1 className="font-editorial text-[40px] sm:text-[50px] leading-[1.06] font-normal text-[#171614]">
            Clear answers for every step of your miles journey.
          </h1>
          <p className="text-sm sm:text-base text-[#5C5850] leading-relaxed max-w-2xl">
            Whether you are trying Milepost in Guest Mode or syncing across devices with a
            free Cloud Account, here is everything you need — in plain language, with zero
            credit-card jargon.
          </p>
        </div>

        <div className="lg:col-span-4 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8B867C] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search rounding blocks, yuu, caps, Google login…"
              style={{ paddingLeft: "2.5rem" }}
              className="mp-input py-3 text-sm bg-[#FFFFFF]"
            />
          </div>
          <p className="text-[11px] text-[#8B867C]">
            Tip: You can also click{" "}
            <strong className="text-[#171614]">Ask Milepost AI</strong> in the bottom-right
            corner for instant 24/7 answers.
          </p>
        </div>
      </section>

      {/* Quick Start 3-Card Row */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
          <div className="w-9 h-9 rounded-[5px] bg-[#FDF1EB] text-[#C85A32] flex items-center justify-center">
            <BookOpen className="w-4.5 h-4.5" strokeWidth={1.7} />
          </div>
          <h2 className="font-editorial text-xl text-[#171614]">1. Browse 59+ Global Cards</h2>
          <p className="text-xs text-[#5C5850] leading-relaxed">
            Pick your bank logo (UOB, DBS, POSB, AMEX, Woolworths, Coles Flybuys, Qantas,
            Chase) and add your cards with one click.
          </p>
          <PageLink
            href={`${countryPrefix}/cards`}
            onNavigateHref={onNavigateHref}
            className="text-xs font-semibold text-[#C85A32] hover:underline inline-block"
          >
            Open Cards &amp; Brands →
          </PageLink>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
          <div className="w-9 h-9 rounded-[5px] bg-[#E8F4F0] text-[#1B6B5A] flex items-center justify-center">
            <Sparkles className="w-4.5 h-4.5" strokeWidth={1.7} />
          </div>
          <h2 className="font-editorial text-xl text-[#171614]">2. Check Before You Pay</h2>
          <p className="text-xs text-[#5C5850] leading-relaxed">
            Not sure which card earns the most for dinner, flights, or groceries? Compare
            exact miles and rounding loss in seconds.
          </p>
          <PageLink
            href={`${countryPrefix}/calculator`}
            onNavigateHref={onNavigateHref}
            className="text-xs font-semibold text-[#1B6B5A] hover:underline inline-block"
          >
            Open Best Card Tool →
          </PageLink>
        </div>

        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
          <div className="w-9 h-9 rounded-[5px] bg-[#EDF2F7] text-[#24476B] flex items-center justify-center">
            <LifeBuoy className="w-4.5 h-4.5" strokeWidth={1.7} />
          </div>
          <h2 className="font-editorial text-xl text-[#171614]">3. Sync Across Devices</h2>
          <p className="text-xs text-[#5C5850] leading-relaxed">
            Use Guest Mode freely or sign in with Google / Email anytime to back up your
            entire ledger privately in the cloud.
          </p>
          {user ? (
            <PageLink
              href={countryPrefix}
              onNavigateHref={onNavigateHref}
              className="text-xs font-semibold text-[#24476B] hover:underline inline-block"
            >
              Return to Synced Ledger →
            </PageLink>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="text-xs font-semibold text-[#24476B] hover:underline cursor-pointer"
            >
              Create Free Cloud Account →
            </button>
          )}
        </div>
      </section>

      {/* Main Two-Column Body: Searchable FAQs + Support Contact Form */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Interactive FAQ Accordion */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="mp-kicker">Frequently Asked Questions</p>
              <h2 className="font-editorial text-3xl text-[#171614] mt-0.5">
                How Milepost works
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={`px-3 py-1.5 text-xs rounded-[4px] border transition cursor-pointer ${
                    category === c.id
                      ? "bg-[#171614] text-[#FAF7F2] border-[#171614]"
                      : "bg-[#FFFFFF] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredFaqs.length === 0 ? (
              <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-8 text-center space-y-2">
                <HelpCircle className="w-6 h-6 text-[#8B867C] mx-auto" />
                <p className="font-editorial text-lg text-[#171614]">
                  No matching guide found
                </p>
                <p className="text-xs text-[#5C5850]">
                  Send your question using the support form on the right or ask Milepost AI!
                </p>
              </div>
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <article
                    key={faq.id}
                    className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition cursor-pointer"
                    >
                      <div>
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[#C85A32] font-semibold block">
                          {faq.categoryLabel}
                        </span>
                        <span className="font-medium text-sm text-[#171614] mt-0.5 block">
                          {faq.question}
                        </span>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#8B867C] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#8B867C] shrink-0" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 pt-1 text-sm text-[#5C5850] leading-relaxed border-t border-[#F1ECE3]">
                        {faq.answer}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {/* App Store & Platform Availability (Driven Live from Creator Hub!) */}
          {store.showPublicBadges && visibleStores.length > 0 && (
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-4.5 h-4.5 text-[#1B6B5A]" />
                <div>
                  <p className="mp-kicker">Apps &amp; Platforms</p>
                  <h3 className="font-editorial text-xl text-[#171614]">
                    Where to use Milepost
                  </h3>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {visibleStores.map((item) => {
                  const isLive = item.status === "live" && Boolean(item.url);
                  const badgeLabel =
                    item.status === "live"
                      ? "Available Now"
                      : item.status === "testflight"
                        ? "TestFlight Beta"
                        : item.status === "beta"
                          ? "Early Access"
                          : "Coming Soon";
                  return isLive ? (
                    <a
                      key={item.name}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 rounded-[5px] border border-[#BDE0D4] bg-[#F4FBF8] hover:border-[#1B6B5A] transition block"
                    >
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#1B6B5A]">
                        {badgeLabel} ↗
                      </span>
                      <p className="text-xs font-medium text-[#171614] mt-1">
                        {item.name}
                      </p>
                    </a>
                  ) : (
                    <div
                      key={item.name}
                      className="p-3.5 rounded-[5px] border border-[#E5DFD3] bg-[#FAF7F2]"
                    >
                      <span className="text-[10px] uppercase tracking-wider font-semibold text-[#8B867C]">
                        {badgeLabel}
                      </span>
                      <p className="text-xs font-medium text-[#171614] mt-1">
                        {item.name}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Contact & Support Form (Works for Guests AND Signed-In Users!) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-5 shadow-[0_6px_24px_rgba(23,22,20,0.03)]">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[5px] bg-[#FDF1EB] text-[#C85A32] flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" strokeWidth={1.7} />
              </div>
              <div>
                <p className="mp-kicker text-[#C85A32]">Direct Support</p>
                <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                  Need help? Message us directly
                </h2>
                <p className="text-xs text-[#5C5850] mt-1 leading-relaxed">
                  No account needed. Send a question, report a changed card earn rate, or
                  request a feature and we will review it in our Creator Hub.
                </p>
              </div>
            </div>

            {submitSuccess && (
              <div className="p-3.5 rounded-[4px] bg-[#E8F4F0] border border-[#BDE0D4] text-xs text-[#1B6B5A] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitSuccess}</span>
              </div>
            )}

            {submitError && (
              <div className="p-3.5 rounded-[4px] bg-[#F7EBEB] border border-[#E5C5C5] text-xs text-[#8E3B3B]">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmitTicket} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Your Name (Optional)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Alex"
                    className="mp-input text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Email for Reply (Optional)</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mp-input text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mp-label">Topic</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mp-input text-xs"
                >
                  <option value="getting-started">Getting Started / How-To</option>
                  <option value="card-rate">Card Earn Rate or Bank Update</option>
                  <option value="missing-card">Request a Missing Card</option>
                  <option value="account">Account, Sync or Google Sign-In</option>
                  <option value="feedback">Bug Report or Feature Idea</option>
                </select>
              </div>

              <div>
                <label className="mp-label">How can we help?</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question, card details, or issue…"
                  className="mp-input text-xs resize-y"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || message.trim().length < 5}
                className="mp-btn-accent w-full text-xs"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? "Sending…" : "Send Help Message"}
              </button>
            </form>
          </div>

          {/* Signed-in user's ticket history & Creator replies */}
          {user && myTickets.length > 0 && (
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-5 space-y-3">
              <p className="mp-kicker">Your Submitted Help Messages ({myTickets.length})</p>
              <div className="space-y-3">
                {myTickets.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase text-[#8B867C]">
                        {t.topic} · {t.createdAt.slice(0, 10)}
                      </span>
                      <span
                        className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-[3px] ${
                          t.status === "resolved"
                            ? "bg-[#E8F4F0] text-[#1B6B5A]"
                            : t.status === "replied"
                              ? "bg-[#EDF2F7] text-[#24476B]"
                              : "bg-[#FBF2E3] text-[#B86B19]"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-[#171614] leading-relaxed">{t.message}</p>
                    {t.adminReply && (
                      <div className="mt-2 pt-2 border-t border-[#E5DFD3] text-[#1B6B5A]">
                        <p className="font-semibold text-[11px]">
                          Reply from Chee Loong App Studios:
                        </p>
                        <p className="mt-0.5 leading-relaxed">{t.adminReply}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
