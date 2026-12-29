import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Check,
  Code2,
  Copy,
  Crown,
  ExternalLink,
  Globe2,
  LifeBuoy,
  Lock,
  LogOut,
  Megaphone,
  Play,
  Plus,
  Power,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { COUNTRY_LIST, type CountryCode } from "../../shared/countries.ts";
import type { CardCategory, RoundingMode, UserProfile } from "../../shared/types.ts";
import type { CardPreset, ProgramPreset } from "../../shared/presets.ts";
import {
  addAdminEmail,
  applyAiPatchAction,
  checkIsCreator,
  deleteAiPatch,
  ensureUserProfile,
  fetchAdminEmails,
  fetchAdminUsers,
  fetchAllAiPatches,
  fetchAllSupportTickets,
  fetchCardRequests,
  fetchCreatorAnalytics,
  generateAiCodePatch,
  loadOrSeedWorkspace,
  publishCatalogCard,
  removeAdminEmail,
  runAiAutopilotSweep,
  updateAdminUser,
  updateAppSettings,
  updateCardRequestStatus,
  updateSupportTicket,
  type AdCampaignItem,
  type AdminUserRecord,
  type AiCodePatchItem,
  type CardRequestItem,
  type CreatorAnalyticsSummary,
  type GlobalAppSettings,
  type StoreLinksConfig,
  type SupportTicketItem,
} from "../lib/api.ts";
import { supabase } from "../lib/supabase.ts";
import { BrandMark } from "./BrandMark.tsx";
import { HOLIDAY_THEMES, HolidayMotifSvg } from "./HolidayThemes.tsx";
import { PageLink } from "./DetailViews.tsx";

type HubTab =
  | "maintenance"
  | "aicoder"
  | "growth"
  | "users"
  | "support"
  | "themes"
  | "catalog";

interface CreatorHubPageProps {
  user: UserProfile | null;
  isCreator: boolean;
  countryPrefix: string;
  settings: GlobalAppSettings;
  catalogPrograms: ProgramPreset[];
  onNavigateHref: (href: string) => void;
  onSettingsUpdated: (next: GlobalAppSettings) => void;
  onCatalogUpdated: () => Promise<void>;
  onCreatorAuthenticated: (
    profile: UserProfile,
    isAdmin: boolean,
    workspace: Awaited<ReturnType<typeof loadOrSeedWorkspace>>
  ) => void;
  onLogout: () => Promise<void>;
}

const THEME_OPTIONS: { id: string; label: string }[] = [
  { id: "auto", label: "Auto-Match Each User's Country & Calendar" },
  ...Object.values(HOLIDAY_THEMES)
    .filter((t) => t.id !== "none")
    .map((t) => ({ id: t.id, label: `Pin Globally: ${t.label}` })),
];

const MAINTENANCE_PRESETS: Array<{
  label: string;
  source: "manual" | "antigravity" | "google_ai";
  title: string;
  message: string;
  eta: string;
}> = [
  {
    label: "Standard — We Will Be Right Back",
    source: "manual",
    title: "We Will Be Right Back",
    message:
      "Milepost is currently undergoing scheduled maintenance to keep your global miles ledger fast and accurate. We will be back online shortly!",
    eta: "~15 minutes",
  },
  {
    label: "Antigravity AI Update Lock",
    source: "antigravity",
    title: "Upgrading Milepost Right Now",
    message:
      "Antigravity is deploying fresh improvements and new global card rates to Milepost. Public access is briefly paused so every update lands cleanly.",
    eta: "Back in a few minutes",
  },
  {
    label: "Google AI Update Lock",
    source: "google_ai",
    title: "Applying New Features & Enhancements",
    message:
      "Milepost is receiving an automated upgrade powered by Google AI & Chee Loong App Studios. Your cloud account and saved miles remain completely safe.",
    eta: "Back shortly",
  },
];

function GoogleGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function CreatorHubPage({
  user,
  isCreator,
  countryPrefix,
  settings,
  catalogPrograms,
  onNavigateHref,
  onSettingsUpdated,
  onCatalogUpdated,
  onCreatorAuthenticated,
  onLogout,
}: CreatorHubPageProps) {
  const [activeTab, setActiveTab] = useState<HubTab>("maintenance");

  // Creator Login form state
  const [loginEmail, setLoginEmail] = useState("jdkeloth@gmail.com");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState<string | null>(null);

  // Global feedback
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Maintenance state
  const [maintEnabled, setMaintEnabled] = useState(settings.maintenanceEnabled);
  const [maintTitle, setMaintTitle] = useState(settings.maintenanceTitle);
  const [maintMessage, setMaintMessage] = useState(settings.maintenanceMessage);
  const [maintEta, setMaintEta] = useState(settings.maintenanceEta);
  const [maintSource, setMaintSource] = useState<GlobalAppSettings["maintenanceSource"]>(
    settings.maintenanceSource
  );

  // Growth Hub: Google Ads, Visits & Store Links
  const [analytics, setAnalytics] = useState<CreatorAnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [adsEnabled, setAdsEnabled] = useState(settings.adsEnabled);
  const [googleAdsId, setGoogleAdsId] = useState(settings.googleAdsId);
  const [googleAdsLabel, setGoogleAdsLabel] = useState(settings.googleAdsConversionLabel);
  const [ga4Id, setGa4Id] = useState(settings.ga4MeasurementId);
  const [adCampaigns, setAdCampaigns] = useState<AdCampaignItem[]>(settings.adCampaigns);
  const [storeLinks, setStoreLinks] = useState<StoreLinksConfig>(settings.storeLinks);

  // New Campaign builder
  const [campName, setCampName] = useState("");
  const [campPath, setCampPath] = useState("/sg/cards");
  const [campSource, setCampSource] = useState("google");
  const [campMedium, setCampMedium] = useState("cpc");
  const [campSlug, setCampSlug] = useState("sg_miles_launch");

  // Admin User Management state
  const [adminUsers, setAdminUsers] = useState<AdminUserRecord[]>([]);
  const [adminEmails, setAdminEmails] = useState<Array<{ email: string; createdAt: string }>>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState<"all" | "active" | "suspended">("all");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [editingNotesVal, setEditingNotesVal] = useState("");

  // Support Tickets & Card Requests
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [ticketFilter, setTicketFilter] = useState<"all" | "open" | "replied" | "resolved">("all");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [requests, setRequests] = useState<CardRequestItem[]>([]);

  // Built-in AI WebApp Coder & Auto-Patcher
  const [aiPatches, setAiPatches] = useState<AiCodePatchItem[]>([]);
  const [aiAutopilot, setAiAutopilot] = useState(Boolean(settings.aiAutopilotEnabled));
  const [aiAutoAddCards, setAiAutoAddCards] = useState(Boolean(settings.aiCoderAutoAddCards ?? true));
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiAutoApply, setAiAutoApply] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [expandedPatchId, setExpandedPatchId] = useState<string | null>(null);

  // Holiday Themes & Banner
  const [holidayEnabled, setHolidayEnabled] = useState(settings.holidayThemesEnabled);
  const [themeMode, setThemeMode] = useState(settings.activeThemeMode);
  const [disabledCountries, setDisabledCountries] = useState<string[]>(settings.disabledCountries);
  const [announcement, setAnnouncement] = useState(settings.announcementBanner);

  // Live Catalog Publisher
  const [presetId, setPresetId] = useState("");
  const [cardName, setCardName] = useState("");
  const [issuer, setIssuer] = useState("");
  const [cardCountry, setCardCountry] = useState<CountryCode>("sg");
  const [cardCurrency, setCardCurrency] = useState("SGD");
  const [programPresetId, setProgramPresetId] = useState(
    catalogPrograms[0]?.presetId ?? "krisflyer"
  );
  const [blockSize, setBlockSize] = useState("1");
  const [roundingMode, setRoundingMode] = useState<RoundingMode>("floor");
  const [tagline, setTagline] = useState("");
  const [topCatLabel, setTopCatLabel] = useState("Dining & Travel");
  const [topCatRate, setTopCatRate] = useState("4.0");
  const [topCatCap, setTopCatCap] = useState("1000");
  const [baseRate, setBaseRate] = useState("1.2");

  useEffect(() => {
    setMaintEnabled(settings.maintenanceEnabled);
    setMaintTitle(settings.maintenanceTitle);
    setMaintMessage(settings.maintenanceMessage);
    setMaintEta(settings.maintenanceEta);
    setMaintSource(settings.maintenanceSource);
    setAdsEnabled(settings.adsEnabled);
    setGoogleAdsId(settings.googleAdsId);
    setGoogleAdsLabel(settings.googleAdsConversionLabel);
    setGa4Id(settings.ga4MeasurementId);
    setAdCampaigns(settings.adCampaigns);
    setStoreLinks(settings.storeLinks);
    setHolidayEnabled(settings.holidayThemesEnabled);
    setThemeMode(settings.activeThemeMode);
    setDisabledCountries(settings.disabledCountries);
    setAnnouncement(settings.announcementBanner);
    setAiAutopilot(Boolean(settings.aiAutopilotEnabled));
    setAiAutoAddCards(Boolean(settings.aiCoderAutoAddCards ?? true));
  }, [settings]);

  async function refreshHubData() {
    if (!isCreator) return;
    setAnalyticsLoading(true);
    try {
      const [stats, usersList, admins, ticketList, reqList, patchList] = await Promise.all([
        fetchCreatorAnalytics().catch(() => null),
        fetchAdminUsers().catch(() => []),
        fetchAdminEmails().catch(() => []),
        fetchAllSupportTickets().catch(() => []),
        fetchCardRequests().catch(() => []),
        fetchAllAiPatches().catch(() => []),
      ]);
      if (stats) setAnalytics(stats);
      setAdminUsers(usersList);
      setAdminEmails(admins);
      setTickets(ticketList);
      setRequests(reqList);
      setAiPatches(patchList);
    } finally {
      setAnalyticsLoading(false);
    }
  }

  useEffect(() => {
    if (isCreator) {
      void refreshHubData();
    }
  }, [isCreator]);

  function copyString(val: string, label: string) {
    void navigator.clipboard?.writeText(val);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  }

  // ---------- Dedicated Creator Login Handlers ----------
  async function handleCreatorOAuthSignIn(provider: "google" | "facebook" | "github") {
    setLoginBusy(true);
    setLoginErr(null);
    const label = provider === "facebook" ? "Meta" : provider === "github" ? "GitHub" : "Google";
    try {
      const redirectUrl = `${window.location.origin}${countryPrefix}/creator`;
      const options: {
        redirectTo: string;
        scopes?: string;
        queryParams?: Record<string, string>;
      } = { redirectTo: redirectUrl };
      if (provider === "google") {
        options.queryParams = { access_type: "offline", prompt: "select_account" };
      } else if (provider === "facebook") {
        options.scopes = "email,public_profile";
      } else {
        options.scopes = "read:user user:email";
      }
      const { error } = await supabase.auth.signInWithOAuth({ provider, options });
      if (error) throw error;
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : `${label} Sign-In failed.`);
      setLoginBusy(false);
    }
  }

  async function handleCreatorPasswordSignIn(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) throw error;
      if (data.user) {
        const [profile, adminOk, ws] = await Promise.all([
          ensureUserProfile(data.user),
          checkIsCreator(),
          loadOrSeedWorkspace(data.user),
        ]);
        onCreatorAuthenticated(profile, adminOk, ws);
        if (!adminOk) {
          setLoginErr(
            "Signed in, but this email is not listed in Milepost Creator Admins."
          );
        }
      }
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : "Invalid creator credentials.");
    } finally {
      setLoginBusy(false);
    }
  }

  // ---------- Creator Hub Save Actions ----------
  async function handleSaveMaintenance(override?: Partial<{
    enabled: boolean;
    title: string;
    message: string;
    eta: string;
    source: GlobalAppSettings["maintenanceSource"];
  }>) {
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    const nextEnabled = override?.enabled ?? maintEnabled;
    const nextTitle = (override?.title ?? maintTitle).trim() || "We Will Be Right Back";
    const nextMsg = (override?.message ?? maintMessage).trim();
    const nextEta = (override?.eta ?? maintEta).trim();
    const nextSource = override?.source ?? maintSource;

    try {
      const updated = await updateAppSettings({
        maintenanceEnabled: nextEnabled,
        maintenanceTitle: nextTitle,
        maintenanceMessage: nextMsg,
        maintenanceEta: nextEta,
        maintenanceSource: nextSource,
      });
      onSettingsUpdated(updated);
      setStatusMsg(
        nextEnabled
          ? `Maintenance Mode is NOW ON (${nextSource}). Public visitors see "${nextTitle}"; only Creator accounts can discreetly log in.`
          : "Maintenance Mode is OFF — Milepost is open to all visitors worldwide."
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not update Maintenance Mode.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveGrowthHub() {
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const updated = await updateAppSettings({
        adsEnabled,
        googleAdsId: googleAdsId.trim(),
        googleAdsConversionLabel: googleAdsLabel.trim(),
        ga4MeasurementId: ga4Id.trim(),
        adCampaigns,
        storeLinks,
      });
      onSettingsUpdated(updated);
      // Automatically ping Meridian Metrics so any newly live iOS/Android/HarmonyOS platforms register instantly!
      const { data: sess } = await supabase.auth.getSession();
      if (sess.session?.access_token) {
        void fetch("/api/admin/meridian/sync", {
          method: "POST",
          headers: { Authorization: `Bearer ${sess.session.access_token}` },
        }).catch(() => {});
      }
      setStatusMsg("Google Ads tags, campaigns, and App Store linkages saved live (and synced to Meridian Metrics).");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save Growth Hub settings.");
    } finally {
      setSaving(false);
    }
  }

  // ---------- Built-in AI WebApp Coder & Auto-Patcher Handlers ----------
  async function handleSaveAiAutopilotSettings(nextAutopilot: boolean, nextAutoCards: boolean) {
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const updated = await updateAppSettings({
        aiAutopilotEnabled: nextAutopilot,
        aiCoderAutoAddCards: nextAutoCards,
      });
      onSettingsUpdated(updated);
      setStatusMsg(
        nextAutopilot
          ? "AI WebApp Coder Autopilot enabled — pending card requests & safe patches can now auto-deploy."
          : "AI WebApp Coder set to Manual Review mode."
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not update AI Autopilot settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleGenerateAiPatch(
    customInstruction?: string,
    mode: "manual" | "automatic" | "card_request" = "manual",
    sourceRequestId?: string
  ) {
    const prompt = (customInstruction ?? aiInstruction).trim();
    if (!prompt) return;
    setAiBusy(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const res = await generateAiCodePatch({
        instruction: prompt,
        mode,
        sourceRequestId,
        autoApply: aiAutoApply,
      });
      if (!customInstruction) setAiInstruction("");
      await Promise.all([refreshHubData(), onCatalogUpdated()]);
      if (res.patch) setExpandedPatchId(res.patch.id);
      setStatusMsg(
        res.autoApplied
          ? `AI Coder built & applied "${res.patch?.title ?? "patch"}" LIVE across Milepost!`
          : `AI Coder generated draft patch "${res.patch?.title ?? "patch"}" — review the diff below.`
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "AI Coder failed to generate patch.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleRunAutopilotSweep() {
    setAiBusy(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const res = await runAiAutopilotSweep();
      await Promise.all([refreshHubData(), onCatalogUpdated()]);
      if (res.addedCards.length > 0) {
        setStatusMsg(
          `AI Autopilot automatically built & published ${res.addedCards.length} requested ${
            res.addedCards.length === 1 ? "card" : "cards"
          }: ${res.addedCards.map((c) => c.cardName).join(", ")}.`
        );
      } else if (res.processedCount === 0) {
        setStatusMsg("Autopilot sweep complete — no pending card requests waiting in queue.");
      } else {
        setStatusMsg(`Autopilot sweep checked ${res.processedCount} requests (${res.skippedCount} skipped).`);
      }
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Autopilot sweep failed.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handlePatchAction(patchId: string, action: "apply" | "rollback") {
    setAiBusy(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      await applyAiPatchAction(patchId, action);
      await Promise.all([refreshHubData(), onCatalogUpdated()]);
      setStatusMsg(action === "apply" ? "Patch applied live!" : "Patch rolled back cleanly.");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : `Could not ${action} patch.`);
    } finally {
      setAiBusy(false);
    }
  }

  async function handleDeleteAiPatch(patchId: string) {
    try {
      await deleteAiPatch(patchId);
      setAiPatches((prev) => prev.filter((p) => p.id !== patchId));
      await onCatalogUpdated();
      setStatusMsg("Patch removed from log.");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not delete patch.");
    }
  }

  function handleAddCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!campName.trim()) return;
    const item: AdCampaignItem = {
      id: crypto.randomUUID(),
      name: campName.trim(),
      targetPath: campPath.trim() || "/sg",
      utmSource: campSource.trim() || "google",
      utmMedium: campMedium.trim() || "cpc",
      utmCampaign:
        campSlug.trim() ||
        campName
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_"),
      status: "active",
    };
    setAdCampaigns((prev) => [item, ...prev]);
    setCampName("");
  }

  async function handleToggleUserStatus(rec: AdminUserRecord) {
    const nextStatus = rec.accountStatus === "suspended" ? "active" : "suspended";
    try {
      await updateAdminUser(rec.userId, { accountStatus: nextStatus });
      setAdminUsers((prev) =>
        prev.map((u) => (u.userId === rec.userId ? { ...u, accountStatus: nextStatus } : u))
      );
      setStatusMsg(
        `${rec.displayName} (${rec.email || rec.userId.slice(0, 8)}) is now ${nextStatus}.`
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not update user status.");
    }
  }

  async function handleSaveUserNotes(userId: string) {
    try {
      await updateAdminUser(userId, { adminNotes: editingNotesVal });
      setAdminUsers((prev) =>
        prev.map((u) => (u.userId === userId ? { ...u, adminNotes: editingNotesVal } : u))
      );
      setEditingNotesId(null);
      setStatusMsg("Admin note saved.");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save admin note.");
    }
  }

  async function handleAddAdmin(e: React.FormEvent) {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    setErrMsg(null);
    try {
      await addAdminEmail(newAdminEmail);
      setNewAdminEmail("");
      const refreshed = await fetchAdminEmails();
      setAdminEmails(refreshed);
      setStatusMsg("New Creator Admin added.");
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not add admin.");
    }
  }

  async function handleRemoveAdmin(email: string) {
    if (email.toLowerCase() === user?.email.toLowerCase()) {
      setErrMsg("You cannot remove your own active Creator account.");
      return;
    }
    try {
      await removeAdminEmail(email);
      setAdminEmails((prev) => prev.filter((a) => a.email !== email));
      setStatusMsg(`Removed ${email} from Creator Admins.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not remove admin.");
    }
  }

  async function handleUpdateTicket(
    t: SupportTicketItem,
    nextStatus: SupportTicketItem["status"]
  ) {
    const reply = (replyDrafts[t.id] ?? t.adminReply).trim();
    try {
      await updateSupportTicket(t.id, { status: nextStatus, adminReply: reply });
      setTickets((prev) =>
        prev.map((item) =>
          item.id === t.id ? { ...item, status: nextStatus, adminReply: reply } : item
        )
      );
      setStatusMsg(`Support ticket marked ${nextStatus}.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not update ticket.");
    }
  }

  async function handleSaveThemes() {
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const updated = await updateAppSettings({
        holidayThemesEnabled: holidayEnabled,
        activeThemeMode: themeMode,
        disabledCountries,
        announcementBanner: announcement.trim(),
      });
      onSettingsUpdated(updated);
      setStatusMsg(
        holidayEnabled
          ? "Holiday themes enabled across all users."
          : "Holiday themes disabled globally across all users."
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not save theme settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublishCard(e: React.FormEvent) {
    e.preventDefault();
    if (!cardName.trim() || !issuer.trim()) return;
    setSaving(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const slug =
        presetId.trim() ||
        `${cardCountry}-${cardName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")}`;
      const countryObj = COUNTRY_LIST.find((c) => c.code === cardCountry);
      const cats: CardCategory[] = [
        {
          key: "bonus_main",
          label: topCatLabel.trim() || "Bonus Category",
          groupTag: "dining",
          rate: parseFloat(topCatRate) || 3,
          deferredRate: 0,
          countsTowardUnlock: false,
          monthlyCapSpend: parseFloat(topCatCap) || undefined,
          baseRateAfterCap: parseFloat(baseRate) || 1,
        },
        {
          key: "general",
          label: "General Everyday Spend",
          groupTag: "general",
          rate: parseFloat(baseRate) || 1,
          deferredRate: 0,
          countsTowardUnlock: false,
        },
      ];

      const card: CardPreset = {
        presetId: slug,
        defaultProgramPresetId: programPresetId,
        name: cardName.trim(),
        issuer: issuer.trim(),
        countryCode: cardCountry,
        region: countryObj?.name || "Global",
        currency: cardCurrency.toUpperCase(),
        blockSize: parseFloat(blockSize) || 1,
        roundingMode,
        unlockEnabled: false,
        unlockLabel: "",
        unlockTarget: 0,
        unlockPeriod: "annual",
        unlockBonusType: "deferred_rate",
        unlockLumpSumPoints: 0,
        stackEnabled: true,
        stackName: "Shopping Portal / App",
        stackTransferNote: "",
        accentTone: "forest",
        tagline:
          tagline.trim() ||
          `${topCatRate}× ${topCatLabel} · ${baseRate}× everyday spend`,
        categories: cats,
      };
      await publishCatalogCard(card);
      await onCatalogUpdated();
      setPresetId("");
      setCardName("");
      setIssuer("");
      setTagline("");
      setStatusMsg(`Published "${card.name}" live to the global Milepost catalog.`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : "Could not publish card.");
    } finally {
      setSaving(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return adminUsers.filter((u) => {
      if (userStatusFilter !== "all" && u.accountStatus !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.homeCurrency.toLowerCase().includes(q) ||
        u.adminNotes.toLowerCase().includes(q)
      );
    });
  }, [adminUsers, userSearch, userStatusFilter]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => ticketFilter === "all" || t.status === ticketFilter);
  }, [tickets, ticketFilter]);

  const adminEmailSet = useMemo(
    () => new Set(adminEmails.map((a) => a.email.toLowerCase())),
    [adminEmails]
  );

  // =========================================================================
  // VIEW A: DEDICATED CREATOR LOGIN GATE (when not signed in as Creator)
  // =========================================================================
  if (!user || !isCreator) {
    return (
      <div className="max-w-md mx-auto py-8 sm:py-14 animate-page-enter">
        <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[8px] p-7 sm:p-9 shadow-[0_18px_50px_rgba(23,22,20,0.06)] space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/chee-loong-logo.png"
                alt="Chee Loong App Studios"
                className="w-10 h-10 rounded-[8px] object-contain shadow-xs"
              />
              <div>
                <p className="mp-kicker text-[#C85A32]">Chee Loong App Studios</p>
                <h1 className="font-editorial text-2xl text-[#171614] leading-tight">
                  Dedicated Creator Login
                </h1>
              </div>
            </div>
            <BrandMark className="w-9 h-9" variant="badge" />
          </div>

          <p className="text-xs text-[#5C5850] leading-relaxed">
            Private studio entrance for authorized Milepost creators to manage Maintenance
            Mode, Google Ads &amp; WebApp Visits, App Store linkages, User Accounts, Help
            Tickets, Holiday Themes, and the Live Card Catalog.
          </p>

          {settings.maintenanceEnabled && (
            <div className="p-3 rounded-[4px] bg-[#FBF2E3] border border-[#EBD2A7] text-xs text-[#8A4F0F] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Maintenance Mode is active publicly. Sign in with your Creator account to
                access Milepost discreetly.
              </span>
            </div>
          )}

          {user && !isCreator && (
            <div className="p-4 rounded-[4px] bg-[#F7EBEB] border border-[#E5C5C5] space-y-2.5 text-xs text-[#8E3B3B]">
              <p className="font-semibold">
                Signed in as {user.email}, which is not an authorized Creator Admin.
              </p>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFFFFF] border border-[#E5C5C5] rounded-[3px] text-[#8E3B3B] font-medium hover:bg-[#FAF7F2] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out &amp; switch account
              </button>
            </div>
          )}

          {loginErr && (
            <div className="p-3 rounded-[4px] bg-[#F7EBEB] border border-[#E5C5C5] text-xs text-[#8E3B3B]">
              {loginErr}
            </div>
          )}

          {!user && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={loginBusy}
                  onClick={() => void handleCreatorOAuthSignIn("google")}
                  className="w-full py-2.5 px-4 bg-[#171614] hover:bg-[#2C2A27] text-[#FAF7F2] rounded-[4px] text-xs font-medium inline-flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
                >
                  <GoogleGlyph />
                  <span>
                    {loginBusy
                      ? "Connecting…"
                      : "Sign in with Google (Creator)"}
                  </span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={loginBusy}
                    onClick={() => void handleCreatorOAuthSignIn("facebook")}
                    className="py-2 px-3 bg-[#FFFFFF] hover:bg-[#F2F7FF] border border-[#D5CEC0] hover:border-[#0866FF] text-[#171614] rounded-[4px] text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <span>Meta</span>
                  </button>
                  <button
                    type="button"
                    disabled={loginBusy}
                    onClick={() => void handleCreatorOAuthSignIn("github")}
                    className="py-2 px-3 bg-[#FFFFFF] hover:bg-[#F6F6F5] border border-[#D5CEC0] hover:border-[#171614] text-[#171614] rounded-[4px] text-xs font-medium inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <span>GitHub</span>
                  </button>
                </div>
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-[#E5DFD3]" />
                <span className="px-3 text-[10px] uppercase tracking-[0.16em] text-[#8B867C]">
                  Or Email &amp; Password
                </span>
                <div className="flex-1 border-t border-[#E5DFD3]" />
              </div>

              <form onSubmit={handleCreatorPasswordSignIn} className="space-y-3">
                <div>
                  <label className="mp-label">Creator Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="mp-input text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Password</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mp-input text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loginBusy}
                  className="mp-btn-accent w-full text-xs"
                >
                  <Crown className="w-3.5 h-3.5" />
                  {loginBusy ? "Verifying…" : "Enter Creator Command Hub"}
                </button>
              </form>
            </div>
          )}

          {!settings.maintenanceEnabled && (
            <div className="pt-3 border-t border-[#F1ECE3] text-center">
              <PageLink
                href={countryPrefix}
                onNavigateHref={onNavigateHref}
                className="text-xs text-[#5C5850] hover:text-[#171614] hover:underline"
              >
                ← Back to Milepost Ledger
              </PageLink>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: AUTHENTICATED CREATOR COMMAND HUB
  // =========================================================================
  const TABS: Array<{ id: HubTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: "maintenance",
      label: "Maintenance & AI Lock",
      icon: <Power className="w-3.5 h-3.5" />,
    },
    {
      id: "aicoder",
      label: "AI WebApp Coder",
      icon: <Bot className="w-3.5 h-3.5" />,
      badge: aiPatches.length || undefined,
    },
    {
      id: "growth",
      label: "Ads, Visits & Stores",
      icon: <BarChart3 className="w-3.5 h-3.5" />,
    },
    {
      id: "users",
      label: "User Management",
      icon: <Users className="w-3.5 h-3.5" />,
      badge: adminUsers.length || undefined,
    },
    {
      id: "support",
      label: "Help & Requests",
      icon: <LifeBuoy className="w-3.5 h-3.5" />,
      badge:
        tickets.filter((t) => t.status === "open").length +
          requests.filter((r) => r.status === "pending").length || undefined,
    },
    {
      id: "themes",
      label: "Holiday Themes",
      icon: <Sparkles className="w-3.5 h-3.5" />,
    },
    {
      id: "catalog",
      label: "Global Card Catalog",
      icon: <Globe2 className="w-3.5 h-3.5" />,
    },
  ];

  const maxDailyVisits = Math.max(
    1,
    ...(analytics?.dailySeries.map((d) => d.visits) ?? [1])
  );

  return (
    <div className="space-y-8 animate-page-enter">
      {/* Executive Creator Masthead */}
      <section className="bg-[#171614] text-[#FAF7F2] rounded-[8px] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-[0_14px_40px_rgba(23,22,20,0.14)]">
        <div className="flex items-start gap-4">
          <img
            src="/chee-loong-logo.png"
            alt="Chee Loong App Studios"
            className="w-12 h-12 rounded-[9px] object-contain shrink-0 border border-[#D8A25E]/40"
          />
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#DFB878] font-medium">
              Chee Loong App Studios · Verified Creator Hub
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-normal text-[#FAF7F2] mt-0.5">
              Milepost Command Center
            </h1>
            <p className="text-xs text-[#C6BFB3] mt-1">
              Signed in as <strong className="text-white">{user.email}</strong> ·{" "}
              {settings.maintenanceEnabled ? (
                <span className="text-[#F5C16C] font-semibold">
                  Maintenance Mode ACTIVE (Public Blocked)
                </span>
              ) : (
                <span className="text-[#6FD6A8] font-semibold">
                  Public WebApp Live Worldwide
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshHubData()}
            className="px-3.5 py-2 text-xs rounded-[4px] border border-white/20 text-[#FAF7F2] hover:bg-white/10 inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${analyticsLoading ? "animate-spin" : ""}`} />
            Refresh Live Data
          </button>
          <PageLink
            href={countryPrefix}
            onNavigateHref={onNavigateHref}
            className="px-3.5 py-2 text-xs rounded-[4px] bg-[#C85A32] hover:bg-[#B24C27] text-white font-medium transition"
          >
            Open Live Milepost →
          </PageLink>
        </div>
      </section>

      {/* Hub Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5DFD3] pb-3">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setStatusMsg(null);
                setErrMsg(null);
              }}
              className={`px-3.5 py-2 text-xs rounded-[4px] border inline-flex items-center gap-2 transition cursor-pointer ${
                active
                  ? "bg-[#171614] text-[#FAF7F2] border-[#171614] font-medium"
                  : "bg-[#FFFFFF] text-[#5C5850] border-[#E5DFD3] hover:border-[#171614]"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge !== undefined && t.badge > 0 && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                    active ? "bg-[#C85A32] text-white" : "bg-[#F3EDE3] text-[#171614]"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Feedback Alerts */}
      {statusMsg && (
        <div className="px-4 py-3 text-xs bg-[#E8F4F0] text-[#1B6B5A] border border-[#BDE0D4] rounded-[5px] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errMsg && (
        <div className="px-4 py-3 text-xs bg-[#F7EBEB] text-[#8E3B3B] border border-[#E5C5C5] rounded-[5px] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errMsg}</span>
        </div>
      )}

      {/* =====================================================================
          TAB 1: MAINTENANCE SWITCH & ANTIGRAVITY / GOOGLE AI UPDATE LOCK
         ===================================================================== */}
      {activeTab === "maintenance" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F1ECE3]">
              <div>
                <p className="mp-kicker text-[#C85A32]">Master Access Control</p>
                <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                  Public Maintenance Switch
                </h2>
                <p className="text-xs text-[#5C5850] mt-1">
                  When ON, public visitors see a calm friendly maintenance message while{" "}
                  <strong>only Creator accounts</strong> can discreetly log in and test the
                  app.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  const nextVal = !maintEnabled;
                  setMaintEnabled(nextVal);
                  void handleSaveMaintenance({ enabled: nextVal });
                }}
                className={`px-5 py-3 rounded-[5px] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 transition cursor-pointer shrink-0 ${
                  maintEnabled
                    ? "bg-[#C85A32] hover:bg-[#B24C27] text-white"
                    : "bg-[#1B6B5A] hover:bg-[#145446] text-white"
                }`}
              >
                <Power className="w-4 h-4" />
                {maintEnabled ? "Maintenance: ON" : "App Status: LIVE"}
              </button>
            </div>

            {/* One-Click Presets (Including Antigravity & Google AI Lock!) */}
            <div className="space-y-2.5">
              <p className="mp-label">Quick Friendly Message Presets</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {MAINTENANCE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setMaintSource(p.source);
                      setMaintTitle(p.title);
                      setMaintMessage(p.message);
                      setMaintEta(p.eta);
                    }}
                    className={`p-3 rounded-[4px] border text-left transition cursor-pointer ${
                      maintSource === p.source && maintTitle === p.title
                        ? "border-[#C85A32] bg-[#FDF6F0]"
                        : "border-[#E5DFD3] bg-[#FAF7F2] hover:border-[#171614]"
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-[#171614]">{p.label}</p>
                    <p className="text-[10px] text-[#66625B] mt-1 line-clamp-2">
                      {p.title}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Friendly Message Form */}
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="mp-label">Headline Shown to Visitors</label>
                  <input
                    type="text"
                    value={maintTitle}
                    onChange={(e) => setMaintTitle(e.target.value)}
                    placeholder="We Will Be Right Back"
                    className="mp-input text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Update Source Tag</label>
                  <select
                    value={maintSource}
                    onChange={(e) =>
                      setMaintSource(
                        e.target.value as GlobalAppSettings["maintenanceSource"]
                      )
                    }
                    className="mp-input text-xs"
                  >
                    <option value="manual">Manual Creator Maintenance</option>
                    <option value="antigravity">Antigravity App Update</option>
                    <option value="google_ai">Google AI App Update</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mp-label">Friendly Update Message</label>
                <textarea
                  rows={3}
                  value={maintMessage}
                  onChange={(e) => setMaintMessage(e.target.value)}
                  className="mp-input text-xs"
                />
              </div>

              <div>
                <label className="mp-label">Optional Estimated Return (ETA)</label>
                <input
                  type="text"
                  value={maintEta}
                  onChange={(e) => setMaintEta(e.target.value)}
                  placeholder="e.g. Back in ~10 minutes, or leave blank"
                  className="mp-input text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveMaintenance()}
                  className="mp-btn-accent text-xs"
                >
                  {saving ? "Saving…" : "Save Maintenance Settings"}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    setMaintEnabled(true);
                    setMaintSource("antigravity");
                    setMaintTitle("Upgrading Milepost Right Now");
                    setMaintMessage(
                      "Antigravity is deploying fresh improvements and new global card rates to Milepost. We will be right back!"
                    );
                    void handleSaveMaintenance({
                      enabled: true,
                      source: "antigravity",
                      title: "Upgrading Milepost Right Now",
                      message:
                        "Antigravity is deploying fresh improvements and new global card rates to Milepost. We will be right back!",
                    });
                  }}
                  className="mp-btn-secondary text-xs"
                >
                  Activate Antigravity Lock Now
                </button>
              </div>
            </div>
          </div>

          {/* Right: Discreet Creator Bypass & AI Single-Switch Docs */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#1B6B5A]">
                <ShieldCheck className="w-4.5 h-4.5" />
                <h3 className="font-editorial text-xl text-[#171614]">
                  Discreet Creator Access During Maintenance
                </h3>
              </div>
              <p className="text-xs text-[#5C5850] leading-relaxed">
                Public visitors only see the calm <em>We Will Be Right Back</em> screen —
                no admin login buttons are advertised. As Creator, you can enter discreetly
                in three ways:
              </p>
              <ul className="text-xs text-[#3A3833] space-y-1.5 list-disc pl-4">
                <li>
                  Navigate directly to{" "}
                  <code className="font-mono bg-[#FAF7F2] px-1.5 py-0.5 rounded">
                    /creator
                  </code>{" "}
                  (or{" "}
                  <code className="font-mono bg-[#FAF7F2] px-1.5 py-0.5 rounded">
                    /sg/creator
                  </code>
                  )
                </li>
                <li>
                  Click the <strong>Chee Loong App Studios logo</strong> at the bottom right
                  of the maintenance page
                </li>
                <li>
                  Press{" "}
                  <kbd className="font-mono bg-[#FAF7F2] border border-[#D5CEC0] px-1.5 py-0.5 rounded text-[11px]">
                    Shift + C
                  </kbd>{" "}
                  on the maintenance screen
                </li>
              </ul>
            </div>

            <div className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-6 space-y-3">
              <p className="mp-kicker text-[#C85A32]">
                Antigravity &amp; Google AI One-Switch Lock
              </p>
              <h3 className="font-editorial text-xl text-[#171614]">
                Built-In AI Update Automation
              </h3>
              <p className="text-xs text-[#5C5850] leading-relaxed">
                Whenever Antigravity or Google AI updates Milepost, it can flip the single
                global Maintenance Switch in Supabase (`milepost_app_settings`) before
                deploying and turn it right back off once verified:
              </p>
              <div className="bg-[#171614] text-[#DFB878] p-3.5 rounded-[4px] font-mono text-[11px] overflow-x-auto space-y-1">
                <div>-- Turn ON during Antigravity / Google AI update:</div>
                <div className="text-[#FAF7F2]">
                  UPDATE public.milepost_app_settings SET maintenance_enabled = true,
                  maintenance_source = &apos;antigravity&apos; WHERE id = &apos;global&apos;;
                </div>
                <div className="pt-1">-- Turn OFF when update is live:</div>
                <div className="text-[#6FD6A8]">
                  UPDATE public.milepost_app_settings SET maintenance_enabled = false WHERE
                  id = &apos;global&apos;;
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyString(
                    "UPDATE public.milepost_app_settings SET maintenance_enabled = true, maintenance_source = 'antigravity', maintenance_title = 'We Will Be Right Back' WHERE id = 'global';",
                    "sql"
                  )
                }
                className="mp-btn-secondary text-xs py-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedText === "sql" ? "Copied SQL Switch!" : "Copy AI Lock SQL"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: GROWTH HUB — GOOGLE ADS, WEBAPP VISITS & APP STORE LINKAGES
         ===================================================================== */}
      {activeTab === "growth" && (
        <div className="space-y-8">
          {/* A. Live Cloudflare Edge WebApp Visits */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="mp-kicker text-[#1B6B5A]">Cloudflare D1 Edge Telemetry</p>
                <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                  WebApp Visits &amp; Traffic Insights
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[#66625B] bg-[#FAF7F2] border border-[#E5DFD3] px-3 py-1 rounded-full">
                Privacy-First · Zero Cookies · Zero IP Storage
              </span>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Visits", val: analytics?.totalVisits ?? 0, accent: "text-[#171614]" },
                { label: "Last 24 Hours", val: analytics?.last24h ?? 0, accent: "text-[#C85A32]" },
                { label: "Last 7 Days", val: analytics?.last7d ?? 0, accent: "text-[#1B6B5A]" },
                { label: "Last 30 Days", val: analytics?.last30d ?? 0, accent: "text-[#24476B]" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="p-4 rounded-[5px] bg-[#FAF7F2] border border-[#E5DFD3]"
                >
                  <p className="mp-kicker">{stat.label}</p>
                  <p className={`font-mono text-2xl font-semibold mt-1 tabular-nums ${stat.accent}`}>
                    {stat.val.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {/* 14-Day Daily Bar Chart */}
            <div className="space-y-2">
              <p className="mp-label">Daily Visits (Last 14 Days)</p>
              {analytics && analytics.dailySeries.length > 0 ? (
                <div className="h-36 flex items-end gap-2 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] p-4">
                  {analytics.dailySeries.map((day) => {
                    const pct = Math.max(8, Math.round((day.visits / maxDailyVisits) * 100));
                    return (
                      <div
                        key={day.date}
                        className="flex-1 flex flex-col items-center justify-end gap-1 h-full"
                        title={`${day.date}: ${day.visits} visits`}
                      >
                        <span className="font-mono text-[10px] text-[#5C5850]">
                          {day.visits}
                        </span>
                        <div
                          style={{ height: `${pct}%` }}
                          className="w-full max-w-[32px] bg-[#1B6B5A] rounded-t-[3px] transition-all"
                        />
                        <span className="font-mono text-[9px] text-[#8B867C]">
                          {day.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#8B867C] bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] p-5">
                  Visits are being recorded automatically as users browse Milepost. Click
                  &ldquo;Refresh Live Data&rdquo; after browsing pages to inspect real-time
                  counts.
                </p>
              )}
            </div>

            {/* Breakdown Grid: Countries, Pages, Devices & UTM Campaigns */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="border border-[#E5DFD3] rounded-[5px] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#171614]">Top Countries</p>
                {(analytics?.topCountries ?? []).length === 0 ? (
                  <p className="text-xs text-[#8B867C]">No country visits yet.</p>
                ) : (
                  analytics?.topCountries.map((row) => (
                    <div
                      key={row.country}
                      className="flex items-center justify-between text-xs"
                    >
                      <span className="font-mono text-[#171614]">{row.country}</span>
                      <span className="font-mono text-[#1B6B5A] font-medium">
                        {row.visits}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="border border-[#E5DFD3] rounded-[5px] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#171614]">Top Pages</p>
                {(analytics?.topPages ?? []).length === 0 ? (
                  <p className="text-xs text-[#8B867C]">No page views recorded yet.</p>
                ) : (
                  analytics?.topPages.slice(0, 8).map((row) => (
                    <div
                      key={row.path}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono text-[#5C5850] truncate">{row.path}</span>
                      <span className="font-mono text-[#171614] font-medium shrink-0">
                        {row.visits}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div className="border border-[#E5DFD3] rounded-[5px] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-[#171614]">
                  Devices &amp; Ad Campaigns (UTM)
                </p>
                <div className="flex flex-wrap gap-2 pb-2 border-b border-[#F1ECE3]">
                  {(analytics?.devices ?? []).map((d) => (
                    <span
                      key={d.device}
                      className="text-[11px] font-mono bg-[#FAF7F2] border border-[#E5DFD3] px-2.5 py-1 rounded-[3px]"
                    >
                      {d.device}: <strong>{d.visits}</strong>
                    </span>
                  ))}
                </div>
                {(analytics?.utmCampaigns ?? []).length === 0 ? (
                  <p className="text-xs text-[#8B867C]">
                    No UTM ad clicks yet — generate tracked Google Ads URLs below.
                  </p>
                ) : (
                  analytics?.utmCampaigns.map((u, idx) => (
                    <div key={idx} className="flex justify-between text-xs gap-2">
                      <span className="truncate text-[#24476B] font-mono">
                        {u.source}/{u.campaign || u.medium}
                      </span>
                      <span className="font-mono font-semibold">{u.visits}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* B. Google Ads & GA4 Tag Hub + UTM Campaign Generator */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-7">
            <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Megaphone className="w-5 h-5 text-[#C85A32]" />
                  <div>
                    <p className="mp-kicker text-[#C85A32]">Google Ads &amp; GA4</p>
                    <h2 className="font-editorial text-2xl text-[#171614]">
                      Ad Conversion &amp; Analytics Tags
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdsEnabled((v) => !v)}
                  className={`px-3 py-1.5 rounded-[4px] text-[11px] font-semibold uppercase tracking-wider cursor-pointer ${
                    adsEnabled
                      ? "bg-[#1B6B5A] text-white"
                      : "bg-[#FAF7F2] text-[#5C5850] border border-[#D5CEC0]"
                  }`}
                >
                  {adsEnabled ? "Tags Active" : "Tags Off"}
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="mp-label">Google Ads Conversion ID</label>
                  <input
                    type="text"
                    value={googleAdsId}
                    onChange={(e) => setGoogleAdsId(e.target.value)}
                    placeholder="e.g. AW-123456789"
                    className="mp-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Google Ads Conversion Label (Optional)</label>
                  <input
                    type="text"
                    value={googleAdsLabel}
                    onChange={(e) => setGoogleAdsLabel(e.target.value)}
                    placeholder="e.g. AbCdEfGhIjK"
                    className="mp-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mp-label">Google Analytics 4 Measurement ID</label>
                  <input
                    type="text"
                    value={ga4Id}
                    onChange={(e) => setGa4Id(e.target.value)}
                    placeholder="e.g. G-XXXXXXXXXX"
                    className="mp-input font-mono text-xs"
                  />
                </div>
              </div>

              {/* UTM Link Builder */}
              <form
                onSubmit={handleAddCampaign}
                className="pt-4 border-t border-[#F1ECE3] space-y-3"
              >
                <p className="text-xs font-semibold text-[#171614]">
                  Save a Google Ads Tracked Landing URL
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Campaign Label (e.g. SG yuu Promo)"
                    value={campName}
                    onChange={(e) => setCampName(e.target.value)}
                    className="mp-input text-xs py-2"
                  />
                  <select
                    value={campPath}
                    onChange={(e) => setCampPath(e.target.value)}
                    className="mp-input text-xs py-2"
                  >
                    <option value="/sg">Singapore Ledger (/sg)</option>
                    <option value="/sg/cards">Singapore Cards (/sg/cards)</option>
                    <option value="/au/cards">Australia Cards (/au/cards)</option>
                    <option value="/sg/calculator">Best Card Calculator</option>
                    <option value="/sg/help">Help Center (/sg/help)</option>
                  </select>
                  <input
                    type="text"
                    placeholder="utm_source (google)"
                    value={campSource}
                    onChange={(e) => setCampSource(e.target.value)}
                    className="mp-input text-xs font-mono py-2"
                  />
                  <input
                    type="text"
                    placeholder="utm_medium (cpc)"
                    value={campMedium}
                    onChange={(e) => setCampMedium(e.target.value)}
                    className="mp-input text-xs font-mono py-2"
                  />
                  <input
                    type="text"
                    placeholder="utm_campaign slug"
                    value={campSlug}
                    onChange={(e) => setCampSlug(e.target.value)}
                    className="mp-input text-xs font-mono py-2 col-span-2"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button type="submit" className="mp-btn-secondary text-xs py-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    Add Campaign Link
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveGrowthHub()}
                    className="mp-btn-accent text-xs py-1.5"
                  >
                    {saving ? "Saving…" : "Save Ads & Store Hub"}
                  </button>
                </div>
              </form>

              {adCampaigns.length > 0 && (
                <div className="space-y-2 pt-2">
                  {adCampaigns.map((c) => {
                    const fullUrl = `https://milepost.clappstudio.workers.dev${c.targetPath}?utm_source=${encodeURIComponent(c.utmSource)}&utm_medium=${encodeURIComponent(c.utmMedium)}&utm_campaign=${encodeURIComponent(c.utmCampaign)}`;
                    return (
                      <div
                        key={c.id}
                        className="p-3 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#171614] truncate">
                            {c.name}
                          </p>
                          <p className="text-[10px] font-mono text-[#5C5850] truncate">
                            {fullUrl}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyString(fullUrl, c.id)}
                            className="p-1.5 rounded bg-white border border-[#E5DFD3] hover:border-[#171614] text-xs cursor-pointer"
                            title="Copy Google Ads Final URL"
                          >
                            {copiedText === c.id ? (
                              <Check className="w-3.5 h-3.5 text-[#1B6B5A]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-[#5C5850]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAdCampaigns((prev) => prev.filter((x) => x.id !== c.id))
                            }
                            className="p-1.5 rounded bg-white border border-[#E5DFD3] hover:border-[#8E3B3B] text-[#8B867C] hover:text-[#8E3B3B] cursor-pointer"
                            title="Remove campaign"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* C. App Store & Ecosystem Linkages Hub */}
            <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#1B6B5A]" />
                  <div>
                    <p className="mp-kicker text-[#1B6B5A]">App Store Linkages</p>
                    <h2 className="font-editorial text-2xl text-[#171614]">
                      Stores, Platforms &amp; Ecosystem URLs
                    </h2>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-[#5C5850] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={storeLinks.showPublicBadges}
                    onChange={(e) =>
                      setStoreLinks((prev) => ({
                        ...prev,
                        showPublicBadges: e.target.checked,
                      }))
                    }
                  />
                  Show on Help Page
                </label>
              </div>

              <div className="space-y-3.5">
                {/* Apple App Store */}
                <div className="grid grid-cols-12 gap-2.5 items-end">
                  <div className="col-span-8">
                    <label className="mp-label">Apple App Store URL (iOS / Mac)</label>
                    <input
                      type="url"
                      value={storeLinks.appleUrl}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({ ...prev, appleUrl: e.target.value }))
                      }
                      placeholder="https://apps.apple.com/app/..."
                      className="mp-input text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="mp-label">Status</label>
                    <select
                      value={storeLinks.appleStatus}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({
                          ...prev,
                          appleStatus: e.target.value as StoreLinksConfig["appleStatus"],
                        }))
                      }
                      className="mp-input text-xs"
                    >
                      <option value="live">Live</option>
                      <option value="testflight">TestFlight</option>
                      <option value="coming_soon">Coming Soon</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>

                {/* Google Play */}
                <div className="grid grid-cols-12 gap-2.5 items-end">
                  <div className="col-span-8">
                    <label className="mp-label">Google Play Store URL (Android)</label>
                    <input
                      type="url"
                      value={storeLinks.googlePlayUrl}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({
                          ...prev,
                          googlePlayUrl: e.target.value,
                        }))
                      }
                      placeholder="https://play.google.com/store/apps/details?id=..."
                      className="mp-input text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="mp-label">Status</label>
                    <select
                      value={storeLinks.googlePlayStatus}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({
                          ...prev,
                          googlePlayStatus: e.target
                            .value as StoreLinksConfig["googlePlayStatus"],
                        }))
                      }
                      className="mp-input text-xs"
                    >
                      <option value="live">Live</option>
                      <option value="beta">Beta</option>
                      <option value="coming_soon">Coming Soon</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>

                {/* Huawei AppGallery */}
                <div className="grid grid-cols-12 gap-2.5 items-end">
                  <div className="col-span-8">
                    <label className="mp-label">Huawei AppGallery URL (HarmonyOS)</label>
                    <input
                      type="url"
                      value={storeLinks.huaweiUrl}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({ ...prev, huaweiUrl: e.target.value }))
                      }
                      placeholder="https://appgallery.huawei.com/app/..."
                      className="mp-input text-xs font-mono"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="mp-label">Status</label>
                    <select
                      value={storeLinks.huaweiStatus}
                      onChange={(e) =>
                        setStoreLinks((prev) => ({
                          ...prev,
                          huaweiStatus: e.target.value as StoreLinksConfig["huaweiStatus"],
                        }))
                      }
                      className="mp-input text-xs"
                    >
                      <option value="live">Live</option>
                      <option value="coming_soon">Coming Soon</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>

                {/* Linked Studio & GitHub URLs */}
                <div className="pt-3 border-t border-[#F1ECE3] grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <a
                    href={storeLinks.studioUrl || "https://chee-loong-studios.clappstudio.workers.dev"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] hover:border-[#171614] flex items-center justify-between"
                  >
                    <span className="font-medium">Chee Loong App Studios</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8B867C]" />
                  </a>
                  <a
                    href={storeLinks.githubUrl || "https://github.com/jdkeloth/milepost"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] hover:border-[#171614] flex items-center justify-between"
                  >
                    <span className="font-medium">GitHub · jdkeloth/milepost</span>
                    <ExternalLink className="w-3.5 h-3.5 text-[#8B867C]" />
                  </a>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveGrowthHub()}
                className="mp-btn-accent w-full text-xs"
              >
                {saving ? "Saving…" : "Save Google Ads & App Store Linkages"}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 3: ADMINISTRATOR USER MANAGEMENT BASE
         ===================================================================== */}
      {activeTab === "users" && (
        <div className="space-y-7">
          {/* Registered Accounts Table */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="mp-kicker text-[#24476B]">Administrator User Base</p>
                <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                  Registered Cloud Accounts ({adminUsers.length})
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#8B867C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, currency…"
                    style={{ paddingLeft: "2rem" }}
                    className="mp-input py-1.5 text-xs w-56"
                  />
                </div>
                <select
                  value={userStatusFilter}
                  onChange={(e) =>
                    setUserStatusFilter(
                      e.target.value as "all" | "active" | "suspended"
                    )
                  }
                  className="mp-input py-1.5 text-xs w-32"
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <p className="text-xs text-[#8B867C] py-8 text-center">
                No matching user accounts yet. When users sign up with Google or Email, they
                appear here automatically.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E5DFD3] bg-[#FAF7F2] text-[10px] uppercase tracking-wider text-[#5C5850]">
                      <th className="py-2.5 px-3 font-semibold">Member</th>
                      <th className="py-2.5 px-3 font-semibold">Currency</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold">Last Active</th>
                      <th className="py-2.5 px-3 font-semibold">Admin Notes</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1ECE3]">
                    {filteredUsers.map((rec) => {
                      const isRowAdmin = adminEmailSet.has(rec.email.toLowerCase());
                      return (
                        <tr key={rec.userId} className="hover:bg-[#FAF7F2]">
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#171614]">
                                {rec.displayName}
                              </span>
                              {isRowAdmin && (
                                <span className="text-[9px] uppercase font-semibold bg-[#171614] text-[#DFB878] px-1.5 py-0.5 rounded-[3px]">
                                  Creator
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-[11px] text-[#66625B]">
                              {rec.email || rec.userId.slice(0, 12)}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono">{rec.homeCurrency}</td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] uppercase font-semibold px-2 py-0.5 rounded-[3px] ${
                                rec.accountStatus === "suspended"
                                  ? "bg-[#F7EBEB] text-[#8E3B3B]"
                                  : "bg-[#E8F4F0] text-[#1B6B5A]"
                              }`}
                            >
                              {rec.accountStatus}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-[#66625B] whitespace-nowrap">
                            {rec.lastSeenAt.slice(0, 10)}
                          </td>
                          <td className="py-3 px-3 max-w-[220px]">
                            {editingNotesId === rec.userId ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={editingNotesVal}
                                  onChange={(e) => setEditingNotesVal(e.target.value)}
                                  className="mp-input py-1 text-xs"
                                  placeholder="Internal note…"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleSaveUserNotes(rec.userId)}
                                  className="px-2 py-1 bg-[#1B6B5A] text-white rounded text-[11px] cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNotesId(rec.userId);
                                  setEditingNotesVal(rec.adminNotes);
                                }}
                                className="text-left text-[11px] text-[#5C5850] hover:text-[#171614] truncate max-w-full block cursor-pointer"
                              >
                                {rec.adminNotes || "+ Add note"}
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {!isRowAdmin && (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserStatus(rec)}
                                className={`px-2.5 py-1 rounded-[3px] text-[11px] font-medium border cursor-pointer ${
                                  rec.accountStatus === "suspended"
                                    ? "border-[#1B6B5A] text-[#1B6B5A] hover:bg-[#E8F4F0]"
                                    : "border-[#E5C5C5] text-[#8E3B3B] hover:bg-[#F7EBEB]"
                                }`}
                              >
                                {rec.accountStatus === "suspended"
                                  ? "Reactivate"
                                  : "Suspend"}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Authorized Creator Admins Roster */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4.5 h-4.5 text-[#C85A32]" />
              <div>
                <p className="mp-kicker">Creator Access List</p>
                <h3 className="font-editorial text-xl text-[#171614]">
                  Authorized Administrators ({adminEmails.length})
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {adminEmails.map((a) => (
                <div
                  key={a.email}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#FAF7F2] border border-[#E5DFD3] text-xs"
                >
                  <Crown className="w-3.5 h-3.5 text-[#C85A32]" />
                  <span className="font-mono">{a.email}</span>
                  {a.email.toLowerCase() !== user.email.toLowerCase() && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveAdmin(a.email)}
                      className="text-[#8B867C] hover:text-[#8E3B3B] cursor-pointer"
                      title="Remove admin access"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAdmin} className="flex flex-wrap gap-2 max-w-md pt-2">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="Add another Creator email…"
                className="mp-input text-xs flex-1"
              />
              <button type="submit" className="mp-btn-primary text-xs py-2">
                Add Admin
              </button>
            </form>
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 4: HELP SUPPORT TICKETS & COMMUNITY CARD REQUESTS
         ===================================================================== */}
      {activeTab === "support" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <section className="lg:col-span-7 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="mp-kicker text-[#C85A32]">Help Center Inbox</p>
                <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                  User &amp; Guest Support Tickets ({tickets.length})
                </h2>
              </div>
              <div className="flex gap-1.5">
                {(["all", "open", "replied", "resolved"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setTicketFilter(s)}
                    className={`px-2.5 py-1 text-[11px] uppercase rounded-[3px] border cursor-pointer ${
                      ticketFilter === s
                        ? "bg-[#171614] text-white border-[#171614]"
                        : "bg-[#FAF7F2] text-[#5C5850] border-[#E5DFD3]"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <p className="text-xs text-[#8B867C] py-8 text-center">
                No support tickets in this queue.
              </p>
            ) : (
              <div className="space-y-4">
                {filteredTickets.map((t) => (
                  <article
                    key={t.id}
                    className="p-4 rounded-[5px] bg-[#FAF7F2] border border-[#E5DFD3] space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#171614]">{t.name}</span>
                        {t.email && (
                          <span className="font-mono text-[#5C5850] ml-2">{t.email}</span>
                        )}
                        <span className="ml-2 text-[10px] uppercase font-mono text-[#8B867C]">
                          {t.userId ? "Cloud Account" : "Guest"} · /{t.countryCode} ·{" "}
                          {t.topic}
                        </span>
                      </div>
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
                    <div className="pt-2 border-t border-[#E5DFD3] space-y-2">
                      <input
                        type="text"
                        value={replyDrafts[t.id] ?? t.adminReply}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                        placeholder="Write a Creator reply (visible on the user's Help page if signed in)…"
                        className="mp-input py-1.5 text-xs bg-white"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleUpdateTicket(t, "replied")}
                          className="px-2.5 py-1 bg-[#24476B] text-white rounded-[3px] text-[11px] cursor-pointer"
                        >
                          Save Reply
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateTicket(t, "resolved")}
                          className="px-2.5 py-1 bg-[#1B6B5A] text-white rounded-[3px] text-[11px] cursor-pointer"
                        >
                          Mark Resolved
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 space-y-4">
            <div>
              <p className="mp-kicker text-[#1B6B5A]">Community Requests</p>
              <h2 className="font-editorial text-2xl text-[#171614] mt-0.5">
                Missing Card Requests ({requests.length})
              </h2>
            </div>

            {requests.length === 0 ? (
              <p className="text-xs text-[#8B867C] py-6 text-center">
                No card requests submitted yet.
              </p>
            ) : (
              <div className="space-y-3">
                {requests.map((r) => (
                  <div
                    key={r.id}
                    className="p-3.5 rounded-[5px] bg-[#FAF7F2] border border-[#E5DFD3] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#171614]">
                        {r.cardName} ({r.issuer || "Bank"})
                      </span>
                      <span className="font-mono text-[10px] uppercase text-[#8B867C]">
                        /{r.countryCode} · {r.status}
                      </span>
                    </div>
                    {r.details && <p className="text-[#5C5850]">{r.details}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await updateCardRequestStatus(r.id, "added");
                          setRequests((prev) =>
                            prev.map((x) => (x.id === r.id ? { ...x, status: "added" } : x))
                          );
                        }}
                        className="px-2.5 py-1 bg-[#1B6B5A] text-white rounded-[3px] text-[11px] cursor-pointer"
                      >
                        Mark Added
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateCardRequestStatus(r.id, "dismissed");
                          setRequests((prev) =>
                            prev.map((x) =>
                              x.id === r.id ? { ...x, status: "dismissed" } : x
                            )
                          );
                        }}
                        className="px-2.5 py-1 border border-[#D5CEC0] text-[#5C5850] rounded-[3px] text-[11px] cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =====================================================================
          TAB 5: GLOBAL HOLIDAY THEMES & BROADCAST BANNER
         ===================================================================== */}
      {activeTab === "themes" && (
        <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-6 max-w-3xl">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#F1ECE3]">
            <div>
              <p className="mp-kicker text-[#C85A32]">Non-Emoji Architectural Themes</p>
              <h2 className="font-editorial text-2xl text-[#171614]">
                Global Holiday Theme Access
              </h2>
              <p className="text-xs text-[#5C5850] mt-1">
                Enable or disable local holiday themes across every user worldwide.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHolidayEnabled((v) => !v)}
              className={`px-4 py-2 rounded-[4px] text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                holidayEnabled
                  ? "bg-[#1B6B5A] text-white"
                  : "bg-[#8E3B3B] text-white"
              }`}
            >
              {holidayEnabled ? "Enabled Globally" : "Disabled Globally"}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="mp-label">Theme Selection Mode</label>
              <select
                value={themeMode}
                onChange={(e) => setThemeMode(e.target.value)}
                className="mp-input text-xs"
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mp-label">Optional Broadcast Announcement</label>
              <input
                type="text"
                value={announcement}
                onChange={(e) => setAnnouncement(e.target.value)}
                placeholder="e.g. New POSB & Australia cards just added!"
                className="mp-input text-xs"
              />
            </div>
          </div>

          <div>
            <p className="mp-label mb-2">Per-Country Holiday Access</p>
            <div className="flex flex-wrap gap-2">
              {COUNTRY_LIST.filter((c) => c.code !== "global").map((c) => {
                const disabled = disabledCountries.includes(c.code);
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() =>
                      setDisabledCountries((prev) =>
                        prev.includes(c.code)
                          ? prev.filter((x) => x !== c.code)
                          : [...prev, c.code]
                      )
                    }
                    className={`px-3 py-1.5 rounded-[4px] text-xs border cursor-pointer ${
                      disabled
                        ? "bg-[#F7EBEB] text-[#8E3B3B] border-[#E5C5C5] line-through"
                        : "bg-[#FAF7F2] text-[#171614] border-[#E5DFD3]"
                    }`}
                  >
                    /{c.code} {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {Object.values(HOLIDAY_THEMES)
              .filter((t) => t.id !== "none")
              .slice(0, 8)
              .map((t) => (
                <div
                  key={t.id}
                  style={{ backgroundColor: t.ribbonBg, borderColor: t.ribbonBorder }}
                  className="p-2.5 rounded-[4px] border flex items-center gap-2"
                >
                  <HolidayMotifSvg
                    theme={t.id}
                    className="w-5 h-5 shrink-0"
                  />
                  <span className="text-[11px] font-medium truncate" style={{ color: t.inkColor }}>
                    {t.label}
                  </span>
                </div>
              ))}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveThemes()}
            className="mp-btn-accent text-xs"
          >
            {saving ? "Saving…" : "Save Global Holiday Settings"}
          </button>
        </section>
      )}

      {/* =====================================================================
          TAB 6: LIVE GLOBAL CARD CATALOG PUBLISHER
         ===================================================================== */}
      {activeTab === "catalog" && (
        <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-5 max-w-3xl">
          <div>
            <p className="mp-kicker text-[#1B6B5A]">Future-Proof Rewards Engine</p>
            <h2 className="font-editorial text-2xl text-[#171614]">
              Publish a New or Updated Global Card
            </h2>
            <p className="text-xs text-[#5C5850] mt-1">
              Updates immediately for every user worldwide without needing an app rebuild.
            </p>
          </div>

          <form onSubmit={handlePublishCard} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mp-label">Card Name</label>
                <input
                  type="text"
                  required
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="e.g. UOB PRVI Miles Visa"
                  className="mp-input text-xs"
                />
              </div>
              <div>
                <label className="mp-label">Bank / Issuer</label>
                <input
                  type="text"
                  required
                  value={issuer}
                  onChange={(e) => setIssuer(e.target.value)}
                  placeholder="e.g. UOB"
                  className="mp-input text-xs"
                />
              </div>
              <div>
                <label className="mp-label">Country Edition</label>
                <select
                  value={cardCountry}
                  onChange={(e) => setCardCountry(e.target.value as CountryCode)}
                  className="mp-input text-xs"
                >
                  {COUNTRY_LIST.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} (/{c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mp-label">Loyalty Brand / Program</label>
                <select
                  value={programPresetId}
                  onChange={(e) => setProgramPresetId(e.target.value)}
                  className="mp-input text-xs"
                >
                  {catalogPrograms.map((p) => (
                    <option key={p.presetId} value={p.presetId}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mp-label">Currency &amp; Block Size</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={cardCurrency}
                    onChange={(e) => setCardCurrency(e.target.value)}
                    className="mp-input text-xs font-mono"
                    placeholder="SGD"
                  />
                  <input
                    type="number"
                    step="0.5"
                    value={blockSize}
                    onChange={(e) => setBlockSize(e.target.value)}
                    className="mp-input text-xs font-mono"
                    placeholder="5"
                  />
                </div>
              </div>
              <div>
                <label className="mp-label">Rounding Rule</label>
                <select
                  value={roundingMode}
                  onChange={(e) => setRoundingMode(e.target.value as RoundingMode)}
                  className="mp-input text-xs"
                >
                  <option value="floor">Floor (Bank Blocks)</option>
                  <option value="round">Standard Round</option>
                  <option value="exact">Exact Decimal</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="mp-label">Top Bonus Category</label>
                <input
                  type="text"
                  value={topCatLabel}
                  onChange={(e) => setTopCatLabel(e.target.value)}
                  className="mp-input text-xs"
                />
              </div>
              <div>
                <label className="mp-label">Bonus Rate (×)</label>
                <input
                  type="number"
                  step="0.1"
                  value={topCatRate}
                  onChange={(e) => setTopCatRate(e.target.value)}
                  className="mp-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="mp-label">Base Rate (×)</label>
                <input
                  type="number"
                  step="0.1"
                  value={baseRate}
                  onChange={(e) => setBaseRate(e.target.value)}
                  className="mp-input text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="mp-label">Monthly Cap Spend (0 = Uncapped)</label>
                <input
                  type="number"
                  value={topCatCap}
                  onChange={(e) => setTopCatCap(e.target.value)}
                  className="mp-input text-xs font-mono"
                />
              </div>
              <div>
                <label className="mp-label">Custom Slug (Optional — to update existing)</label>
                <input
                  type="text"
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  placeholder="Auto-generated if blank"
                  className="mp-input text-xs font-mono"
                />
              </div>
            </div>

            <div>
              <label className="mp-label">Short Tagline</label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="e.g. S$5 blocks · 1.4 local · 2.4 overseas · Uncapped"
                className="mp-input text-xs"
              />
            </div>

            <button type="submit" disabled={saving} className="mp-btn-accent text-xs">
              <Activity className="w-3.5 h-3.5" />
              {saving ? "Publishing…" : "Publish Live to Global Catalog"}
            </button>
          </form>
        </section>
      )}

      {/* =====================================================================
          TAB: BUILT-IN AI WEBAPP CODER & AUTO-PATCHER
         ===================================================================== */}
      {activeTab === "aicoder" && (
        <div className="space-y-6">
          {/* 1. Autopilot Control & Pending Request Auto-Patcher */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="mp-kicker text-[#C85A32] flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" />
                  Built-In AI WebApp Coder · Automatic &amp; Manual Patching
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl text-[#171614] mt-0.5">
                  Auto-Add Requested Cards &amp; Ship Live Feature Patches
                </h2>
                <p className="text-xs text-[#5C5850] mt-1 max-w-2xl leading-relaxed">
                  Powered by Cloudflare Workers AI directly inside Milepost. Automatically convert user
                  card requests into live catalog cards, apply instant UI banners or CSS patches with
                  1-click rollback, or generate full React/TypeScript/Worker unified diffs from plain-English
                  instructions.
                </p>
              </div>
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => void handleRunAutopilotSweep()}
                className="mp-btn-accent text-xs py-2.5 px-5 shrink-0 cursor-pointer"
              >
                <Play className={`w-3.5 h-3.5 ${aiBusy ? "animate-pulse" : ""}`} />
                {aiBusy
                  ? "Running AI Autopilot…"
                  : `Auto-Patch Pending Requests (${requests.filter((r) => r.status === "pending").length})`}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#F1ECE3]">
              <label className="flex items-start justify-between gap-4 p-4 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#171614]">
                    Automatic AI Patching (Autopilot)
                  </p>
                  <p className="text-[11px] text-[#5C5850] mt-0.5">
                    Allows Milepost AI Coder to auto-apply safe catalog cards, banners, and rate updates.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={aiAutopilot}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setAiAutopilot(next);
                    void handleSaveAiAutopilotSettings(next, aiAutoAddCards);
                  }}
                  className="mt-1 accent-[#1B6B5A] w-4 h-4"
                />
              </label>

              <label className="flex items-start justify-between gap-4 p-4 bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px] cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-[#171614]">
                    Auto-Add Cards from Feature Requests
                  </p>
                  <p className="text-[11px] text-[#5C5850] mt-0.5">
                    Synthesizes full card rules (blocks, caps, categories) and publishes directly into Milepost.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={aiAutoAddCards}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setAiAutoAddCards(next);
                    void handleSaveAiAutopilotSettings(aiAutopilot, next);
                  }}
                  className="mt-1 accent-[#1B6B5A] w-4 h-4"
                />
              </label>
            </div>

            {settings.aiLastAutopilotRun && (
              <p className="text-[11px] font-mono text-[#8B867C]">
                Last Autopilot Sweep: {new Date(settings.aiLastAutopilotRun).toLocaleString()}
              </p>
            )}
          </section>

          {/* 2. Manual Instruction Coder & Live Patch Composer */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-5">
            <div>
              <p className="mp-kicker text-[#1B6B5A] flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5" />
                Manual Creator Instructions
              </p>
              <h3 className="font-editorial text-2xl text-[#171614] mt-0.5">
                Tell Milepost AI Coder what to add or patch
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                {
                  label: "+ Add OCBC Titanium Rewards (4 mpd)",
                  prompt:
                    "Add OCBC Titanium Rewards Credit Card (Singapore, SGD, S$5 floor blocks, 4.0 mpd on shopping, electronics & department stores capped at S$1,110/month, 0.4 mpd base, earns OCBC / KrisFlyer miles).",
                },
                {
                  label: "+ Publish ShopBack Promo Banner",
                  prompt:
                    "Add a live top announcement banner in emerald green (#1B6B5A) saying: New: UOB One Debit, FX+ Debit, Trust Link & ShopBack cashback tracking are now live on Milepost!",
                },
                {
                  label: "+ Code Diff: Annual Fee ROI Widget",
                  prompt:
                    "Generate a React TypeScript code diff for DetailViews.tsx adding an Annual Fee Break-Even ROI calculator section on each Card Detail page.",
                },
                {
                  label: "+ Add Maybank Horizon Visa Signature",
                  prompt:
                    "Add Maybank Horizon Visa Signature (Singapore, SGD, S$1 blocks, 2.8 mpd on air tickets & foreign currency spend, 1.2 mpd local spend, earns Maybank TreatsPoints / KrisFlyer).",
                },
              ].map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => setAiInstruction(ex.prompt)}
                  className="px-2.5 py-1 text-[11px] bg-[#FAF7F2] hover:bg-[#F1ECE3] border border-[#E5DFD3] rounded-[4px] text-[#3A3833] cursor-pointer transition"
                >
                  {ex.label}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <textarea
                rows={4}
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                placeholder="Describe any new credit/debit card to publish live, a live promo banner or CSS tweak, or a full React/Worker feature diff you want generated…"
                className="mp-input text-xs leading-relaxed"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-[#3A3833] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiAutoApply}
                    onChange={(e) => setAiAutoApply(e.target.checked)}
                    className="accent-[#1B6B5A]"
                  />
                  <span>Auto-apply live immediately for safe cards, banners &amp; CSS patches</span>
                </label>
                <button
                  type="button"
                  disabled={aiBusy || !aiInstruction.trim()}
                  onClick={() => void handleGenerateAiPatch()}
                  className="mp-btn-accent text-xs py-2.5 px-5 cursor-pointer"
                >
                  <Code2 className="w-3.5 h-3.5" />
                  {aiBusy ? "AI Coder is building…" : "Run AI Coder & Build Patch"}
                </button>
              </div>
            </div>
          </section>

          {/* 3. Pending User Card Requests — 1-Click AI Build */}
          {requests.filter((r) => r.status === "pending").length > 0 && (
            <section className="bg-[#FAF7F2] border border-[#E5DFD3] rounded-[6px] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="mp-kicker text-[#C85A32]">Incoming User Card Requests</p>
                  <h3 className="font-editorial text-xl text-[#171614]">
                    1-Click AI Auto-Build Queue ({requests.filter((r) => r.status === "pending").length})
                  </h3>
                </div>
              </div>
              <div className="space-y-2.5">
                {requests
                  .filter((r) => r.status === "pending")
                  .map((reqItem) => (
                    <div
                      key={reqItem.id}
                      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[5px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#171614]">
                          {reqItem.cardName}{" "}
                          <span className="text-xs font-normal text-[#66625B]">
                            ({reqItem.issuer || "Unknown Bank"} · /{reqItem.countryCode})
                          </span>
                        </p>
                        {reqItem.details && (
                          <p className="text-xs text-[#5C5850] mt-0.5">{reqItem.details}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={aiBusy}
                        onClick={() =>
                          void handleGenerateAiPatch(
                            `Add card "${reqItem.cardName}" by "${reqItem.issuer || "Bank"}" for country "${reqItem.countryCode}". User details: ${reqItem.details || "Standard rewards rates"}.`,
                            "card_request",
                            reqItem.id
                          )
                        }
                        className="mp-btn-accent text-xs py-1.5 px-3.5 shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        AI Build &amp; Publish Live
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* 4. AI Patch Audit Log, Diff Viewer & 1-Click Rollback */}
          <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-[6px] p-6 sm:p-7 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="mp-kicker">Patch Audit Log &amp; Rollback</p>
                <h3 className="font-editorial text-2xl text-[#171614]">
                  Generated &amp; Live AI Patches ({aiPatches.length})
                </h3>
              </div>
            </div>

            {aiPatches.length === 0 ? (
              <p className="text-xs text-[#66625B] py-6 text-center bg-[#FAF7F2] border border-[#E5DFD3] rounded-[5px]">
                No AI patches yet. Enter an instruction above or click an example to build your first live patch!
              </p>
            ) : (
              <div className="space-y-3">
                {aiPatches.map((patch) => {
                  const isOpen = expandedPatchId === patch.id;
                  const canLiveApply =
                    patch.patchType === "catalog_card" ||
                    patch.patchType === "live_banner" ||
                    patch.patchType === "live_css";
                  return (
                    <div
                      key={patch.id}
                      className="border border-[#E5DFD3] rounded-[6px] overflow-hidden bg-[#FAF7F2]/60"
                    >
                      <div className="p-4 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-[3px] border ${
                                patch.status === "applied"
                                  ? "bg-[#E8F4F0] text-[#1B6B5A] border-[#BDE0D4]"
                                  : patch.status === "rolled_back"
                                    ? "bg-[#FFF3E6] text-[#B85414] border-[#F2D3B3]"
                                    : "bg-[#F4F0E8] text-[#5C5850] border-[#E5DFD3]"
                              }`}
                            >
                              {patch.status}
                            </span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-[3px] bg-[#171614] text-[#DFB878]">
                              {patch.patchType}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider text-[#8B867C]">
                              {patch.patchMode}
                            </span>
                            <span className="text-[10px] font-mono text-[#8B867C]">
                              {new Date(patch.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <h4 className="font-editorial text-lg text-[#171614]">{patch.title}</h4>
                          <p className="text-xs text-[#5C5850]">{patch.summary}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setExpandedPatchId(isOpen ? null : patch.id)}
                            className="mp-btn-secondary text-[11px] py-1.5 px-3 cursor-pointer"
                          >
                            <Code2 className="w-3 h-3" />
                            {isOpen ? "Hide Diff" : "Inspect Code"}
                          </button>
                          {canLiveApply && patch.status !== "applied" && (
                            <button
                              type="button"
                              disabled={aiBusy}
                              onClick={() => void handlePatchAction(patch.id, "apply")}
                              className="mp-btn-accent text-[11px] py-1.5 px-3 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              Apply Live
                            </button>
                          )}
                          {canLiveApply && patch.status === "applied" && (
                            <button
                              type="button"
                              disabled={aiBusy}
                              onClick={() => void handlePatchAction(patch.id, "rollback")}
                              className="inline-flex items-center gap-1 text-[11px] px-3 py-1.5 rounded-[4px] border border-[#E5C5C5] bg-[#FDF2F2] text-[#8E3B3B] hover:bg-[#F7EBEB] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Rollback
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleDeleteAiPatch(patch.id)}
                            className="p-1.5 text-[#8B867C] hover:text-[#8E3B3B] cursor-pointer"
                            title="Delete patch entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="p-4 border-t border-[#E5DFD3] space-y-3 bg-[#171614] text-[#FAF7F2]">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono text-[#DFB878]">
                              Targets: {patch.targetFiles.join(", ") || "runtime"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                copyString(
                                  patch.codeDiff || JSON.stringify(patch.livePayload, null, 2),
                                  `patch-${patch.id}`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] bg-white/10 hover:bg-white/20 text-[#FAF7F2] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              {copiedText === `patch-${patch.id}` ? "Copied!" : "Copy Patch / Diff"}
                            </button>
                          </div>
                          <pre className="text-[11px] font-mono leading-relaxed overflow-x-auto max-h-80 p-3 rounded-[4px] bg-black/40 border border-white/10 text-[#EAE4D8] whitespace-pre-wrap">
                            {patch.codeDiff || JSON.stringify(patch.livePayload, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
