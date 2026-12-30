import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Crown, Globe2, Languages, LogIn, Menu, UserCircle2, X } from "lucide-react";
import type {
  LoyaltyProgram,
  ProgramAccountLink,
  ProgramSyncMethod,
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
  getCardProductType,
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
  acknowledgeSyncInbox,
  api,
  checkIsCreator,
  deleteProgramLinkRemote,
  ensureUserProfile,
  fetchAppSettings,
  fetchAppliedRuntimePatches,
  fetchMergedCatalog,
  fetchPendingSyncInbox,
  fetchProgramLinksRemote,
  isGuestWorkspaceCustomized,
  loadGuestCurrency,
  loadGuestProgramLinks,
  loadGuestWorkspace,
  loadOrSeedWorkspace,
  loadSavedCountryPreference,
  markGuestWorkspaceCustomized,
  markOnboardingCompleted,
  recordWebAppVisit,
  saveCountryPreference,
  saveGuestCurrency,
  saveGuestProgramLinks,
  saveGuestWorkspace,
  updateAppSettings,
  upsertProgramLinkRemote,
  type AiCodePatchItem,
  type GlobalAppSettings,
} from "./lib/api.ts";
import { supabase } from "./lib/supabase.ts";
import { exportMilepostExcelWorkbook } from "./lib/excelExport.ts";
import { BrandLockup, BrandMark } from "./components/BrandMark.tsx";
import { AuthModal, type AuthModalMode } from "./components/AuthModal.tsx";
import { LedgerView } from "./components/LedgerView.tsx";
import { PortfolioView } from "./components/PortfolioView.tsx";
import { CalculatorView } from "./components/CalculatorView.tsx";
import { GoalsView } from "./components/GoalsView.tsx";
import { AboutView } from "./components/AboutView.tsx";
import { PrivacyView } from "./components/PrivacyView.tsx";
import { HelpView } from "./components/HelpView.tsx";
import { MaintenanceScreen } from "./components/MaintenanceScreen.tsx";
import { CreatorHubPage } from "./components/CreatorHubPage.tsx";
import { HolidayBanner } from "./components/HolidayThemes.tsx";
import { AssistantChat } from "./components/AssistantChat.tsx";
import {
  BrandDetailPage,
  CardDetailPage,
  EntryDetailPage,
  GoalDetailPage,
  PageLink,
} from "./components/DetailViews.tsx";
import {
  ProgramSyncModal,
  type SyncTargetProgram,
} from "./components/ProgramSyncModal.tsx";
import { LandingShowcaseView } from "./components/LandingShowcaseView.tsx";
import { FirstTimeOnboardingModal } from "./components/FirstTimeOnboardingModal.tsx";

type AppRoute =
  | { page: "ledger" }
  | { page: "cards" }
  | { page: "card"; slug: string }
  | { page: "brand"; slug: string }
  | { page: "entry"; txId: string }
  | { page: "calculator" }
  | { page: "goals" }
  | { page: "goal"; goalId: string }
  | { page: "help" }
  | { page: "creator" }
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
  if (head === "help" || head === "support") return { country, route: { page: "help" } };
  if (head === "creator" || head === "admin") return { country, route: { page: "creator" } };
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
    case "help":
      return `/${country}/help`;
    case "creator":
      return `/${country}/creator`;
    case "about":
      return `/${country}/about`;
    case "privacy":
      return `/${country}/privacy`;
  }
}

export function App() {
  const initialParsed = parseLocation(window.location.pathname);
  const initialSavedCountry = loadSavedCountryPreference();
  const initialCountry: CountryCode =
    initialParsed.country ??
    (isValidCountryCode(initialSavedCountry) ? initialSavedCountry : "sg");

  const [countryCode, setCountryCode] = useState<CountryCode>(initialCountry);
  const countryCodeRef = useRef<CountryCode>(initialCountry);
  const [route, setRoute] = useState<AppRoute>(initialParsed.route);
  const [routeLoading, setRouteLoading] = useState(false);

  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem("milepost_lang_v1") as LanguageCode | null;
      const cfg = COUNTRIES[initialCountry];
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
    if (initialParsed.country && initialParsed.country !== "global") {
      return COUNTRIES[initialParsed.country].currency;
    }
    const saved = loadGuestCurrency();
    if (saved) return saved;
    return COUNTRIES[initialCountry].currency;
  });
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => {
    if (isGuestWorkspaceCustomized()) {
      return loadGuestWorkspace() ?? createDemoWorkspace(initialCountry);
    }
    return createDemoWorkspace(initialCountry);
  });
  const [programLinks, setProgramLinks] = useState<ProgramAccountLink[]>(
    () => loadGuestProgramLinks()
  );
  const [syncTarget, setSyncTarget] = useState<SyncTargetProgram | null>(null);
  const [guestSandboxMode, setGuestSandboxMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem("milepost_guest_sandbox_v1") === "1";
    } catch {
      return false;
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [onboardingIsFirstTime, setOnboardingIsFirstTime] = useState(false);
  const [runtimePatches, setRuntimePatches] = useState<AiCodePatchItem[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [, setSyncing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("register");
  const [assistantOpenSignal, setAssistantOpenSignal] = useState(0);

  useEffect(() => {
    countryCodeRef.current = countryCode;
  }, [countryCode]);

  useEffect(() => {
    try {
      if (guestSandboxMode) {
        sessionStorage.setItem("milepost_guest_sandbox_v1", "1");
      } else {
        sessionStorage.removeItem("milepost_guest_sandbox_v1");
      }
    } catch {
      // Ignore
    }
  }, [guestSandboxMode]);

  // Close top-right Menu on outside click or Escape key
  useEffect(() => {
    if (!menuOpen) return;
    function handlePointerDown(e: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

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
      setMenuOpen(false);
      saveCountryPreference(nextCountry);

      if (!cfg.languages.includes(language)) {
        setLanguage(cfg.defaultLanguage);
        try {
          localStorage.setItem("milepost_lang_v1", cfg.defaultLanguage);
        } catch {
          // Ignore
        }
      }

      if (!user) {
        saveGuestCurrency(cfg.currency);
        if (!isGuestWorkspaceCustomized()) {
          saveGuestWorkspace(createDemoWorkspace(nextCountry));
        }
      }

      const nextRoute: AppRoute =
        route.page === "card" ||
        route.page === "brand" ||
        route.page === "entry" ||
        route.page === "goal"
          ? { page: "cards" }
          : route;

      const targetPath = buildRoutePath(nextCountry, nextRoute);
      const search = window.location.search || "";
      // Reload cleanly to the chosen geo-location URL so currency, language,
      // regional cards, holiday theme, and Best Card rankings load fresh for that country.
      window.location.assign(`${targetPath}${search}`);
    },
    [language, route, user]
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
      help: `Help Center — Milepost`,
      creator: `Creator Command Hub — Milepost`,
      about: `About — Milepost`,
      privacy: `Privacy Policy — Milepost`,
    };
    document.title = pageTitleMap[route.page];
  }, [route, countryConfig.name]);

  // Privacy-first anonymous WebApp visit beacon (Cloudflare D1 — skipped on Creator Hub)
  useEffect(() => {
    if (route.page === "creator") return;
    const currentPath = buildRoutePath(countryCode, route);
    void recordWebAppVisit(currentPath, countryCode);
  }, [countryCode, route]);

  // Safe conditional Google Ads & GA4 tag injection when enabled in Creator Hub
  useEffect(() => {
    if (!appSettings.adsEnabled) return;
    const validId = /^(AW|G)-[A-Z0-9]+$/i;
    const primaryId = validId.test(appSettings.googleAdsId.trim())
      ? appSettings.googleAdsId.trim()
      : validId.test(appSettings.ga4MeasurementId.trim())
        ? appSettings.ga4MeasurementId.trim()
        : "";
    if (!primaryId) return;

    const existing = document.getElementById("milepost-gtag-script");
    if (!existing) {
      const s = document.createElement("script");
      s.id = "milepost-gtag-script";
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(primaryId)}`;
      document.head.appendChild(s);
    }
    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
    };
    w.dataLayer = w.dataLayer || [];
    if (!w.gtag) {
      w.gtag = (...args: unknown[]) => {
        w.dataLayer?.push(args);
      };
      w.gtag("js", new Date());
    }
    if (validId.test(appSettings.googleAdsId.trim())) {
      w.gtag("config", appSettings.googleAdsId.trim());
    }
    if (validId.test(appSettings.ga4MeasurementId.trim())) {
      w.gtag("config", appSettings.ga4MeasurementId.trim(), { anonymize_ip: true });
    }
  }, [appSettings.adsEnabled, appSettings.googleAdsId, appSettings.ga4MeasurementId]);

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

  // Edge geolocation redirect on bare "/" (respects user's saved country preference first)
  useEffect(() => {
    const parsed = parseLocation(window.location.pathname);
    if (parsed.country) return;

    const savedPref = loadSavedCountryPreference();
    if (isValidCountryCode(savedPref)) {
      const cfg = COUNTRIES[savedPref];
      setCountryCode(savedPref);
      setLanguage((prev) => (cfg.languages.includes(prev) ? prev : cfg.defaultLanguage));
      if (!isGuestWorkspaceCustomized()) {
        setHomeCurrency(cfg.currency);
        setWorkspace(createDemoWorkspace(savedPref));
      }
      window.history.replaceState({}, "", `${buildRoutePath(savedPref, parsed.route)}${window.location.search}`);
      return;
    }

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
        if (!isGuestWorkspaceCustomized()) {
          setHomeCurrency(cfg.currency);
          setWorkspace(createDemoWorkspace(detected));
        }
        window.history.replaceState({}, "", `${buildRoutePath(detected, parsed.route)}${window.location.search}`);
      } catch {
        window.history.replaceState({}, "", `${buildRoutePath("global", parsed.route)}${window.location.search}`);
      }
    }
    void detectGeo();
    return () => {
      active = false;
    };
  }, []);

  // Load live creator settings, updatable card catalog & applied AI runtime patches
  const refreshCatalogAndSettings = useCallback(async () => {
    try {
      const [settings, merged, patches] = await Promise.all([
        fetchAppSettings(),
        fetchMergedCatalog(),
        fetchAppliedRuntimePatches(),
      ]);
      setAppSettings(settings);
      setCatalogCards(merged.cards);
      setCatalogPrograms(merged.programs);
      setRuntimePatches(patches);
    } catch {
      // Keep bundled defaults gracefully
    } finally {
      setSettingsLoaded(true);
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
          const [profile, remote, creatorFlag, links] = await Promise.all([
            ensureUserProfile(sessionUser),
            loadOrSeedWorkspace(sessionUser),
            checkIsCreator(),
            fetchProgramLinksRemote(),
          ]);
          if (!active) return;
          setUser(profile);
          setIsCreator(creatorFlag);
          setHomeCurrency(profile.homeCurrency);
          setWorkspace(remote);
          setProgramLinks(links);
          if (!profile.onboardingCompleted) {
            setOnboardingIsFirstTime(true);
            setOnboardingModalOpen(true);
          }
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
              const [profile, remote, creatorFlag, links] = await Promise.all([
                ensureUserProfile(signedInUser),
                loadOrSeedWorkspace(signedInUser),
                checkIsCreator(),
                fetchProgramLinksRemote(),
              ]);
              if (!active) return;
              setUser(profile);
              setIsCreator(creatorFlag);
              setHomeCurrency(profile.homeCurrency);
              setWorkspace(remote);
              setProgramLinks(links);
              if (!profile.onboardingCompleted) {
                setOnboardingIsFirstTime(true);
                setOnboardingModalOpen(true);
              }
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
        const activeCountry = countryCodeRef.current;
        const guest = isGuestWorkspaceCustomized()
          ? loadGuestWorkspace() ?? createDemoWorkspace(activeCountry)
          : createDemoWorkspace(activeCountry);
        setWorkspace(guest);
        setProgramLinks(loadGuestProgramLinks());
        setHomeCurrency(loadGuestCurrency() || COUNTRIES[activeCountry].currency);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady || user) return;
    saveGuestWorkspace(workspace);
    saveGuestCurrency(homeCurrency);
  }, [workspace, homeCurrency, user, authReady]);

  useEffect(() => {
    if (!authReady || user) return;
    saveGuestProgramLinks(programLinks);
  }, [programLinks, user, authReady]);

  const summary = useMemo(
    () => computePortfolio(workspace, homeCurrency),
    [workspace, homeCurrency]
  );

  // ---------- Unified Native Mobile Shell Mode (Apple / Android / HarmonyOS) ----------
  const isNativeShell = useMemo(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("nativeShell") === "1";
  }, []);

  useEffect(() => {
    if (!isNativeShell) return;
    document.body.classList.add("mp-native-shell");
    return () => document.body.classList.remove("mp-native-shell");
  }, [isNativeShell]);

  // ---------- Automated Zero-Password Sync Inbox Processor ----------
  const processPendingSyncInbox = useCallback(async (): Promise<number> => {
    if (!user) return 0;
    try {
      const items = await fetchPendingSyncInbox();
      if (!items.length) return 0;
      const appliedIds: number[] = [];

      for (const item of items) {
        const currentLink =
          programLinks.find(
            (l) =>
              l.programId === item.programId ||
              l.programName.toLowerCase() === item.programName.toLowerCase()
          ) ?? null;
        const walletProg =
          workspace.programs.find(
            (p) =>
              p.id === item.programId ||
              p.name.toLowerCase() === item.programName.toLowerCase()
          ) ?? null;
        const currentBal = currentLink?.syncedBalance ?? walletProg?.startingBalance ?? 0;
        const nextBalance =
          item.parsedBalance !== null
            ? item.parsedBalance
            : item.parsedDelta !== null
              ? Math.max(0, Math.round((currentBal + item.parsedDelta) * 100) / 100)
              : currentBal;

        await handleSaveProgramSync({
          programId: walletProg?.id || item.programId,
          programName: walletProg?.name || item.programName,
          memberIdMasked: item.memberIdMasked || currentLink?.memberIdMasked || "",
          tierStatus: item.tierStatus || currentLink?.tierStatus || "Member",
          syncedBalance: nextBalance,
          reconcileLedger: true,
          pointsExpiryDate: item.expiryDate || currentLink?.pointsExpiryDate || "",
          syncMethod: "webhook",
          portalUrl: currentLink?.portalUrl || "",
          note: item.summaryNote || `Live auto-sync (${item.sourceChannel})`,
        });
        appliedIds.push(item.id);
      }

      if (appliedIds.length > 0) {
        await acknowledgeSyncInbox(appliedIds);
        showToast(
          `Auto-synced ${appliedIds.length} loyalty balance update${appliedIds.length > 1 ? "s" : ""} live!`
        );
      }
      return appliedIds.length;
    } catch {
      return 0;
    }
  }, [user, programLinks, workspace.programs]);

  useEffect(() => {
    if (!user) return;
    void processPendingSyncInbox();
    const timer = window.setInterval(() => {
      void processPendingSyncInbox();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [user, processPendingSyncInbox]);

  // Expose Unified Native Bridge Hooks for Apple (WKWebView), Android (WebView) & HarmonyOS (ArkWeb)
  // Gives 100% parity with every single WebApp feature on Apple, Android & HarmonyOS!
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as unknown as Record<string, unknown>;
    w.MilepostNativeHooks = {
      switchView: (view: string) => {
        if (view === "overview") {
          setGuestSandboxMode(false);
          navigateHref(countryPrefix);
        } else if (view === "ledger" || view === "wallet" || view === "home") {
          setGuestSandboxMode(true);
          navigateHref(countryPrefix);
        } else if (view === "cards") {
          navigateHref(`${countryPrefix}/cards`);
        } else if (view === "calculator") {
          navigateHref(`${countryPrefix}/calculator`);
        } else if (view === "goals") {
          navigateHref(`${countryPrefix}/goals`);
        } else if (view === "privacy") {
          navigateHref(`${countryPrefix}/privacy`);
        } else if (view === "help") {
          navigateHref(`${countryPrefix}/help`);
        } else if (view === "about") {
          navigateHref(`${countryPrefix}/about`);
        } else if (view === "creator") {
          navigateHref(`${countryPrefix}/creator`);
        } else if (view === "sync") {
          const firstProg = workspace.programs[0];
          const fallbackPreset = catalogPrograms[0];
          setSyncTarget({
            programId: firstProg?.id || fallbackPreset?.presetId || "yuu-sg",
            presetId: fallbackPreset?.presetId || "yuu-sg",
            name: firstProg?.name || fallbackPreset?.name || "yuu Rewards Singapore",
            shortName: firstProg?.shortName || fallbackPreset?.shortName || "yuu Points",
            programType: firstProg?.programType || "travel",
            unitName: firstProg?.unitName || "points",
            currentTrackedEarned: 0,
            currentTotalBalance: firstProg
              ? summary.programMetricsMap[firstProg.id]?.totalCurrentBalance ?? firstProg.startingBalance
              : 0,
          });
        }
      },
      setCountry: (code: string) => {
        if (isValidCountryCode(code)) handleSwitchCountry(code as CountryCode);
      },
      setLanguage: (code: string) => {
        if (code in LANGUAGES) {
          handleSwitchLanguage(code as LanguageCode);
        }
      },
      openAuthModal: (mode: AuthModalMode = "login") => {
        setAuthModalMode(user ? "account" : mode);
        setAuthModalOpen(true);
      },
      openCardCustomizer: () => {
        setOnboardingIsFirstTime(false);
        setOnboardingModalOpen(true);
      },
      openAssistant: () => {
        setAssistantOpenSignal((n) => n + 1);
      },
      exportExcel: () => {
        if (!user) {
          setAuthModalMode("login");
          setAuthModalOpen(true);
          showToast("Sign in to export your saved portfolio to Excel (.xlsx).");
          return;
        }
        exportMilepostExcelWorkbook({
          user,
          countryCode,
          homeCurrency: user.homeCurrency || homeCurrency,
          workspace,
          summary,
        });
        showToast("Excel workbook (.xlsx) exported.");
      },
      triggerAutoSyncNow: () => processPendingSyncInbox(),
      getSnapshot: () => ({
        totalPoints: Math.round(summary.totalPointsAcrossPrograms),
        estimatedValue: Math.round(summary.totalEstimatedValue),
        homeCurrency,
        countryCode,
        language,
        isSignedIn: Boolean(user),
        isCreator,
        displayName: user?.displayName || "",
        linkedProgramsCount: programLinks.length,
        cardsCount: workspace.cards.length,
      }),
    };
  }, [countryPrefix, countryCode, language, workspace, catalogPrograms, summary, homeCurrency, user, isCreator, programLinks.length, processPendingSyncInbox, handleSwitchCountry, navigateHref]);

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
        showToast("Purchase saved to your account.");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Failed to save entry.");
      } finally {
        setSyncing(false);
      }
    } else {
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      cardCategory: getCardProductType(preset),
    });
  }

  async function handleSaveProgramSync(payload: {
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
  }) {
    const preset = catalogPrograms.find(
      (p) =>
        (payload.presetId && p.presetId === payload.presetId) ||
        p.presetId === payload.programId ||
        p.name.toLowerCase() === payload.programName.toLowerCase()
    );

    // Ensure a matching program exists in the user's wallet so synced balance shows live on dashboard
    let walletProg = workspace.programs.find(
      (p) =>
        p.id === payload.programId ||
        p.name.toLowerCase() === payload.programName.toLowerCase() ||
        (preset &&
          (p.shortName.toLowerCase() === preset.shortName.toLowerCase() ||
            p.name.toLowerCase() === preset.name.toLowerCase()))
    );

    const existedBefore = Boolean(walletProg);

    if (!walletProg) {
      if (preset) {
        walletProg = await handleAddProgram({
          name: preset.name,
          shortName: preset.shortName,
          programType: preset.programType,
          unitName: preset.unitName,
          startingBalance: payload.reconcileLedger ? payload.syncedBalance : 0,
          valuationCpp: preset.valuationCpp,
          transferPartners: preset.transferPartners,
          notes: preset.notes,
        });
      } else {
        walletProg = await handleAddProgram({
          name: payload.programName,
          shortName: payload.programName.slice(0, 18),
          programType: "travel",
          unitName: "points",
          startingBalance: payload.reconcileLedger ? payload.syncedBalance : 0,
          valuationCpp: 1.0,
          transferPartners: [],
          notes: "Synced loyalty account",
        });
      }
    }

    const effectiveProgramId = walletProg ? walletProg.id : payload.programId;
    const effectiveProgramName = walletProg ? walletProg.name : payload.programName;
    const existingLink =
      programLinks.find(
        (l) =>
          l.programId === effectiveProgramId ||
          l.programId === payload.programId ||
          (payload.presetId && l.programId === payload.presetId) ||
          l.programName.toLowerCase() === effectiveProgramName.toLowerCase()
      ) ?? null;

    // Only reconcile an ALREADY-existing wallet program (newly created ones already got startingBalance above!)
    if (existedBefore && walletProg && payload.reconcileLedger) {
      const pm = summary.programMetricsMap[walletProg.id];
      const trackedEarned = pm
        ? Math.max(0, pm.totalCurrentBalance - pm.startingBalance)
        : 0;
      const nextStarting = Math.max(
        0,
        Math.round((payload.syncedBalance - trackedEarned) * 100) / 100
      );
      await handleUpdateProgram(walletProg.id, {
        name: walletProg.name,
        shortName: walletProg.shortName,
        programType: walletProg.programType,
        unitName: walletProg.unitName,
        startingBalance: nextStarting,
        valuationCpp: walletProg.valuationCpp,
        transferPartners: walletProg.transferPartners,
        notes: walletProg.notes,
      });
    }

    if (user) {
      setSyncing(true);
      try {
        // If there was a stale link keyed by preset slug (e.g. "yuu-sg"), clean it up so no duplicates linger
        if (existingLink && existingLink.programId !== effectiveProgramId) {
          await deleteProgramLinkRemote(existingLink.programId).catch(() => {});
        }
        const saved = await upsertProgramLinkRemote({
          programId: effectiveProgramId,
          programName: effectiveProgramName,
          memberIdMasked: payload.memberIdMasked,
          tierStatus: payload.tierStatus,
          syncedBalance: payload.syncedBalance,
          pointsExpiryDate: payload.pointsExpiryDate,
          syncMethod: payload.syncMethod,
          portalUrl: payload.portalUrl,
          note: payload.note,
          previousBalance: existingLink?.syncedBalance ?? 0,
          existingHistory: existingLink?.syncHistory ?? [],
        });
        setProgramLinks((prev) => [
          saved,
          ...prev.filter(
            (l) =>
              l.programId !== saved.programId &&
              l.id !== saved.id &&
              l.programName.toLowerCase() !== saved.programName.toLowerCase()
          ),
        ]);
        showToast(`${walletProg ? walletProg.shortName : payload.programName} synced (${payload.syncedBalance.toLocaleString()}).`);
      } finally {
        setSyncing(false);
      }
    } else {
      const now = new Date().toISOString();
      const delta = payload.syncedBalance - (existingLink?.syncedBalance ?? 0);
      const localLink: ProgramAccountLink = {
        id: existingLink?.id || `link-${crypto.randomUUID()}`,
        programId: effectiveProgramId,
        programName: effectiveProgramName,
        memberIdMasked: payload.memberIdMasked,
        tierStatus: payload.tierStatus,
        syncedBalance: payload.syncedBalance,
        pointsExpiryDate: payload.pointsExpiryDate,
        syncMethod: payload.syncMethod,
        syncStatus: "synced",
        syncToken: existingLink?.syncToken || "",
        portalUrl: payload.portalUrl,
        lastSyncedAt: now,
        syncHistory: [
          {
            syncedAt: now,
            balance: payload.syncedBalance,
            delta,
            method: payload.syncMethod,
            note: payload.note,
          },
          ...(existingLink?.syncHistory ?? []),
        ].slice(0, 12),
        createdAt: existingLink?.createdAt || now,
        updatedAt: now,
      };
      setProgramLinks((prev) => [
        localLink,
        ...prev.filter(
          (l) =>
            l.programId !== effectiveProgramId &&
            l.id !== localLink.id &&
            l.programName.toLowerCase() !== localLink.programName.toLowerCase()
        ),
      ]);
      showToast(`${walletProg ? walletProg.shortName : payload.programName} synced (${payload.syncedBalance.toLocaleString()}).`);
    }
  }

  async function handleUnlinkProgram(programId: string) {
    const matching = programLinks.filter(
      (l) => l.programId === programId || l.id === programId
    );
    if (user) {
      setSyncing(true);
      try {
        await deleteProgramLinkRemote(programId);
        for (const m of matching) {
          if (m.programId !== programId) {
            await deleteProgramLinkRemote(m.programId).catch(() => {});
          }
        }
      } finally {
        setSyncing(false);
      }
    }
    setProgramLinks((prev) =>
      prev.filter((l) => l.programId !== programId && l.id !== programId)
    );
    showToast("Loyalty account link removed.");
  }

  async function handleCompleteOnboarding(result: {
    countryCode: CountryCode;
    homeCurrency: string;
    selectedPresets: CardPreset[];
    programStartingBalances: Record<string, number>;
  }) {
    setSyncing(true);
    try {
      const existingNames = new Set(workspace.cards.map((c) => c.name.toLowerCase()));
      const selectedNames = new Set(result.selectedPresets.map((c) => c.name.toLowerCase()));

      // If customizing an existing wallet (not first-time), remove unchecked catalog cards cleanly
      if (!onboardingIsFirstTime) {
        const toRemove = workspace.cards.filter(
          (c) =>
            catalogCards.some((p) => p.name.toLowerCase() === c.name.toLowerCase()) &&
            !selectedNames.has(c.name.toLowerCase())
        );
        for (const card of toRemove) {
          await handleDeleteCard(card.id);
        }
      }

      // Add newly selected cards with strictly 0 (or user-entered) starting balances
      const localPrograms = [...workspace.programs];
      for (const preset of result.selectedPresets) {
        if (existingNames.has(preset.name.toLowerCase())) continue;

        const presetProg = catalogPrograms.find(
          (p) => p.presetId === preset.defaultProgramPresetId
        );
        let matchedProg = localPrograms.find(
          (p) =>
            p.shortName.toLowerCase() === (presetProg?.shortName ?? "").toLowerCase() ||
            p.name.toLowerCase() === (presetProg?.name ?? "").toLowerCase()
        );

        if (!matchedProg && presetProg) {
          const startBal = result.programStartingBalances[presetProg.presetId] ?? 0;
          matchedProg = await handleAddProgram({
            name: presetProg.name,
            shortName: presetProg.shortName,
            programType: presetProg.programType,
            unitName: presetProg.unitName,
            startingBalance: startBal,
            valuationCpp: presetProg.valuationCpp,
            transferPartners: presetProg.transferPartners,
            notes: presetProg.notes,
          });
          localPrograms.push(matchedProg);
        }

        if (!matchedProg) continue;

        await handleAddCard({
          programId: matchedProg.id,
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
          cardCategory: getCardProductType(preset),
        });
      }

      setHomeCurrency(result.homeCurrency);
      saveCountryPreference(result.countryCode);
      if (result.countryCode !== countryCode) {
        setCountryCode(result.countryCode);
        window.history.replaceState(
          {},
          "",
          `${buildRoutePath(result.countryCode, route)}${window.location.search}`
        );
      }

      if (user) {
        await markOnboardingCompleted(result.homeCurrency);
        setUser((prev) =>
          prev
            ? { ...prev, homeCurrency: result.homeCurrency, onboardingCompleted: true }
            : prev
        );
      }

      setOnboardingModalOpen(false);
      setOnboardingIsFirstTime(false);
      showToast(
        result.selectedPresets.length > 0
          ? `Personal wallet saved (${result.selectedPresets.length} cards · starts clean at your chosen balance).`
          : "Personal wallet ready at 0 miles — add cards anytime!"
      );
    } finally {
      setSyncing(false);
    }
  }

  async function handleSkipOnboarding() {
    if (user && !user.onboardingCompleted) {
      try {
        await markOnboardingCompleted(homeCurrency);
        setUser((prev) => (prev ? { ...prev, onboardingCompleted: true } : prev));
      } catch {
        // Ignore non-fatal flag error
      }
    }
    setOnboardingModalOpen(false);
    setOnboardingIsFirstTime(false);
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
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
      markGuestWorkspaceCustomized();
      setWorkspace((prev) => ({
        ...prev,
        goals: prev.goals.filter((g) => g.id !== id),
      }));
    }
  }

  const NAV_ITEMS: {
    id: "ledger" | "cards" | "calculator" | "goals" | "help" | "about";
    href: string;
    label: string;
  }[] = [
    { id: "ledger", href: countryPrefix, label: strings.navLedger },
    { id: "cards", href: `${countryPrefix}/cards`, label: strings.navCards },
    { id: "calculator", href: `${countryPrefix}/calculator`, label: strings.navCalculator },
    { id: "goals", href: `${countryPrefix}/goals`, label: strings.navGoals },
    { id: "help", href: `${countryPrefix}/help`, label: strings.navHelp },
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

  // 1. Public Maintenance Mode Gate — only Creator accounts can discreetly access the live app
  if (
    settingsLoaded &&
    appSettings.maintenanceEnabled &&
    !isCreator &&
    route.page !== "creator"
  ) {
    return (
      <MaintenanceScreen
        settings={appSettings}
        onRefreshStatus={refreshCatalogAndSettings}
        onOpenDiscreetCreatorLogin={() => navigateHref(`${countryPrefix}/creator`)}
      />
    );
  }

  // 2. Suspended Account Guard (Non-Creator)
  if (user && user.accountStatus === "suspended" && !isCreator) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#171614] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFFFF] border border-[#E5DFD3] rounded-[8px] p-8 text-center space-y-4 shadow-sm">
          <BrandMark className="w-12 h-12 mx-auto" variant="badge" />
          <p className="mp-kicker text-[#8E3B3B]">Account Notice</p>
          <h1 className="font-editorial text-2xl text-[#171614]">
            Your account is currently paused
          </h1>
          <p className="text-xs text-[#5C5850] leading-relaxed">
            Access to this cloud account ({user.email}) has been temporarily suspended by an
            administrator. Please reach out to Chee Loong App Studios if you need help.
          </p>
          <button
            type="button"
            onClick={async () => {
              await supabase.auth.signOut();
              setUser(null);
              setIsCreator(false);
            }}
            className="mp-btn-secondary text-xs"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#171614]">
      {/* Creator-Only Live Maintenance Mode Preview Banner */}
      {appSettings.maintenanceEnabled && isCreator && (
        <div className="bg-[#C85A32] text-white text-xs py-2 px-5 flex flex-wrap items-center justify-center gap-3">
          <span className="font-semibold">
            Maintenance Mode Active ({appSettings.maintenanceSource}) — Public visitors see
            &ldquo;{appSettings.maintenanceTitle}&rdquo; · Only Creators can browse live.
          </span>
          <PageLink
            href={`${countryPrefix}/creator`}
            onNavigateHref={navigateHref}
            className="underline font-semibold"
          >
            Creator Hub
          </PageLink>
          <button
            type="button"
            onClick={async () => {
              const updated = await updateAppSettings({ maintenanceEnabled: false });
              setAppSettings(updated);
              showToast("Maintenance Mode turned OFF — public visitors restored.");
            }}
            className="px-2.5 py-0.5 bg-white text-[#171614] rounded-[3px] font-semibold cursor-pointer"
          >
            Turn Off Maintenance
          </button>
        </div>
      )}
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

      {/* Optional Creator Broadcast Banner + Applied Live AI Runtime Banners */}
      {appSettings.announcementBanner && (
        <div className="bg-[#171614] text-[#FAF7F2] text-xs py-2 px-5 text-center">
          {appSettings.announcementBanner}
        </div>
      )}
      {runtimePatches
        .filter((p) => p.patchType === "live_banner" && typeof p.livePayload?.text === "string" && p.livePayload.text)
        .map((p) => (
          <div
            key={p.id}
            style={{
              backgroundColor: String(p.livePayload.bgColor || "#1B6B5A"),
              color: String(p.livePayload.textColor || "#FFFFFF"),
            }}
            className="text-xs py-2 px-5 text-center font-medium"
          >
            {String(p.livePayload.text)}
          </div>
        ))}
      {runtimePatches
        .filter((p) => p.patchType === "live_css" && typeof p.livePayload?.css === "string" && p.livePayload.css)
        .map((p) => (
          <style key={p.id}>{String(p.livePayload.css)}</style>
        ))}

      {/* Tidy Editorial Masthead — Creator Studio, Logged-In Name & Unified Top-Right Menu */}
      <header className="mp-web-only-chrome sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#DDD5C7]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 sm:h-[74px] flex items-center justify-between gap-3">
          <PageLink
            href={countryPrefix}
            onNavigateHref={navigateHref}
            className="flex items-center group shrink-0"
          >
            <BrandLockup size="md" showTagline tagline={strings.tagline} />
          </PageLink>

          {/* Right Controls: Creator Studio + Logged-In Name (or Log In) + Top-Right Menu */}
          <div className="flex items-center gap-2 shrink-0" ref={menuContainerRef}>
            {isCreator && (
              <PageLink
                href={`${countryPrefix}/creator`}
                onNavigateHref={(href) => {
                  setMenuOpen(false);
                  navigateHref(href);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#11100E] hover:bg-[#B8471E] text-[#DFB878] hover:text-white rounded-[4px] text-xs font-bold transition cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                <span className="hidden sm:inline">{strings.creatorStudio}</span>
              </PageLink>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAuthModalMode("account");
                  setAuthModalOpen(true);
                }}
                aria-label="Open Profile & Settings"
                className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1.5 border border-[#CEC7B9] hover:border-[#11100E] bg-[#FFFFFF] rounded-[4px] transition cursor-pointer"
              >
                <span className="text-xs font-bold text-[#11100E] max-w-[120px] sm:max-w-[160px] truncate">
                  {user.displayName}
                </span>
                <span className="w-6 h-6 rounded-full bg-[#B8471E] text-[#FFFFFF] text-[11px] font-bold flex items-center justify-center shrink-0">
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setAuthModalMode("login");
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-[#11100E] hover:bg-[#B8471E] text-[#FAF7F2] rounded-[4px] transition cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                <span>Log In</span>
              </button>
            )}

            {/* Unified Top-Right Menu Trigger & Panel (All Pages + Country/Region + Language) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label="Open navigation menu"
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold border rounded-[4px] transition cursor-pointer whitespace-nowrap ${
                  menuOpen
                    ? "bg-[#11100E] border-[#11100E] text-[#FAF7F2]"
                    : "bg-[#FFFFFF] border-[#CEC7B9] hover:border-[#11100E] text-[#11100E]"
                }`}
              >
                {menuOpen ? (
                  <X className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                ) : (
                  <Menu className="w-4 h-4 shrink-0" strokeWidth={2.2} />
                )}
                <span>Menu</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Milepost Menu"
                  className="absolute right-0 top-[calc(100%+10px)] w-[300px] sm:w-[330px] max-w-[calc(100vw-2rem)] bg-[#FFFFFF] border border-[#CEC7B9] rounded-[10px] shadow-[0_20px_50px_rgba(17,16,14,0.18)] overflow-hidden z-50"
                >
                  {/* Navigation Links */}
                  <div className="px-4 py-2.5 bg-[#FAF7F2] border-b border-[#E5DFD3] flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-[0.14em] font-bold text-[#262420]">
                      Navigation
                    </p>
                    <span className="font-mono text-[11px] font-bold text-[#135A4B]">
                      {countryConfig.name} (/{countryCode})
                    </span>
                  </div>

                  <div className="py-1.5">
                    {!user && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setGuestSandboxMode(false);
                          navigateHref(countryPrefix);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-sm font-bold transition cursor-pointer flex items-center justify-between ${
                          route.page === "ledger" && !guestSandboxMode
                            ? "bg-[#FAF7F2] text-[#B8471E] border-l-[3px] border-[#B8471E]"
                            : "text-[#11100E] hover:bg-[#FAF7F2] hover:text-[#B8471E]"
                        }`}
                      >
                        <span>App Overview (Home)</span>
                      </button>
                    )}

                    {NAV_ITEMS.filter((item) => user || guestSandboxMode || item.id !== "ledger").map((item) => {
                      const active = activeNavKey === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            navigateHref(item.href);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm font-bold transition cursor-pointer flex items-center justify-between ${
                            active
                              ? "bg-[#FAF7F2] text-[#B8471E] border-l-[3px] border-[#B8471E]"
                              : "text-[#11100E] hover:bg-[#FAF7F2] hover:text-[#B8471E]"
                          }`}
                        >
                          <span>{item.label}</span>
                          {active && (
                            <span className="text-[11px] font-mono font-bold text-[#B8471E]">
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigateHref(`${countryPrefix}/privacy`);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-sm font-bold transition cursor-pointer flex items-center justify-between ${
                        route.page === "privacy"
                          ? "bg-[#FAF7F2] text-[#B8471E] border-l-[3px] border-[#B8471E]"
                          : "text-[#11100E] hover:bg-[#FAF7F2] hover:text-[#B8471E]"
                      }`}
                    >
                      <span>{strings.navPrivacy}</span>
                    </button>

                    {!user && !guestSandboxMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setGuestSandboxMode(true);
                          navigateHref(countryPrefix);
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm font-bold text-[#135A4B] hover:bg-[#E8F4F0] transition cursor-pointer"
                      >
                        Preview Interactive Sandbox →
                      </button>
                    )}

                    {isCreator && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          navigateHref(`${countryPrefix}/creator`);
                        }}
                        className={`w-full text-left px-4 py-2.5 text-sm font-bold transition cursor-pointer flex items-center gap-2 ${
                          route.page === "creator"
                            ? "bg-[#11100E] text-[#DFB878]"
                            : "text-[#9A560E] hover:bg-[#FBF1DF]"
                        }`}
                      >
                        <Crown className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>{strings.creatorStudio}</span>
                      </button>
                    )}
                  </div>

                  {/* Country / Region & Language Controls Inside Top-Right Menu */}
                  <div className="px-4 py-3.5 bg-[#FAF7F2] border-t border-[#E5DFD3] space-y-3">
                    <div>
                      <label
                        htmlFor="mp-menu-country"
                        className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#262420] mb-1.5"
                      >
                        <Globe2 className="w-3.5 h-3.5 text-[#B8471E]" strokeWidth={2} />
                        <span>Country / Region</span>
                      </label>
                      <select
                        id="mp-menu-country"
                        aria-label={strings.countryLabel}
                        value={countryCode}
                        onChange={(e) => handleSwitchCountry(e.target.value as CountryCode)}
                        className="w-full bg-[#FFFFFF] border border-[#CEC7B9] rounded-[5px] px-2.5 py-2 text-xs font-bold text-[#11100E] focus:outline-none focus:border-[#B8471E] cursor-pointer"
                      >
                        {COUNTRY_LIST.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name} ({c.currency} · /{c.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    {countryConfig.languages.length > 1 && (
                      <div>
                        <label
                          htmlFor="mp-menu-lang"
                          className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#262420] mb-1.5"
                        >
                          <Languages className="w-3.5 h-3.5 text-[#135A4B]" strokeWidth={2} />
                          <span>{strings.languageLabel}</span>
                        </label>
                        <select
                          id="mp-menu-lang"
                          aria-label={strings.languageLabel}
                          value={language}
                          onChange={(e) => {
                            handleSwitchLanguage(e.target.value as LanguageCode);
                            setMenuOpen(false);
                          }}
                          className="w-full bg-[#FFFFFF] border border-[#CEC7B9] rounded-[5px] px-2.5 py-2 text-xs font-bold text-[#11100E] focus:outline-none focus:border-[#135A4B] cursor-pointer"
                        >
                          {countryConfig.languages.map((code) => (
                            <option key={code} value={code}>
                              {LANGUAGES[code].nativeLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Account Actions Footer */}
                  <div className="px-4 py-3 border-t border-[#E5DFD3] bg-[#FFFFFF]">
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setAuthModalMode("account");
                          setAuthModalOpen(true);
                        }}
                        className="w-full mp-btn-secondary text-xs py-2 justify-center"
                      >
                        <UserCircle2 className="w-4 h-4 shrink-0" />
                        <span>Profile &amp; Settings ({user.displayName})</span>
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setAuthModalMode("login");
                            setAuthModalOpen(true);
                          }}
                          className="flex-1 mp-btn-secondary text-xs py-2 justify-center"
                        >
                          Log In
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            setAuthModalMode("register");
                            setAuthModalOpen(true);
                          }}
                          className="flex-1 mp-btn-accent text-xs py-2 justify-center"
                        >
                          Sign Up
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Friendly Guest Reminder Strip (only when inside Guest Sandbox or sub-pages) */}
      {authReady && !user && (guestSandboxMode || route.page !== "ledger") && route.page !== "about" && route.page !== "privacy" && (
        <div className="bg-[#F3EDE3] border-b border-[#E5DFD3]">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#3A3833]">
              <UserCircle2 className="w-3.5 h-3.5 text-[#B8471E] shrink-0" strokeWidth={2} />
              <span>
                {guestSandboxMode
                  ? "Previewing Guest Sandbox Demo. Sign up for a free account starting cleanly at 0 miles."
                  : strings.guestBanner}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {guestSandboxMode && (
                <button
                  type="button"
                  onClick={() => setGuestSandboxMode(false)}
                  className="text-xs text-[#5C5850] hover:text-[#171614] cursor-pointer"
                >
                  Back to Overview
                </button>
              )}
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
        </div>
      )}

      {/* Main Routed Page Canvas (transitions cleanly to every dedicated page) */}
      <main
        key={`${countryCode}-${JSON.stringify(route)}`}
        className={`flex-1 max-w-[1280px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-11 transition-opacity duration-150 ${
          routeLoading ? "opacity-40" : "opacity-100"
        }`}
      >
        {route.page === "ledger" && !user && !guestSandboxMode && (
          <LandingShowcaseView
            countryName={countryConfig.name}
            countryCode={countryCode}
            countryPrefix={countryPrefix}
            catalogCards={catalogCards}
            catalogPrograms={catalogPrograms}
            onOpenAuth={(mode) => {
              setAuthModalMode(mode);
              setAuthModalOpen(true);
            }}
            onEnterGuestDemo={() => setGuestSandboxMode(true)}
            onNavigateHref={navigateHref}
          />
        )}

        {route.page === "ledger" && (user || guestSandboxMode) && (
          <LedgerView
            workspace={workspace}
            summary={summary}
            homeCurrency={homeCurrency}
            countryName={countryConfig.name}
            countryPrefix={countryPrefix}
            catalogCards={catalogCards}
            catalogPrograms={catalogPrograms}
            programLinks={programLinks}
            strings={strings}
            onOpenProgramSync={(target) => setSyncTarget(target)}
            onOpenCardCustomizer={() => {
              setOnboardingIsFirstTime(false);
              setOnboardingModalOpen(true);
            }}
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
              programLinks={programLinks}
              onOpenProgramSync={(target) => setSyncTarget(target)}
              onOpenCardCustomizer={() => {
                setOnboardingIsFirstTime(false);
                setOnboardingModalOpen(true);
              }}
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
            programLinks={programLinks}
            onOpenProgramSync={(target) => setSyncTarget(target)}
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
              countryCode={countryCode}
              countryName={countryConfig.name}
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

        {route.page === "help" && (
          <HelpView
            user={user}
            countryCode={countryCode}
            countryPrefix={countryPrefix}
            settings={appSettings}
            onNavigateHref={navigateHref}
            onOpenAuth={(m) => {
              setAuthModalMode(m);
              setAuthModalOpen(true);
            }}
          />
        )}

        {route.page === "creator" && (
          <CreatorHubPage
            user={user}
            isCreator={isCreator}
            countryPrefix={countryPrefix}
            settings={appSettings}
            catalogPrograms={catalogPrograms}
            onNavigateHref={navigateHref}
            onSettingsUpdated={(updated) => {
              setAppSettings(updated);
              showToast("Creator settings updated live.");
            }}
            onCatalogUpdated={refreshCatalogAndSettings}
            onCreatorAuthenticated={(profile, adminOk, ws) => {
              setUser(profile);
              setIsCreator(adminOk);
              setHomeCurrency(profile.homeCurrency);
              setWorkspace(ws);
              if (adminOk) {
                showToast(`Welcome to Creator Command Hub, ${profile.displayName}.`);
              }
            }}
            onLogout={async () => {
              await supabase.auth.signOut();
              setUser(null);
              setIsCreator(false);
              showToast("Signed out.");
            }}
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

      {/* Clean Editorial Footer — Bottom-Left Country/Region + Bottom-Right Chee Loong App Studios */}
      <footer className="mp-web-only-chrome border-t border-[#DDD5C7] bg-[#FFFFFF] mt-16">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-9 pb-20 sm:pb-16 space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <PageLink
              href={countryPrefix}
              onNavigateHref={navigateHref}
              className="flex items-center gap-3 shrink-0"
            >
              <BrandMark className="w-7 h-7 text-[#11100E]" variant="outline" />
              <div>
                <span className="font-editorial text-base text-[#11100E] tracking-[0.14em] block leading-none">
                  MILEPOST
                </span>
                <span className="text-[11px] font-semibold text-[#3C3832] mt-1 block">
                  {strings.tagline}
                </span>
              </div>
            </PageLink>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-[#34312B]">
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
              <PageLink href={`${countryPrefix}/help`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
                {strings.navHelp}
              </PageLink>
              <PageLink href={`${countryPrefix}/about`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
                {strings.navAbout}
              </PageLink>
              <PageLink href={`${countryPrefix}/privacy`} onNavigateHref={navigateHref} className="hover:text-[#171614]">
                {strings.navPrivacy}
              </PageLink>
            </div>
          </div>

          {/* Dedicated Bottom Row: Bottom-Left Country/Region & Language · Bottom-Right Chee Loong App Studios */}
          <div className="pt-5 border-t border-[#EFECE5] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-[#FAF7F2] border border-[#CEC7B9] rounded-[5px] px-2.5 py-1.5">
                <Globe2 className="w-3.5 h-3.5 text-[#B8471E] mr-1.5 shrink-0" strokeWidth={2} />
                <select
                  aria-label="Footer Country / Region selector"
                  value={countryCode}
                  onChange={(e) => handleSwitchCountry(e.target.value as CountryCode)}
                  className="text-xs font-bold text-[#11100E] bg-transparent focus:outline-none cursor-pointer"
                >
                  {COUNTRY_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </select>
              </div>

              {countryConfig.languages.length > 1 && (
                <div className="inline-flex items-center bg-[#FAF7F2] border border-[#CEC7B9] rounded-[5px] px-2.5 py-1.5">
                  <Languages className="w-3.5 h-3.5 text-[#135A4B] mr-1.5 shrink-0" strokeWidth={2} />
                  <select
                    aria-label="Footer Language selector"
                    value={language}
                    onChange={(e) => handleSwitchLanguage(e.target.value as LanguageCode)}
                    className="text-xs font-bold text-[#11100E] bg-transparent focus:outline-none cursor-pointer"
                  >
                    {countryConfig.languages.map((code) => (
                      <option key={code} value={code}>
                        {LANGUAGES[code].nativeLabel}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <a
              href="https://chee-loong-studios.clappstudio.workers.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 text-xs font-bold text-[#11100E] hover:text-[#B8471E] transition group ml-auto"
            >
              <img
                src="/chee-loong-logo.png"
                alt="Chee Loong App Studios Logo"
                className="w-7 h-7 rounded-[6px] object-contain shrink-0 shadow-[0_2px_6px_rgba(23,22,20,0.12)] group-hover:scale-105 transition-transform"
              />
              <span>{strings.footerStudio}</span>
            </a>
          </div>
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
        externalOpenSignal={assistantOpenSignal}
      />

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#171614] text-[#FAF7F2] text-xs px-4 py-3 rounded-[4px] shadow-lg border border-[#2E2C28]">
          {toast}
        </div>
      )}

      {/* First-Time Account Setup & Interactive Card Picker (0-Mile Clean Start) */}
      <FirstTimeOnboardingModal
        open={onboardingModalOpen}
        displayName={user?.displayName ?? "Traveler"}
        initialCountry={countryCode}
        initialCurrency={homeCurrency}
        existingWalletCardNames={workspace.cards.map((c) => c.name)}
        catalogCards={catalogCards}
        catalogPrograms={catalogPrograms}
        isFirstTime={onboardingIsFirstTime}
        onComplete={handleCompleteOnboarding}
        onSkip={handleSkipOnboarding}
      />

      {/* Loyalty Account Link & Point Status Sync Modal */}
      <ProgramSyncModal
        open={syncTarget !== null}
        target={syncTarget}
        existingLink={
          syncTarget
            ? programLinks.find(
                (l) =>
                  l.programId === syncTarget.programId ||
                  (syncTarget.presetId && l.programId === syncTarget.presetId) ||
                  l.programName.toLowerCase() === syncTarget.name.toLowerCase()
              ) ?? null
            : null
        }
        isSignedIn={Boolean(user)}
        onClose={() => setSyncTarget(null)}
        onSyncInboxNow={processPendingSyncInbox}
        onSaveSync={handleSaveProgramSync}
        onUnlink={handleUnlinkProgram}
      />

      {/* Profile, Settings & Auth Sheet */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        user={user}
        homeCurrency={homeCurrency}
        countryCode={countryCode}
        language={language}
        currentWorkspace={workspace}
        summary={summary}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(authedUser, remoteWorkspace) => {
          setUser(authedUser);
          setGuestSandboxMode(false);
          setHomeCurrency(authedUser.homeCurrency);
          setWorkspace(remoteWorkspace);
          void checkIsCreator().then(setIsCreator);
          void fetchProgramLinksRemote().then(setProgramLinks);
          if (!authedUser.onboardingCompleted) {
            setOnboardingIsFirstTime(true);
            setOnboardingModalOpen(true);
            showToast(`Welcome, ${authedUser.displayName}! Pick your cards to begin at 0 miles.`);
          } else {
            showToast(`Welcome back, ${authedUser.displayName}. Your personal ledger is loaded.`);
          }
        }}
        onProfileUpdate={(updated) => {
          setUser(updated);
          setHomeCurrency(updated.homeCurrency);
        }}
        onSwitchCountry={handleSwitchCountry}
        onSwitchLanguage={handleSwitchLanguage}
        onOpenCardCustomizer={() => {
          setOnboardingIsFirstTime(false);
          setOnboardingModalOpen(true);
        }}
        onNavigateHref={navigateHref}
        onLogout={() => {
          setUser(null);
          setIsCreator(false);
          const guest = loadGuestWorkspace() ?? createDemoWorkspace(countryCode);
          setWorkspace(guest);
          setHomeCurrency(loadGuestCurrency() || COUNTRIES[countryCode].currency);
          showToast("Signed out.");
        }}
      />
    </div>
  );
}

export default App;
