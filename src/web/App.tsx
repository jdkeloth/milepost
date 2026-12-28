import { useCallback, useEffect, useMemo, useState } from "react";
import { Cloud, CloudOff, Crown, Globe2, Languages } from "lucide-react";
import type {
  LoyaltyProgram,
  RedemptionGoal,
  RewardCard,
  RewardTransaction,
  UserProfile,
  WorkspaceState,
} from "../shared/types.ts";
import { computePortfolio } from "../shared/engine.ts";
import {
  CARD_PRESETS,
  PROGRAM_PRESETS,
  createDemoWorkspace,
  type CardPreset,
  type ProgramPreset,
} from "../shared/presets.ts";
import {
  COUNTRIES,
  COUNTRY_LIST,
  LANGUAGES,
  isValidCountryCode,
  resolveHolidayTheme,
  type CountryCode,
  type LanguageCode,
} from "../shared/countries.ts";
import { getStrings } from "../shared/i18n.ts";
import {
  DEFAULT_APP_SETTINGS,
  api,
  checkIsCreator,
  ensureUserProfile,
  fetchAppSettings,
  fetchMergedCatalog,
  loadGuestCurrency,
  loadGuestWorkspace,
  loadOrSeedWorkspace,
  saveGuestCurrency,
  saveGuestWorkspace,
  type GlobalAppSettings,
} from "./lib/api.ts";
import { supabase } from "./lib/supabase.ts";
import { BrandLockup, BrandMark } from "./components/BrandMark.tsx";
import { AuthModal, type AuthModalMode } from "./components/AuthModal.tsx";
import { LedgerView } from "./components/LedgerView.tsx";
import { PortfolioView } from "./components/PortfolioView.tsx";
import { CalculatorView } from "./components/CalculatorView.tsx";
import { GoalsView } from "./components/GoalsView.tsx";
import { AboutView } from "./components/AboutView.tsx";
import { PrivacyView } from "./components/PrivacyView.tsx";
import { HolidayBanner } from "./components/HolidayThemes.tsx";
import { CreatorStudioModal } from "./components/CreatorStudioModal.tsx";
import { AssistantChat } from "./components/AssistantChat.tsx";
import {
  BrandDetailPage,
  CardDetailPage,
  EntryDetailPage,
  GoalDetailPage,
  PageLink,
} from "./components/DetailViews.tsx";

type AppRoute =
  | { page: "ledger" }
  | { page: "cards" }
  | { page: "card"; slug: string }
  | { page: "brand"; slug: string }
  | { page: "entry"; txId: string }
  | { page: "calculator" }
  | { page: "goals" }
  | { page: "goal"; goalId: string }
  | { page: "about" }
  | { page: "privacy" };

function parseLocation(pathname: string): {
  country: CountryCode | null;
  route: AppRoute;
} {
  const parts = pathname
    .split("/")
    .map((p) => decodeURIComponent(p.trim()))
    .filter(Boolean);

  let country: CountryCode | null = null;
  let rest = parts;

  if (parts.length > 0 && isValidCountryCode(parts[0].toLowerCase())) {
    country = parts[0].toLowerCase() as CountryCode;
    rest = parts.slice(1);
  }

  const head = (rest[0] ?? "").toLowerCase();
  const param = rest[1] ?? "";

  if (head === "cards") return { country, route: { page: "cards" } };
  if (head === "card" && param) return { country, route: { page: "card", slug: param } };
  if (head === "brand" && param) return { country, route: { page: "brand", slug: param } };
  if (head === "entry" && param) return { country, route: { page: "entry", txId: param } };
  if (head === "calculator") return { country, route: { page: "calculator" } };
  if (head === "goals") return { country, route: { page: "goals" } };
  if (head === "goal" && param) return { country, route: { page: "goal", goalId: param } };
  if (head === "about") return { country, route: { page: "about" } };
  if (head === "privacy") return { country, route: { page: "privacy" } };

  return { country, route: { page: "ledger" } };
}

function buildRoutePath(country: CountryCode, route: AppRoute): string {
  switch (route.page) {
    case "ledger":
      return `/${country}`;
    case "cards":
      return `/${country}/cards`;
    case "card":
      return `/${country}/card/${encodeURIComponent(route.slug)}`;
    case "brand":
      return `/${country}/brand/${encodeURIComponent(route.slug)}`;
    case "entry":
      return `/${country}/entry/${encodeURIComponent(route.txId)}`;
    case "calculator":
      return `/${country}/calculator`;
    case "goals":
      return `/${country}/goals`;
    case "goal":
      return `/${country}/goal/${encodeURIComponent(route.goalId)}`;
    case "about":
      return `/${country}/about`;
    case "privacy":
      return `/${country}/privacy`;
  }
}

export function App() {
  const initialParsed = parseLocation(window.location.pathname);
  const [countryCode, setCountryCode] = useState<CountryCode>(
    initialParsed.country ?? "sg"
  );
  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [routeLoading, setRouteLoading] = useState(false);

  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem("milepost_lang_v1") as LanguageCode | null;
      const cfg = COUNTRIES[initialParsed.country ?? "sg"];
      if (saved && cfg.languages.includes(saved)) return saved;
      return cfg.defaultLanguage;
    } catch {
      return "en";
    }
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [isCreator, setIsCreator] = useState(false);
  const [appSettings, setAppSettings] = useState<GlobalAppSettings>(DEFAULT_APP_SETTINGS);
  const [catalogCards, setCatalogCards] = useState<CardPreset[]>(CARD_PRESETS);
  const [catalogPrograms, setCatalogPrograms] = useState<ProgramPreset[]>(PROGRAM_PRESETS);

  const [homeCurrency, setHomeCurrency] = useState<string>(() => {
    const saved = loadGuestCurrency();
    if (saved) return saved;
    return COUNTRIES[initialParsed.country ?? "sg"].currency;
  });
  const [workspace, setWorkspace] = useState<WorkspaceState>(
    () => loadGuestWorkspace() ?? createDemoWorkspace(initialParsed.country ?? "sg")
  );
  const [authReady, setAuthReady] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("register");
  const [creatorStudioOpen, setCreatorStudioOpen] = useState(false);

  const countryConfig = COUNTRIES[countryCode];
  const countryPrefix = `/${countryCode}`;
  const strings = useMemo(() => getStrings(language), [language]);
  const langDir = LANGUAGES[language]?.dir ?? "ltr";

  const activeHolidayTheme = useMemo(
    () => resolveHolidayTheme(countryCode, appSettings),
    [countryCode, appSettings]
  );

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  }

  // Quiet Horizon–style real page navigation with top progress loader + clean scroll-to-top
  const navigateHref = useCallback((href: string) => {
    const parsed = parseLocation(href);
    const targetCountry = parsed.country ?? countryCode;
    const normalized = buildRoutePath(targetCountry, parsed.route);

    setRouteLoading(true);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, "", normalized);
    }

    window.setTimeout(() => {
      setCountryCode(targetCountry);
      setRoute(parsed.route);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      window.setTimeout(() => setRouteLoading(false), 180);
    }, 90);
  }, [countryCode]);

  const handleSwitchCountry = useCallback(
    (nextCountry: CountryCode) => {
      const cfg = COUNTRIES[nextCountry];
      if (!cfg.languages.includes(language)) {
        setLanguage(cfg.defaultLanguage);
        try {
          localStorage.setItem("milepost_lang_v1", cfg.defaultLanguage);
        } catch {
          // Ignore
        }
      }
      if (!user) {
        setHomeCurrency(cfg.currency);
        if (!loadGuestWorkspace()) {
          setWorkspace(createDemoWorkspace(nextCountry));
        }
      }
      const nextRoute: AppRoute =
        route.page === "card" || route.page === "brand" || route.page === "entry" || route.page === "goal"
          ? { page: "cards" }
          : route;
      navigateHref(buildRoutePath(nextCountry, nextRoute));
    },
    [language, navigateHref, route, user]
  );

  function handleSwitchLanguage(nextLang: LanguageCode) {
    setLanguage(nextLang);
    try {
      localStorage.setItem("milepost_lang_v1", nextLang);
    } catch {
      // Ignore
    }
  }

  // Dynamic page titles per route (just like a multi-page publication!)
  useEffect(() => {
    const pageTitleMap: Record<AppRoute["page"], string> = {
      ledger: `Milepost — ${countryConfig.name} Miles & Travel Points Ledger`,
      cards: `Global Cards & Brands — Milepost`,
      card: `Card Details — Milepost`,
      brand: `Rewards Brand — Milepost`,
      entry: `Purchase Receipt — Milepost`,
      calculator: `Best Card Calculator — Milepost`,
      goals: `Trip Redemption Goals — Milepost`,
      goal: `Trip Goal Planner — Milepost`,
      about: `About — Milepost`,
      privacy: `Privacy Policy — Milepost`,
    };
    document.title = pageTitleMap[route.page];
  }, [route, countryConfig.name]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = langDir;
  }, [language, langDir]);

  useEffect(() => {
    function onPopState() {
      const parsed = parseLocation(window.location.pathname);
      if (parsed.country) setCountryCode(parsed.country);
      setRoute(parsed.route);
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Edge geolocation redirect on bare "/"
  useEffect(() => {
    const parsed = parseLocation(window.location.pathname);
    if (parsed.country) return;

    let active = true;
    async function detectGeo() {
      try {
        const res = await fetch("/api/geo");
        const data = (await res.json()) as { countryCode?: string };
        if (!active) return;
        const detected: CountryCode = isValidCountryCode(data.countryCode)
          ? data.countryCode
          : "global";
        const cfg = COUNTRIES[detected];
        setCountryCode(detected);
        setLanguage(cfg.defaultLanguage);
        if (!loadGuestWorkspace()) {
          setHomeCurrency(cfg.currency);
          setWorkspace(createDemoWorkspace(detected));
        }
        window.history.replaceState({}, "", buildRoutePath(detected, parsed.route));
      } catch {
        window.history.replaceState({}, "", buildRoutePath("global", parsed.route));
      }
    }
    void detectGeo();
    return () => {
      active = false;
    };
  }, []);

  // Load live creator settings & updatable card catalog
  const refreshCatalogAndSettings = useCallback(async () => {
    try {
      const [settings, merged] = await Promise.all([
        fetchAppSettings(),
        fetchMergedCatalog(),
      ]);
      setAppSettings(settings);
      setCatalogCards(merged.cards);
      setCatalogPrograms(merged.programs);
    } catch {
      // Keep bundled defaults gracefully
    }
  }, []);

  useEffect(() => {
    void refreshCatalogAndSettings();
  }, [refreshCatalogAndSettings]);

  // Hydrate Supabase Auth session
  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data.session?.user;
        if (!active) return;

        if (sessionUser) {
          setSyncing(true);
          const [profile, remote, creatorFlag] = await Promise.all([
            ensureUserProfile(sessionUser),
            loadOrSeedWorkspace(sessionUser),
            checkIsCreator(),
          ]);
          if (!active) return;
          setUser(profile);
          setIsCreator(creatorFlag);
          setHomeCurrency(profile.homeCurrency);
          setWorkspace(remote);
        }
      } catch (err) {
        console.error("Supabase hydration error:", err);
      } finally {
        if (active) {
          setSyncing(false);
          setAuthReady(true);
        }
      }
    }

    void hydrateSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === "PASSWORD_RECOVERY") {
        setAuthModalMode("update_password");
        setAuthModalOpen(true);
        return;
      }

      if (event === "SIGNED_IN" && session?.user) {
        const signedInUser = session.user;
        window.setTimeout(() => {
          void (async () => {
            if (!active) return;
            setSyncing(true);
            try {
              const [profile, remote, creatorFlag] = await Promise.all([
                ensureUserProfile(signedInUser),
                loadOrSeedWorkspace(signedInUser),
                checkIsCreator(),
              ]);
              if (!active) return;
              setUser(profile);
              setIsCreator(creatorFlag);
              setHomeCurrency(profile.homeCurrency);
              setWorkspace(remote);
            } catch (err) {
              console.error("Post-sign-in sync error:", err);
            } finally {
              if (active) setSyncing(false);
            }
          })();
        }, 0);
      } else if (event === "SIGNED_OUT") {
        setUser(null);
        setIsCreator(false);
        const guest = loadGuestWorkspace() ?? createDemoWorkspace(countryCode);
        setWorkspace(guest);
        setHomeCurrency(loadGuestCurrency() || COUNTRIES[countryCode].currency);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [countryCode]);

  useEffect(() => {
    if (!authReady || user) return;
    saveGuestWorkspace(workspace);
    saveGuestCurrency(homeCurrency);
  }, [workspace, homeCurrency, user, authReady]);

  const summary = useMemo(
    () => computePortfolio(workspace, homeCurrency),
    [workspace, homeCurrency]
  );

  // ---------- Unified Cloud / Guest Mutations ----------

  async function handleAddTransaction(
    tx: Omit<RewardTransaction, "id" | "createdAt">
  ) {
    if (user) {
      setSyncing(true);
      try {
        const { transaction } = await api.createTransaction(tx);
        setWorkspace((prev) => ({
          ...prev,
          transactions: [transaction, ...prev.transactions],
        }));
        showToast("Purchase saved to your cloud account.");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to save entry.");
      } finally {
        setSyncing(false);
      }
    } else {
      const localTx: RewardTransaction = {
        ...tx,
        id: `tx-${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        transactions: [localTx, ...prev.transactions],
      }));
    }
  }

  async function handleDeleteTransaction(id: string) {
    if (user) {
      setSyncing(true);
      try {
        await api.deleteTransaction(id);
        setWorkspace((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        }));
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to delete entry.");
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
    }
  }

  async function handleClearTransactions() {
    if (user) {
      setSyncing(true);
      try {
        await api.clearTransactions();
        setWorkspace((prev) => ({ ...prev, transactions: [] }));
        showToast("Transaction log cleared.");
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => ({ ...prev, transactions: [] }));
    }
  }

  async function handleAddProgram(
    p: Omit<LoyaltyProgram, "id" | "createdAt">
  ): Promise<LoyaltyProgram> {
    if (user) {
      setSyncing(true);
      try {
        const { program } = await api.createProgram(p);
        setWorkspace((prev) => ({
          ...prev,
          programs: [...prev.programs, program],
        }));
        showToast(`${program.shortName} added to your portfolio.`);
        return program;
      } finally {
        setSyncing(false);
      }
    } else {
      const localProg: LoyaltyProgram = {
        ...p,
        id: `prog-${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({
        ...prev,
        programs: [...prev.programs, localProg],
      }));
      showToast(`${localProg.shortName} added.`);
      return localProg;
    }
  }

  async function handleUpdateProgram(
    id: string,
    p: Omit<LoyaltyProgram, "id" | "createdAt">
  ) {
    if (user) {
      setSyncing(true);
      try {
        const { program } = await api.updateProgram(id, p);
        setWorkspace((prev) => ({
          ...prev,
          programs: prev.programs.map((item) =>
            item.id === id ? { ...item, ...program } : item
          ),
        }));
        showToast("Program balance updated.");
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => ({
        ...prev,
        programs: prev.programs.map((item) =>
          item.id === id ? { ...item, ...p } : item
        ),
      }));
    }
  }

  async function handleDeleteProgram(id: string) {
    if (user) {
      setSyncing(true);
      try {
        await api.deleteProgram(id);
        setWorkspace((prev) => {
          const removedCardIds = new Set(
            prev.cards.filter((c) => c.programId === id).map((c) => c.id)
          );
          return {
            programs: prev.programs.filter((p) => p.id !== id),
            cards: prev.cards.filter((c) => c.programId !== id),
            transactions: prev.transactions.filter(
              (t) => !removedCardIds.has(t.cardId)
            ),
            goals: prev.goals.filter((g) => g.programId !== id),
          };
        });
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => {
        const removedCardIds = new Set(
          prev.cards.filter((c) => c.programId === id).map((c) => c.id)
        );
        return {
          programs: prev.programs.filter((p) => p.id !== id),
          cards: prev.cards.filter((c) => c.programId !== id),
          transactions: prev.transactions.filter(
            (t) => !removedCardIds.has(t.cardId)
          ),
          goals: prev.goals.filter((g) => g.programId !== id),
        };
      });
    }
  }

  async function handleAddCard(c: Omit<RewardCard, "id" | "createdAt">) {
    if (user) {
      setSyncing(true);
      try {
        const { card } = await api.createCard(c);
        setWorkspace((prev) => ({ ...prev, cards: [...prev.cards, card] }));
        showToast(`${card.name} saved to your wallet.`);
      } finally {
        setSyncing(false);
      }
    } else {
      const localCard: RewardCard = {
        ...c,
        id: `card-${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({ ...prev, cards: [...prev.cards, localCard] }));
      showToast(`${localCard.name} added to your wallet.`);
    }
  }

  async function handleAddPresetCard(preset: CardPreset) {
    const presetProg = catalogPrograms.find(
      (p) => p.presetId === preset.defaultProgramPresetId
    );
    let programId = workspace.programs.find(
      (p) =>
        p.shortName.toLowerCase() === (presetProg?.shortName ?? "").toLowerCase() ||
        p.name.toLowerCase() === (presetProg?.name ?? "").toLowerCase()
    )?.id;

    if (!programId && presetProg) {
      const created = await handleAddProgram({
        name: presetProg.name,
        shortName: presetProg.shortName,
        programType: presetProg.programType,
        unitName: presetProg.unitName,
        startingBalance: 0,
        valuationCpp: presetProg.valuationCpp,
        transferPartners: presetProg.transferPartners,
        notes: presetProg.notes,
      });
      programId = created.id;
    }

    if (!programId) {
      const fallback = workspace.programs[0];
      if (!fallback) return;
      programId = fallback.id;
    }

    await handleAddCard({
      programId,
      name: preset.name,
      issuer: preset.issuer,
      currency: preset.currency,
      blockSize: preset.blockSize,
      roundingMode: preset.roundingMode,
      unlockEnabled: preset.unlockEnabled,
      unlockLabel: preset.unlockLabel,
      unlockTarget: preset.unlockTarget,
      unlockPeriod: preset.unlockPeriod,
      unlockBonusType: preset.unlockBonusType,
      unlockLumpSumPoints: preset.unlockLumpSumPoints,
      stackEnabled: preset.stackEnabled,
      stackName: preset.stackName,
      stackTransferNote: preset.stackTransferNote,
      categories: preset.categories,
      accentTone: preset.accentTone,
    });
  }

  async function handleDeleteCard(id: string) {
    if (user) {
      setSyncing(true);
      try {
        await api.deleteCard(id);
        setWorkspace((prev) => ({
          ...prev,
          cards: prev.cards.filter((c) => c.id !== id),
          transactions: prev.transactions.filter((t) => t.cardId !== id),
        }));
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => ({
        ...prev,
        cards: prev.cards.filter((c) => c.id !== id),
        transactions: prev.transactions.filter((t) => t.cardId !== id),
      }));
    }
  }

  async function handleAddGoal(goal: Omit<RedemptionGoal, "id" | "createdAt">) {
    if (user) {
      setSyncing(true);
      try {
        const { goal: created } = await api.createGoal(goal);
        setWorkspace((prev) => ({ ...prev, goals: [...prev.goals, created] }));
        showToast("Trip goal saved.");
      } finally {
        setSyncing(false);
      }
    } else {
      const localGoal: RedemptionGoal = {
        ...goal,
        id: `goal-${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
      };
      setWorkspace((prev) => ({ ...prev, goals: [...prev.goals, localGoal] }));
    }
  }

  async function handleDeleteGoal(id: string) {
    if (user) {
      setSyncing(true);
      try {
        await api.deleteGoal(id);
        setWorkspace((prev) => ({
          ...prev,
          goals: prev.goals.filter((g) => g.id !== id),
        }));
      } finally {
        setSyncing(false);
      }
    } else {
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    }
  }

  const NAV_ITEMS: { id: "ledger" | "cards" | "calculator" | "goals" | "about"; href: string; label: string }[] = [
    { id: "ledger", href: countryPrefix, label: strings.navLedger },
    { id: "cards", href: `${countryPrefix}/cards`, label: strings.navCards },
    { id: "calculator", href: `${countryPrefix}/calculator`, label: strings.navCalculator },
    { id: "goals", href: `${countryPrefix}/goals`, label: strings.navGoals },
    { id: "about", href: `${countryPrefix}/about`, label: strings.navAbout },
  ];

  const activeNavKey =
    route.page === "card" || route.page === "brand"
      ? "cards"
      : route.page === "entry"
        ? "ledger"
        : route.page === "goal"
          ? "goals"
          : route.page;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#171614]">
      {/* Quiet Horizon–Style Top Page Loading Progress Bar */}
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 right-0 z-50 h-[3px] pointer-events-none transition-opacity duration-200 ${
          routeLoading ? "opacity-100" : "opacity-0"
        }`}
      >
        <div
          className={`h-full bg-gradient-to-r from-[#C85A32] via-[#DFB878] to-[#1B6B5A] transition-all duration-300 ease-out ${
            routeLoading ? "w-[88%]" : "w-full"
          }`}
        />
      </div>

      {/* Country-Specific Designed Holiday Theme Ribbon */}
      <HolidayBanner theme={activeHolidayTheme} countryName={countryConfig.name} />

      {/* Optional Creator Broadcast Banner */}
      {appSettings.announcementBanner && (
        <div className="bg-[#171614] text-[#FAF7F2] text-xs py-2 px-5 text-center">
          {appSettings.announcementBanner}
        </div>
      )}

      {/* Editorial Masthead Navigation (Real <a> Page Links) */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/94 backdrop-blur-md border-b border-[#E5DFD3]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 sm:h-[74px] flex items-center justify-between gap-3">
          <PageLink
            href={countryPrefix}
            onNavigateHref={navigateHref}
            className="flex items-center group shrink-0"
          >
            <BrandLockup size="md" showTagline tagline={strings.tagline} />
          </PageLink>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeNavKey === item.id;
              return (
                <PageLink
                  key={item.id}
                  href={item.href}
                  onNavigateHref={navigateHref}
                  className={`py-2 text-xs uppercase tracking-[0.12em] transition border-b-2 whitespace-nowrap ${
                    active
                      ? "border-[#C85A32] text-[#171614] font-semibold"
                      : "border-transparent text-[#5C5850] hover:text-[#171614]"
                  }`}
                >
                  {item.label}
                </PageLink>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center bg-[#FFFFFF] border border-[#DDD7CB] rounded-[3px] px-2 py-1">
              <Globe2 className="w-3.5 h-3.5 text-[#C85A32] mr-1 shrink-0" strokeWidth={1.7} />
              <select
                aria-label={strings.countryLabel}
                value={countryCode}
                onChange={(e) => handleSwitchCountry(e.target.value as CountryCode)}
                className="text-[11px] font-medium text-[#171614] bg-transparent focus:outline-none cursor-pointer"
              >
                {COUNTRY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} (/{c.code})
                  </option>
                ))}
              </select>
            </div>

            {countryConfig.languages.length > 1 && (
              <div className="hidden sm:flex items-center bg-[#FFFFFF] border border-[#DDD7CB] rounded-[3px] px-2 py-1">
                <Languages className="w-3.5 h-3.5 text-[#1B6B5A] mr-1 shrink-0" strokeWidth={1.7} />
                <select
                  aria-label={strings.languageLabel}
                  value={language}
                  onChange={(e) => handleSwitchLanguage(e.target.value as LanguageCode)}
                  className="text-[11px] font-medium text-[#171614] bg-transparent focus:outline-none cursor-pointer"
                >
                  {countryConfig.languages.map((code) => (
                    <option key={code} value={code}>
                      {LANGUAGES[code].nativeLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {isCreator && (
              <button
                type="button"
                onClick={() => setCreatorStudioOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#171614] hover:bg-[#C85A32] text-[#DFB878] hover:text-white rounded-[3px] text-[11px] font-medium transition cursor-pointer"
                title="Creator Studio: Control Global Holiday Themes & Live Card Catalog"
              >
                <Crown className="w-3.5 h-3.5" strokeWidth={1.8} />
                <span className="hidden xl:inline">{strings.creatorStudio}</span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode("account");
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 border border-[#D5CEC0] hover:border-[#171614] bg-[#FFFFFF] rounded-[3px] transition cursor-pointer"
              >
                <Cloud
                  className={`w-3.5 h-3.5 ${
                    syncing ? "text-[#C85A32] animate-pulse" : "text-[#1B6B5A]"
                  }`}
                  strokeWidth={1.8}
                />
                <span className="text-xs font-medium text-[#171614] max-w-[90px] truncate">
                  {user.displayName}
                </span>
                <span className="w-6 h-6 rounded-full bg-[#C85A32] text-[#FFFFFF] text-[11px] font-semibold flex items-center justify-center">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode("login");
                    setAuthModalOpen(true);
                  }}
                  className="hidden sm:inline-block text-xs font-medium text-[#5C5850] hover:text-[#171614] px-2.5 py-1.5 transition cursor-pointer"
                >
                  {strings.signIn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalMode("register");
                    setAuthModalOpen(true);
                  }}
                  className="mp-btn-accent text-xs py-2 px-3.5"
                >
                  {strings.saveToCloud}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Nav + Country/Language Bar */}
        <div className="lg:hidden border-t border-[#E5DFD3] px-4 flex items-center justify-between gap-3 overflow-x-auto">
          <div className="flex items-center gap-4">
            {NAV_ITEMS.map((item) => {
              const active = activeNavKey === item.id;
              return (
                <PageLink
                  key={item.id}
                  href={item.href}
                  onNavigateHref={navigateHref}
                  className={`py-3 text-[11px] uppercase tracking-[0.1em] whitespace-nowrap border-b-2 transition ${
                    active
                      ? "border-[#C85A32] text-[#171614] font-semibold"
                      : "border-transparent text-[#5C5850]"
                  }`}
                >
                  {item.label}
                </PageLink>
              );
            })}
          </div>
          <div className="flex sm:hidden items-center gap-1.5 shrink-0 py-1.5">
            <select
              aria-label={strings.countryLabel}
              value={countryCode}
              onChange={(e) => handleSwitchCountry(e.target.value as CountryCode)}
              className="text-[11px] bg-[#FFFFFF] border border-[#DDD7CB] rounded-[3px] px-1.5 py-1"
            >
              {COUNTRY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code.toUpperCase()}
                </option>
              ))}
            </select>
            {countryConfig.languages.length > 1 && (
              <select
                aria-label={strings.languageLabel}
                value={language}
                onChange={(e) => handleSwitchLanguage(e.target.value as LanguageCode)}
                className="text-[11px] bg-[#FFFFFF] border border-[#DDD7CB] rounded-[3px] px-1.5 py-1"
              >
                {countryConfig.languages.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGES[code].nativeLabel}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </header>

      {/* Friendly Guest Reminder Strip */}
      {authReady && !user && route.page !== "about" && route.page !== "privacy" && (
        <div className="bg-[#F3EDE3] border-b border-[#E5DFD3]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#3A3833]">
              <CloudOff className="w-3.5 h-3.5 text-[#C85A32] shrink-0" strokeWidth={1.7} />
              <span>{strings.guestBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthModalMode("register");
                setAuthModalOpen(true);
              }}
              className="text-xs font-semibold text-[#C85A32] hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {strings.createFreeAccount} →
            </button>
          </div>
        </div>
      )}

      {/* Main Routed Page Canvas (transitions cleanly to every dedicated page) */}
      <main
        key={`${countryCode}-${JSON.stringify(route)}`}
        className={`flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-11 transition-opacity duration-150 ${
          routeLoading ? "opacity-40" : "opacity-100"
        }`}
      >
        {route.page === "ledger" && (
          <LedgerView
            workspace={workspace}
            summary={summary}
            homeCurrency={homeCurrency}
            countryName={countryConfig.name}
            countryPrefix={countryPrefix}
            catalogCards={catalogCards}
            strings={strings}
            onAddTransaction={handleAddTransaction}
            onDeleteTransaction={handleDeleteTransaction}
            onClearTransactions={handleClearTransactions}
            onNavigateHref={navigateHref}
          />
        )}

        {route.page === "cards" && (
          <div className="animate-page-enter">
            <PortfolioView
              workspace={workspace}
              summary={summary}
              homeCurrency={homeCurrency}
              countryCode={countryCode}
              countryPrefix={countryPrefix}
              catalogCards={catalogCards}
              catalogPrograms={catalogPrograms}
              onNavigateHref={navigateHref}
              onAddProgram={handleAddProgram}
              onUpdateProgram={handleUpdateProgram}
              onDeleteProgram={handleDeleteProgram}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
            />
          </div>
        )}

        {route.page === "card" && (
          <CardDetailPage
            slug={route.slug}
            countryPrefix={countryPrefix}
            workspace={workspace}
            summary={summary}
            catalogCards={catalogCards}
            catalogPrograms={catalogPrograms}
            onNavigateHref={navigateHref}
            onAddPresetCard={handleAddPresetCard}
            onDeleteCard={handleDeleteCard}
          />
        )}

        {route.page === "brand" && (
          <BrandDetailPage
            slug={route.slug}
            countryPrefix={countryPrefix}
            workspace={workspace}
            summary={summary}
            homeCurrency={homeCurrency}
            catalogCards={catalogCards}
            catalogPrograms={catalogPrograms}
            onNavigateHref={navigateHref}
            onAddProgram={handleAddProgram}
            onUpdateProgram={handleUpdateProgram}
            onAddPresetCard={handleAddPresetCard}
          />
        )}

        {route.page === "entry" && (
          <EntryDetailPage
            txId={route.txId}
            countryPrefix={countryPrefix}
            summary={summary}
            catalogCards={catalogCards}
            onNavigateHref={navigateHref}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}

        {route.page === "calculator" && (
          <div className="animate-page-enter">
            <CalculatorView
              workspace={workspace}
              summary={summary}
              homeCurrency={homeCurrency}
              countryPrefix={countryPrefix}
              catalogCards={catalogCards}
              catalogPrograms={catalogPrograms}
              onNavigateHref={navigateHref}
            />
          </div>
        )}

        {route.page === "goals" && (
          <div className="animate-page-enter">
            <GoalsView
              workspace={workspace}
              summary={summary}
              homeCurrency={homeCurrency}
              countryPrefix={countryPrefix}
              catalogPrograms={catalogPrograms}
              onNavigateHref={navigateHref}
              onAddGoal={handleAddGoal}
              onDeleteGoal={handleDeleteGoal}
            />
          </div>
        )}

        {route.page === "goal" && (
          <GoalDetailPage
            goalId={route.goalId}
            countryPrefix={countryPrefix}
            workspace={workspace}
            summary={summary}
            homeCurrency={homeCurrency}
            catalogPrograms={catalogPrograms}
            onNavigateHref={navigateHref}
            onDeleteGoal={handleDeleteGoal}
          />
        )}

        {route.page === "about" && (
          <AboutView
            countryCode={countryCode}
            countryPrefix={countryPrefix}
            cardCount={catalogCards.length}
            programCount={catalogPrograms.length}
            onNavigateHref={navigateHref}
            onSwitchCountry={handleSwitchCountry}
          />
        )}

        {route.page === "privacy" && (
          <PrivacyView
            countryPrefix={countryPrefix}
            onNavigateHref={navigateHref}
          />
        )}
      </main>

      {/* Clean Editorial Footer — Chee Loong App Studios */}
      <footer className="border-t border-[#E5DFD3] bg-[#FFFFFF] mt-16">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <PageLink
            href={countryPrefix}
            onNavigateHref={navigateHref}
            className="flex items-center gap-3"
          >
            <BrandMark className="w-7 h-7 text-[#171614]" variant="outline" />
            <div>
              <span className="font-editorial text-base text-[#171614] tracking-[0.14em] block leading-none">
                MILEPOST
              </span>
              <span className="text-[11px] text-[#8B867C] mt-1 block">
                {strings.tagline}
              </span>
            </div>
          </PageLink>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#5C5850]">
            <PageLink href={countryPrefix} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navLedger}
            </PageLink>
            <PageLink href={`${countryPrefix}/cards`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navCards}
            </PageLink>
            <PageLink href={`${countryPrefix}/calculator`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navCalculator}
            </PageLink>
            <PageLink href={`${countryPrefix}/goals`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navGoals}
            </PageLink>
            <PageLink href={`${countryPrefix}/about`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navAbout}
            </PageLink>
            <PageLink href={`${countryPrefix}/privacy`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
              {strings.navPrivacy}
            </PageLink>
          </div>

          <a
            href="https://chee-loong-studios.clappstudio.workers.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 text-xs font-medium text-[#171614] hover:text-[#C85A32] transition group"
          >
            <img
              src="/chee-loong-logo.png"
              alt="Chee Loong App Studios Logo"
              className="w-7 h-7 rounded-[6px] object-contain shrink-0 shadow-[0_2px_6px_rgba(23,22,20,0.12)] group-hover:scale-105 transition-transform"
            />
            <span>{strings.footerStudio}</span>
          </a>
        </div>
      </footer>

      {/* Floating AI Assistant Chatbot */}
      <AssistantChat
        workspace={workspace}
        summary={summary}
        countryCode={countryCode}
        language={language}
        homeCurrency={homeCurrency}
        strings={strings}
      />

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#171614] text-[#FAF7F2] text-xs px-4 py-3 rounded-[4px] shadow-lg border border-[#2E2C28]">
          {toast}
        </div>
      )}

      {/* Auth & Account Sheet */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        user={user}
        homeCurrency={homeCurrency}
        currentWorkspace={workspace}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(authedUser, remoteWorkspace) => {
          setUser(authedUser);
          setHomeCurrency(authedUser.homeCurrency);
          setWorkspace(remoteWorkspace);
          void checkIsCreator().then(setIsCreator);
          showToast(`Welcome, ${authedUser.displayName}. Your ledger is synced.`);
        }}
        onProfileUpdate={(updated) => {
          setUser(updated);
          setHomeCurrency(updated.homeCurrency);
        }}
        onLogout={() => {
          setUser(null);
          setIsCreator(false);
          const guest = loadGuestWorkspace() ?? createDemoWorkspace(countryCode);
          setWorkspace(guest);
          setHomeCurrency(loadGuestCurrency() || COUNTRIES[countryCode].currency);
          showToast("Signed out.");
        }}
      />

      {/* Creator Studio Modal */}
      {isCreator && (
        <CreatorStudioModal
          open={creatorStudioOpen}
          settings={appSettings}
          catalogPrograms={catalogPrograms}
          onClose={() => setCreatorStudioOpen(false)}
          onSettingsUpdated={(updated) => {
            setAppSettings(updated);
            showToast(
              updated.holidayThemesEnabled
                ? "Global holiday themes enabled."
                : "Global holiday themes disabled for all users."
            );
          }}
          onCatalogUpdated={refreshCatalogAndSettings}
        />
      )}
    </div>
  );
}

export default App;
