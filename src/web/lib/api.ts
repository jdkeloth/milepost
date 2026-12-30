import type { User } from "@supabase/supabase-js";
import type {
  CardCategory,
  CardProductType,
  LoyaltyProgram,
  ProgramAccountLink,
  ProgramSyncHistoryEntry,
  ProgramSyncMethod,
  RedemptionGoal,
  RewardCard,
  RewardTransaction,
  UserProfile,
  WorkspaceState,
} from "../../shared/types.ts";
import type { CountryCode } from "../../shared/countries.ts";
import {
  CARD_PRESETS,
  PROGRAM_PRESETS,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { supabase } from "./supabase.ts";

export interface AdCampaignItem {
  id: string;
  name: string;
  targetPath: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  status: "active" | "paused" | "draft";
  notes?: string;
}

export interface StoreLinksConfig {
  appleUrl: string;
  appleStatus: "live" | "testflight" | "coming_soon" | "hidden";
  googlePlayUrl: string;
  googlePlayStatus: "live" | "beta" | "coming_soon" | "hidden";
  huaweiUrl: string;
  huaweiStatus: "live" | "coming_soon" | "hidden";
  webUrl: string;
  studioUrl: string;
  githubUrl: string;
  showPublicBadges: boolean;
}

export interface GlobalAppSettings {
  holidayThemesEnabled: boolean;
  activeThemeMode: string;
  disabledCountries: string[];
  announcementBanner: string;
  catalogVersion: number;
  maintenanceEnabled: boolean;
  maintenanceTitle: string;
  maintenanceMessage: string;
  maintenanceEta: string;
  maintenanceSource: "manual" | "antigravity" | "google_ai";
  googleAdsId: string;
  googleAdsConversionLabel: string;
  ga4MeasurementId: string;
  adsEnabled: boolean;
  adCampaigns: AdCampaignItem[];
  storeLinks: StoreLinksConfig;
  aiAutopilotEnabled?: boolean;
  aiCoderAutoAddCards?: boolean;
  aiLastAutopilotRun?: string | null;
}

export interface AiCodePatchItem {
  id: string;
  title: string;
  instruction: string;
  patchMode: "manual" | "automatic" | "card_request";
  patchType: "catalog_card" | "catalog_program" | "live_css" | "live_banner" | "code_diff" | "settings";
  status: "draft" | "applied" | "rolled_back" | "failed";
  summary: string;
  targetFiles: string[];
  codeDiff: string;
  livePayload: Record<string, unknown>;
  sourceRequestId: string | null;
  appliedAt: string | null;
  createdAt: string;
}

export interface AdminUserRecord {
  userId: string;
  email: string;
  displayName: string;
  homeCurrency: string;
  accountStatus: "active" | "suspended";
  adminNotes: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface SupportTicketItem {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  topic: string;
  countryCode: string;
  message: string;
  status: "open" | "replied" | "resolved";
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorAnalyticsSummary {
  totalVisits: number;
  last24h: number;
  last7d: number;
  last30d: number;
  dailySeries: Array<{ date: string; visits: number }>;
  topCountries: Array<{ country: string; visits: number }>;
  topPages: Array<{ path: string; visits: number }>;
  devices: Array<{ device: string; visits: number }>;
  topSources: Array<{ source: string; visits: number }>;
  utmCampaigns: Array<{ source: string; medium: string; campaign: string; visits: number }>;
}

export interface CardRequestItem {
  id: string;
  countryCode: string;
  cardName: string;
  issuer: string;
  details: string;
  status: "pending" | "added" | "dismissed";
  createdAt: string;
}

export const DEFAULT_STORE_LINKS: StoreLinksConfig = {
  appleUrl: "",
  appleStatus: "coming_soon",
  googlePlayUrl: "",
  googlePlayStatus: "coming_soon",
  huaweiUrl: "",
  huaweiStatus: "coming_soon",
  webUrl: "https://milepost.clappstudio.workers.dev",
  studioUrl: "https://chee-loong-studios.clappstudio.workers.dev",
  githubUrl: "https://github.com/jdkeloth/milepost",
  showPublicBadges: true,
};

export const DEFAULT_APP_SETTINGS: GlobalAppSettings = {
  holidayThemesEnabled: true,
  activeThemeMode: "auto",
  disabledCountries: [],
  announcementBanner: "",
  catalogVersion: 1,
  maintenanceEnabled: false,
  maintenanceTitle: "We Will Be Right Back",
  maintenanceMessage:
    "Milepost is currently receiving a quick upgrade to bring you new cards, fresh rates, and smoother performance. Thank you for your patience!",
  maintenanceEta: "",
  maintenanceSource: "manual",
  googleAdsId: "",
  googleAdsConversionLabel: "",
  ga4MeasurementId: "",
  adsEnabled: false,
  adCampaigns: [],
  storeLinks: DEFAULT_STORE_LINKS,
};

function mapAppSettingsRow(data: Record<string, unknown>): GlobalAppSettings {
  const rawStore =
    data.store_links && typeof data.store_links === "object"
      ? (data.store_links as Partial<StoreLinksConfig>)
      : {};
  const src = String(data.maintenance_source || "manual");
  const maintenanceSource: GlobalAppSettings["maintenanceSource"] =
    src === "antigravity" || src === "google_ai" ? src : "manual";

  return {
    holidayThemesEnabled: Boolean(data.holiday_themes_enabled ?? true),
    activeThemeMode: String(data.active_theme_mode || "auto"),
    disabledCountries: Array.isArray(data.disabled_countries)
      ? (data.disabled_countries as string[])
      : [],
    announcementBanner: String(data.announcement_banner || ""),
    catalogVersion: Number(data.catalog_version || 1),
    maintenanceEnabled: Boolean(data.maintenance_enabled ?? false),
    maintenanceTitle: String(data.maintenance_title || "We Will Be Right Back"),
    maintenanceMessage: String(
      data.maintenance_message || DEFAULT_APP_SETTINGS.maintenanceMessage
    ),
    maintenanceEta: String(data.maintenance_eta || ""),
    maintenanceSource,
    googleAdsId: String(data.google_ads_id || ""),
    googleAdsConversionLabel: String(data.google_ads_conversion_label || ""),
    ga4MeasurementId: String(data.ga4_measurement_id || ""),
    adsEnabled: Boolean(data.ads_enabled ?? false),
    adCampaigns: Array.isArray(data.ad_campaigns)
      ? (data.ad_campaigns as AdCampaignItem[])
      : [],
    storeLinks: {
      ...DEFAULT_STORE_LINKS,
      ...rawStore,
    },
    aiAutopilotEnabled: Boolean(data.ai_autopilot_enabled ?? false),
    aiCoderAutoAddCards: Boolean(data.ai_coder_auto_add_cards ?? true),
    aiLastAutopilotRun: data.ai_last_autopilot_run ? String(data.ai_last_autopilot_run) : null,
  };
}

export async function fetchAppSettings(): Promise<GlobalAppSettings> {
  const { data, error } = await supabase
    .from("milepost_app_settings")
    .select("*")
    .eq("id", "global")
    .maybeSingle();

  if (error || !data) return DEFAULT_APP_SETTINGS;
  return mapAppSettingsRow(data as Record<string, unknown>);
}

export async function checkIsCreator(): Promise<boolean> {
  const { data: userRes } = await supabase.auth.getUser();
  const email = userRes.user?.email?.trim().toLowerCase();
  if (!email) return false;
  const { data, error } = await supabase
    .from("milepost_admins")
    .select("email")
    .ilike("email", email)
    .limit(1);
  if (error || !data) return false;
  return data.length > 0;
}

export async function updateAppSettings(
  next: Partial<GlobalAppSettings>
): Promise<GlobalAppSettings> {
  const payload: Record<string, unknown> = {
    id: "global",
    updated_at: new Date().toISOString(),
  };
  if (typeof next.holidayThemesEnabled === "boolean") {
    payload.holiday_themes_enabled = next.holidayThemesEnabled;
  }
  if (typeof next.activeThemeMode === "string") {
    payload.active_theme_mode = next.activeThemeMode;
  }
  if (Array.isArray(next.disabledCountries)) {
    payload.disabled_countries = next.disabledCountries;
  }
  if (typeof next.announcementBanner === "string") {
    payload.announcement_banner = next.announcementBanner;
  }
  if (typeof next.catalogVersion === "number") {
    payload.catalog_version = next.catalogVersion;
  }
  if (typeof next.maintenanceEnabled === "boolean") {
    payload.maintenance_enabled = next.maintenanceEnabled;
  }
  if (typeof next.maintenanceTitle === "string") {
    payload.maintenance_title = next.maintenanceTitle;
  }
  if (typeof next.maintenanceMessage === "string") {
    payload.maintenance_message = next.maintenanceMessage;
  }
  if (typeof next.maintenanceEta === "string") {
    payload.maintenance_eta = next.maintenanceEta;
  }
  if (typeof next.maintenanceSource === "string") {
    payload.maintenance_source = next.maintenanceSource;
  }
  if (typeof next.googleAdsId === "string") {
    payload.google_ads_id = next.googleAdsId;
  }
  if (typeof next.googleAdsConversionLabel === "string") {
    payload.google_ads_conversion_label = next.googleAdsConversionLabel;
  }
  if (typeof next.ga4MeasurementId === "string") {
    payload.ga4_measurement_id = next.ga4MeasurementId;
  }
  if (typeof next.adsEnabled === "boolean") {
    payload.ads_enabled = next.adsEnabled;
  }
  if (Array.isArray(next.adCampaigns)) {
    payload.ad_campaigns = next.adCampaigns;
  }
  if (next.storeLinks && typeof next.storeLinks === "object") {
    payload.store_links = next.storeLinks;
  }
  if (typeof next.aiAutopilotEnabled === "boolean") {
    payload.ai_autopilot_enabled = next.aiAutopilotEnabled;
  }
  if (typeof next.aiCoderAutoAddCards === "boolean") {
    payload.ai_coder_auto_add_cards = next.aiCoderAutoAddCards;
  }
  if (typeof next.aiLastAutopilotRun === "string") {
    payload.ai_last_autopilot_run = next.aiLastAutopilotRun;
  }

  const { data, error } = await supabase
    .from("milepost_app_settings")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapAppSettingsRow(data as Record<string, unknown>);
}

export async function recordWebAppVisit(
  path: string,
  countryCode: string
): Promise<void> {
  try {
    const params = new URLSearchParams(window.location.search);
    const deviceType = window.innerWidth < 768 ? "mobile" : "desktop";
    let referrerHost = "direct";
    if (document.referrer) {
      try {
        const refUrl = new URL(document.referrer);
        if (refUrl.host && refUrl.host !== window.location.host) {
          referrerHost = refUrl.host.replace(/^www\./, "");
        }
      } catch {
        referrerHost = "direct";
      }
    }
    await fetch("/api/analytics/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path,
        countryCode,
        deviceType,
        referrerHost,
        utmSource: params.get("utm_source") || "",
        utmMedium: params.get("utm_medium") || "",
        utmCampaign: params.get("utm_campaign") || "",
      }),
      keepalive: true,
    });
  } catch {
    // Non-blocking analytics beacon
  }
}

export async function fetchCreatorAnalytics(): Promise<CreatorAnalyticsSummary> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Creator session required.");
  const res = await fetch("/api/admin/analytics", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Could not load WebApp visit analytics.");
  return (await res.json()) as CreatorAnalyticsSummary;
}

export async function fetchAdminUsers(): Promise<AdminUserRecord[]> {
  const { data, error } = await supabase
    .from("milepost_profiles")
    .select("user_id, email, display_name, home_currency, account_status, admin_notes, created_at, last_seen_at")
    .order("last_seen_at", { ascending: false })
    .limit(250);
  if (error || !data) throw new Error(error?.message || "Could not load users.");
  return (data as Record<string, unknown>[]).map((r) => ({
    userId: String(r.user_id),
    email: String(r.email || ""),
    displayName: String(r.display_name || "Member"),
    homeCurrency: String(r.home_currency || "SGD"),
    accountStatus: r.account_status === "suspended" ? "suspended" : "active",
    adminNotes: String(r.admin_notes || ""),
    createdAt: String(r.created_at),
    lastSeenAt: String(r.last_seen_at || r.created_at),
  }));
}

export async function updateAdminUser(
  userId: string,
  patch: { accountStatus?: "active" | "suspended"; adminNotes?: string }
): Promise<void> {
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.accountStatus) body.account_status = patch.accountStatus;
  if (typeof patch.adminNotes === "string") body.admin_notes = patch.adminNotes;
  const { error } = await supabase
    .from("milepost_profiles")
    .update(body)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function fetchAdminEmails(): Promise<Array<{ email: string; createdAt: string }>> {
  const { data, error } = await supabase
    .from("milepost_admins")
    .select("email, created_at")
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((r) => ({
    email: String(r.email),
    createdAt: String(r.created_at),
  }));
}

export async function addAdminEmail(email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!clean.includes("@")) throw new Error("Enter a valid email address.");
  const { error } = await supabase
    .from("milepost_admins")
    .insert({ email: clean });
  if (error) throw new Error(error.message);
}

export async function removeAdminEmail(email: string): Promise<void> {
  const { error } = await supabase
    .from("milepost_admins")
    .delete()
    .ilike("email", email.trim());
  if (error) throw new Error(error.message);
}

export async function submitSupportTicket(payload: {
  name: string;
  email: string;
  topic: string;
  countryCode: string;
  message: string;
}): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id ?? null;
  const { error } = await supabase.from("milepost_support_tickets").insert({
    user_id: uid,
    name: payload.name.trim() || "Milepost Visitor",
    email: payload.email.trim(),
    topic: payload.topic || "general",
    country_code: payload.countryCode || "global",
    message: payload.message.trim(),
    status: "open",
    admin_reply: "",
  });
  if (error) throw new Error(error.message);
}

export async function fetchMySupportTickets(): Promise<SupportTicketItem[]> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return [];
  const { data, error } = await supabase
    .from("milepost_support_tickets")
    .select("*")
    .eq("user_id", userData.user.id)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    name: String(r.name || ""),
    email: String(r.email || ""),
    topic: String(r.topic || "general"),
    countryCode: String(r.country_code || "global"),
    message: String(r.message || ""),
    status: (r.status as SupportTicketItem["status"]) || "open",
    adminReply: String(r.admin_reply || ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  }));
}

export async function fetchAllSupportTickets(): Promise<SupportTicketItem[]> {
  const { data, error } = await supabase
    .from("milepost_support_tickets")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    userId: r.user_id ? String(r.user_id) : null,
    name: String(r.name || ""),
    email: String(r.email || ""),
    topic: String(r.topic || "general"),
    countryCode: String(r.country_code || "global"),
    message: String(r.message || ""),
    status: (r.status as SupportTicketItem["status"]) || "open",
    adminReply: String(r.admin_reply || ""),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at || r.created_at),
  }));
}

export async function updateSupportTicket(
  id: string,
  patch: { status?: "open" | "replied" | "resolved"; adminReply?: string }
): Promise<void> {
  const body: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) body.status = patch.status;
  if (typeof patch.adminReply === "string") body.admin_reply = patch.adminReply;
  const { error } = await supabase
    .from("milepost_support_tickets")
    .update(body)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function fetchMergedCatalog(): Promise<{
  programs: ProgramPreset[];
  cards: CardPreset[];
}> {
  const [progRes, cardRes] = await Promise.all([
    supabase.from("milepost_catalog_programs").select("*").eq("is_active", true),
    supabase.from("milepost_catalog_cards").select("*").eq("is_active", true),
  ]);

  const progMap = new Map<string, ProgramPreset>();
  for (const p of PROGRAM_PRESETS) progMap.set(p.presetId, p);

  if (!progRes.error && progRes.data) {
    for (const r of progRes.data as Record<string, unknown>[]) {
      const id = String(r.preset_id);
      progMap.set(id, {
        presetId: id,
        name: String(r.name),
        shortName: String(r.short_name),
        programType: r.program_type as ProgramPreset["programType"],
        unitName: r.unit_name as ProgramPreset["unitName"],
        valuationCpp: Number(r.valuation_cpp ?? 1.8),
        transferPartners: Array.isArray(r.transfer_partners)
          ? (r.transfer_partners as string[])
          : [],
        notes: String(r.notes ?? ""),
        countries: Array.isArray(r.countries)
          ? (r.countries as CountryCode[])
          : ["global"],
      });
    }
  }

  const cardMap = new Map<string, CardPreset>();
  for (const c of CARD_PRESETS) cardMap.set(c.presetId, c);

  if (!cardRes.error && cardRes.data) {
    for (const r of cardRes.data as Record<string, unknown>[]) {
      const id = String(r.preset_id);
      cardMap.set(id, {
        presetId: id,
        defaultProgramPresetId: String(r.default_program_preset_id),
        name: String(r.name),
        issuer: String(r.issuer),
        countryCode: (String(r.country_code || "global") as CountryCode),
        region: String(r.region_label || "Global"),
        currency: String(r.currency || "USD"),
        blockSize: Number(r.block_size ?? 1),
        roundingMode: r.rounding_mode as CardPreset["roundingMode"],
        unlockEnabled: Boolean(r.unlock_enabled),
        unlockLabel: String(r.unlock_label ?? ""),
        unlockTarget: Number(r.unlock_target ?? 0),
        unlockPeriod: r.unlock_period as CardPreset["unlockPeriod"],
        unlockBonusType: r.unlock_bonus_type as CardPreset["unlockBonusType"],
        unlockLumpSumPoints: Number(r.unlock_lump_sum_points ?? 0),
        stackEnabled: Boolean(r.stack_enabled),
        stackName: String(r.stack_name ?? ""),
        stackTransferNote: String(r.stack_transfer_note ?? ""),
        accentTone: r.accent_tone as CardPreset["accentTone"],
        tagline: String(r.tagline ?? ""),
        categories: Array.isArray(r.categories) ? (r.categories as CardCategory[]) : [],
      });
    }
  }

  return {
    programs: Array.from(progMap.values()),
    cards: Array.from(cardMap.values()),
  };
}

export async function publishCatalogCard(card: CardPreset): Promise<void> {
  const { error } = await supabase.from("milepost_catalog_cards").upsert(
    {
      preset_id: card.presetId,
      default_program_preset_id: card.defaultProgramPresetId,
      name: card.name,
      issuer: card.issuer,
      country_code: card.countryCode,
      region_label: card.region,
      currency: card.currency.toUpperCase(),
      block_size: card.blockSize,
      rounding_mode: card.roundingMode,
      unlock_enabled: card.unlockEnabled,
      unlock_label: card.unlockLabel,
      unlock_target: card.unlockTarget,
      unlock_period: card.unlockPeriod,
      unlock_bonus_type: card.unlockBonusType,
      unlock_lump_sum_points: card.unlockLumpSumPoints,
      stack_enabled: card.stackEnabled,
      stack_name: card.stackName,
      stack_transfer_note: card.stackTransferNote,
      accent_tone: card.accentTone,
      tagline: card.tagline,
      categories: card.categories,
      is_active: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "preset_id" }
  );
  if (error) throw new Error(error.message);
}

export async function submitCardRequest(payload: {
  countryCode: string;
  cardName: string;
  issuer: string;
  details: string;
}): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    throw new Error("Please sign in to submit a card or rate update request.");
  }
  const { error } = await supabase.from("milepost_card_requests").insert({
    user_id: data.user.id,
    country_code: payload.countryCode,
    card_name: payload.cardName.trim(),
    issuer: payload.issuer.trim(),
    details: payload.details.trim(),
  });
  if (error) throw new Error(error.message);
}

export async function fetchCardRequests(): Promise<CardRequestItem[]> {
  const { data, error } = await supabase
    .from("milepost_card_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    countryCode: String(r.country_code || "global"),
    cardName: String(r.card_name),
    issuer: String(r.issuer || ""),
    details: String(r.details || ""),
    status: (r.status as CardRequestItem["status"]) || "pending",
    createdAt: String(r.created_at),
  }));
}

export async function updateCardRequestStatus(
  id: string,
  status: "pending" | "added" | "dismissed"
): Promise<void> {
  const { error } = await supabase
    .from("milepost_card_requests")
    .update({ status })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

const GUEST_STORAGE_KEY = "milepost_guest_workspace_v1";
const GUEST_CURRENCY_KEY = "milepost_guest_currency_v1";
const GUEST_CUSTOMIZED_KEY = "milepost_guest_customized_v1";
const COUNTRY_PREF_KEY = "milepost_country_v1";
const PENDING_IMPORT_KEY = "milepost_pending_guest_import_v1";
const GUEST_LINKS_KEY = "milepost_guest_program_links_v1";

export function loadSavedCountryPreference(): string {
  try {
    return (localStorage.getItem(COUNTRY_PREF_KEY) || "").trim().toLowerCase();
  } catch {
    return "";
  }
}

export function saveCountryPreference(country: string): void {
  try {
    localStorage.setItem(COUNTRY_PREF_KEY, country.trim().toLowerCase());
  } catch {
    // Ignore storage errors
  }
}

export function isGuestWorkspaceCustomized(): boolean {
  try {
    return localStorage.getItem(GUEST_CUSTOMIZED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markGuestWorkspaceCustomized(): void {
  try {
    localStorage.setItem(GUEST_CUSTOMIZED_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function loadGuestProgramLinks(): ProgramAccountLink[] {
  try {
    const raw = localStorage.getItem(GUEST_LINKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProgramAccountLink[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestProgramLinks(links: ProgramAccountLink[]): void {
  try {
    localStorage.setItem(GUEST_LINKS_KEY, JSON.stringify(links));
  } catch {
    // Ignore
  }
}

function mapProgramLinkRow(r: Record<string, unknown>): ProgramAccountLink {
  const rawHist = Array.isArray(r.sync_history) ? r.sync_history : [];
  return {
    id: String(r.id),
    programId: String(r.program_id),
    programName: String(r.program_name ?? ""),
    memberIdMasked: String(r.member_id_masked ?? ""),
    tierStatus: String(r.tier_status ?? "Member"),
    syncedBalance: Number(r.synced_balance ?? 0),
    pointsExpiryDate: String(r.points_expiry_date ?? ""),
    syncMethod: (r.sync_method as ProgramSyncMethod) || "manual",
    syncStatus: (r.sync_status as ProgramAccountLink["syncStatus"]) || "synced",
    syncToken: String(r.sync_token ?? ""),
    portalUrl: String(r.portal_url ?? ""),
    lastSyncedAt: String(r.last_synced_at ?? r.updated_at ?? new Date().toISOString()),
    syncHistory: rawHist as ProgramSyncHistoryEntry[],
    createdAt: String(r.created_at ?? new Date().toISOString()),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

export async function fetchProgramLinksRemote(): Promise<ProgramAccountLink[]> {
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return [];
  const { data, error } = await supabase
    .from("milepost_program_links")
    .select("*")
    .order("last_synced_at", { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapProgramLinkRow);
}

export async function upsertProgramLinkRemote(payload: {
  programId: string;
  programName: string;
  memberIdMasked: string;
  tierStatus: string;
  syncedBalance: number;
  pointsExpiryDate: string;
  syncMethod: ProgramSyncMethod;
  portalUrl: string;
  note: string;
  previousBalance?: number;
  existingHistory?: ProgramSyncHistoryEntry[];
}): Promise<ProgramAccountLink> {
  const userId = await requireUserId();
  const now = new Date().toISOString();
  const delta = payload.syncedBalance - (payload.previousBalance ?? 0);
  const newEntry: ProgramSyncHistoryEntry = {
    syncedAt: now,
    balance: payload.syncedBalance,
    delta,
    method: payload.syncMethod,
    note: payload.note || "Balance synced",
  };
  const nextHistory = [newEntry, ...(payload.existingHistory ?? [])].slice(0, 12);

  const { data, error } = await supabase
    .from("milepost_program_links")
    .upsert(
      {
        user_id: userId,
        program_id: payload.programId,
        program_name: payload.programName,
        member_id_masked: payload.memberIdMasked.trim(),
        tier_status: payload.tierStatus.trim() || "Member",
        synced_balance: payload.syncedBalance,
        points_expiry_date: payload.pointsExpiryDate.trim(),
        sync_method: payload.syncMethod,
        sync_status: "synced",
        portal_url: payload.portalUrl.trim(),
        last_synced_at: now,
        sync_history: nextHistory,
        updated_at: now,
      },
      { onConflict: "user_id,program_id" }
    )
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return mapProgramLinkRow(data as Record<string, unknown>);
}

export async function deleteProgramLinkRemote(programId: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from("milepost_program_links")
    .delete()
    .eq("user_id", userId)
    .eq("program_id", programId);
  if (error) throw new Error(error.message);
}

export async function parseStatementWithAI(
  programName: string,
  rawText: string
): Promise<{
  balance: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
  source: string;
}> {
  const res = await fetch("/api/sync/parse-statement", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ programName, rawText }),
  });
  const data = (await res.json()) as {
    balance?: number | null;
    tierStatus?: string | null;
    expiryDate?: string | null;
    memberIdMasked?: string | null;
    source?: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || "Could not parse statement text.");
  return {
    balance: typeof data.balance === "number" ? data.balance : null,
    tierStatus: data.tierStatus ?? null,
    expiryDate: data.expiryDate ?? null,
    memberIdMasked: data.memberIdMasked ?? null,
    source: data.source ?? "smart-parser",
  };
}

export async function parseScreenshotWithAI(
  programName: string,
  imageBase64: string
): Promise<{
  balance: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
  rawSummary?: string;
  source: string;
}> {
  const res = await fetch("/api/sync/parse-screenshot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ programName, imageBase64 }),
  });
  const data = (await res.json()) as {
    balance?: number | null;
    tierStatus?: string | null;
    expiryDate?: string | null;
    memberIdMasked?: string | null;
    rawSummary?: string;
    source?: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || "Could not read balance from screenshot.");
  return {
    balance: typeof data.balance === "number" ? data.balance : null,
    tierStatus: data.tierStatus ?? null,
    expiryDate: data.expiryDate ?? null,
    memberIdMasked: data.memberIdMasked ?? null,
    rawSummary: data.rawSummary,
    source: data.source ?? "vision-ai",
  };
}

export function loadGuestWorkspace(): WorkspaceState | null {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkspaceState;
    if (
      Array.isArray(parsed.programs) &&
      Array.isArray(parsed.cards) &&
      Array.isArray(parsed.transactions) &&
      Array.isArray(parsed.goals)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveGuestWorkspace(state: WorkspaceState): void {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadGuestCurrency(): string {
  try {
    return localStorage.getItem(GUEST_CURRENCY_KEY) || "";
  } catch {
    return "";
  }
}

export function saveGuestCurrency(currency: string): void {
  try {
    localStorage.setItem(GUEST_CURRENCY_KEY, currency);
  } catch {
    // Ignore
  }
}

export function markPendingGuestImport(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(PENDING_IMPORT_KEY, "1");
    } else {
      localStorage.removeItem(PENDING_IMPORT_KEY);
    }
  } catch {
    // Ignore
  }
}

export function consumePendingGuestImport(): boolean {
  try {
    const val = localStorage.getItem(PENDING_IMPORT_KEY);
    localStorage.removeItem(PENDING_IMPORT_KEY);
    return val === "1";
  } catch {
    return false;
  }
}

// ---------- Row Mappers ----------

function mapProgramRow(r: Record<string, unknown>): LoyaltyProgram {
  return {
    id: String(r.id),
    name: String(r.name),
    shortName: String(r.short_name),
    programType: r.program_type as LoyaltyProgram["programType"],
    unitName: r.unit_name as LoyaltyProgram["unitName"],
    startingBalance: Number(r.starting_balance ?? 0),
    valuationCpp: Number(r.valuation_cpp ?? 1.8),
    transferPartners: Array.isArray(r.transfer_partners)
      ? (r.transfer_partners as string[])
      : [],
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
  };
}

function mapCardRow(r: Record<string, unknown>): RewardCard {
  return {
    id: String(r.id),
    programId: String(r.program_id),
    name: String(r.name),
    issuer: String(r.issuer),
    currency: String(r.currency),
    blockSize: Number(r.block_size ?? 5),
    roundingMode: r.rounding_mode as RewardCard["roundingMode"],
    unlockEnabled: Boolean(r.unlock_enabled),
    unlockLabel: String(r.unlock_label ?? ""),
    unlockTarget: Number(r.unlock_target ?? 0),
    unlockPeriod: r.unlock_period as RewardCard["unlockPeriod"],
    unlockBonusType: r.unlock_bonus_type as RewardCard["unlockBonusType"],
    unlockLumpSumPoints: Number(r.unlock_lump_sum_points ?? 0),
    stackEnabled: Boolean(r.stack_enabled),
    stackName: String(r.stack_name ?? ""),
    stackTransferNote: String(r.stack_transfer_note ?? ""),
    categories: Array.isArray(r.categories) ? (r.categories as CardCategory[]) : [],
    accentTone: r.accent_tone as RewardCard["accentTone"],
    cardCategory: (r.card_category as CardProductType) || "credit",
    createdAt: String(r.created_at),
  };
}

function mapTransactionRow(r: Record<string, unknown>): RewardTransaction {
  return {
    id: String(r.id),
    cardId: String(r.card_id),
    txDate: String(r.tx_date),
    merchant: String(r.merchant),
    categoryKey: String(r.category_key),
    amount: Number(r.amount),
    stackRate: Number(r.stack_rate ?? 0),
    stackSource: String(r.stack_source ?? ""),
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
  };
}

function mapGoalRow(r: Record<string, unknown>): RedemptionGoal {
  return {
    id: String(r.id),
    programId: String(r.program_id),
    title: String(r.title),
    targetPoints: Number(r.target_points),
    cashPriceEstimate: Number(r.cash_price_estimate ?? 0),
    targetDate: String(r.target_date ?? ""),
    notes: String(r.notes ?? ""),
    createdAt: String(r.created_at),
  };
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("Please sign in to save changes to your account.");
  }
  return data.user.id;
}

// ---------- Profile & Workspace Bootstrap ----------

export async function ensureUserProfile(
  authUser: User,
  overrides?: { displayName?: string; homeCurrency?: string }
): Promise<UserProfile> {
  const { data: existing } = await supabase
    .from("milepost_profiles")
    .select(
      "user_id, email, display_name, home_currency, account_status, onboarding_completed, created_at"
    )
    .eq("user_id", authUser.id)
    .maybeSingle();

  if (existing) {
    // Keep email & last_seen_at fresh for Creator Admin User Management
    void supabase
      .from("milepost_profiles")
      .update({
        email: authUser.email ?? existing.email ?? "",
        last_seen_at: new Date().toISOString(),
      })
      .eq("user_id", authUser.id);

    return {
      id: authUser.id,
      email: authUser.email ?? "",
      displayName:
        existing.display_name ||
        (authUser.user_metadata?.full_name as string | undefined) ||
        (authUser.user_metadata?.display_name as string | undefined) ||
        (authUser.email?.split("@")[0] ?? "Member"),
      homeCurrency: existing.home_currency || "SGD",
      createdAt: String(existing.created_at),
      accountStatus: existing.account_status === "suspended" ? "suspended" : "active",
      onboardingCompleted: Boolean(existing.onboarding_completed),
    };
  }

  const fallbackName =
    overrides?.displayName?.trim() ||
    (authUser.user_metadata?.full_name as string | undefined) ||
    (authUser.user_metadata?.display_name as string | undefined) ||
    (authUser.email?.split("@")[0] ?? "Member");
  const fallbackCurrency = (
    overrides?.homeCurrency ||
    (authUser.user_metadata?.home_currency as string | undefined) ||
    loadGuestCurrency() ||
    "SGD"
  ).toUpperCase();

  const { data: inserted, error } = await supabase
    .from("milepost_profiles")
    .upsert(
      {
        user_id: authUser.id,
        email: authUser.email ?? "",
        display_name: fallbackName,
        home_currency: fallbackCurrency,
        onboarding_completed: false,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select(
      "user_id, email, display_name, home_currency, account_status, onboarding_completed, created_at"
    )
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return {
    id: authUser.id,
    email: authUser.email ?? "",
    displayName: inserted.display_name,
    homeCurrency: inserted.home_currency,
    createdAt: String(inserted.created_at),
    accountStatus: inserted.account_status === "suspended" ? "suspended" : "active",
    onboardingCompleted: Boolean(inserted.onboarding_completed),
  };
}

export async function markOnboardingCompleted(homeCurrency: string): Promise<void> {
  const userId = await requireUserId();
  const { error } = await supabase
    .from("milepost_profiles")
    .update({
      onboarding_completed: true,
      home_currency: homeCurrency.toUpperCase(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

function mapAiPatchRow(r: Record<string, unknown>): AiCodePatchItem {
  return {
    id: String(r.id),
    title: String(r.title || ""),
    instruction: String(r.instruction || ""),
    patchMode: (r.patch_mode as AiCodePatchItem["patchMode"]) || "manual",
    patchType: (r.patch_type as AiCodePatchItem["patchType"]) || "code_diff",
    status: (r.status as AiCodePatchItem["status"]) || "draft",
    summary: String(r.summary || ""),
    targetFiles: Array.isArray(r.target_files) ? (r.target_files as string[]) : [],
    codeDiff: String(r.code_diff || ""),
    livePayload:
      r.live_payload && typeof r.live_payload === "object"
        ? (r.live_payload as Record<string, unknown>)
        : {},
    sourceRequestId: r.source_request_id ? String(r.source_request_id) : null,
    appliedAt: r.applied_at ? String(r.applied_at) : null,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function fetchAppliedRuntimePatches(): Promise<AiCodePatchItem[]> {
  const { data, error } = await supabase
    .from("milepost_ai_patches")
    .select("*")
    .eq("status", "applied")
    .in("patch_type", ["live_css", "live_banner"])
    .order("applied_at", { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapAiPatchRow);
}

export async function fetchAllAiPatches(): Promise<AiCodePatchItem[]> {
  const { data, error } = await supabase
    .from("milepost_ai_patches")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(mapAiPatchRow);
}

export async function updateAiPatchStatus(
  id: string,
  status: AiCodePatchItem["status"]
): Promise<void> {
  const { error } = await supabase
    .from("milepost_ai_patches")
    .update({
      status,
      applied_at: status === "applied" ? new Date().toISOString() : null,
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteAiPatch(id: string): Promise<void> {
  const { error } = await supabase.from("milepost_ai_patches").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function generateAiCodePatch(payload: {
  instruction: string;
  mode?: "manual" | "automatic" | "card_request";
  sourceRequestId?: string;
  autoApply?: boolean;
}): Promise<{ ok: boolean; autoApplied: boolean; patch: AiCodePatchItem | null }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Creator session required.");
  const res = await fetch("/api/admin/ai-coder/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as {
    ok?: boolean;
    autoApplied?: boolean;
    patch?: Record<string, unknown> | null;
    error?: string;
  };
  if (!res.ok) throw new Error(json.error || "AI Coder could not generate patch.");
  return {
    ok: Boolean(json.ok),
    autoApplied: Boolean(json.autoApplied),
    patch: json.patch ? mapAiPatchRow(json.patch) : null,
  };
}

export async function runAiAutopilotSweep(): Promise<{
  ok: boolean;
  processedCount: number;
  addedCards: Array<{ requestId: string; cardName: string; presetId: string }>;
  skippedCount: number;
}> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Creator session required.");
  const res = await fetch("/api/admin/ai-coder/autopilot-sweep", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
  });
  const json = (await res.json()) as {
    ok?: boolean;
    processedCount?: number;
    addedCards?: Array<{ requestId: string; cardName: string; presetId: string }>;
    skippedCount?: number;
    error?: string;
  };
  if (!res.ok) throw new Error(json.error || "Autopilot sweep failed.");
  return {
    ok: Boolean(json.ok),
    processedCount: Number(json.processedCount ?? 0),
    addedCards: Array.isArray(json.addedCards) ? json.addedCards : [],
    skippedCount: Number(json.skippedCount ?? 0),
  };
}

export async function applyAiPatchAction(
  patchId: string,
  action: "apply" | "rollback"
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Creator session required.");
  const res = await fetch("/api/admin/ai-coder/apply", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ patchId, action }),
  });
  const json = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(json.error || `Could not ${action} patch.`);
}

export async function seedSupabaseWorkspace(
  userId: string,
  source: WorkspaceState
): Promise<void> {
  const programIdMap = new Map<string, string>();
  const cardIdMap = new Map<string, string>();

  // 1. Insert programs
  if (source.programs.length > 0) {
    const programPayloads = source.programs.map((p) => {
      const newId = crypto.randomUUID();
      programIdMap.set(p.id, newId);
      return {
        id: newId,
        user_id: userId,
        name: p.name,
        short_name: p.shortName,
        program_type: p.programType,
        unit_name: p.unitName,
        starting_balance: p.startingBalance,
        valuation_cpp: p.valuationCpp,
        transfer_partners: p.transferPartners,
        notes: p.notes,
      };
    });
    const { error } = await supabase.from("milepost_programs").insert(programPayloads);
    if (error) throw new Error(error.message);
  }

  // 2. Insert cards
  const cardPayloads = source.cards
    .map((c) => {
      const mappedProgramId = programIdMap.get(c.programId);
      if (!mappedProgramId) return null;
      const newId = crypto.randomUUID();
      cardIdMap.set(c.id, newId);
      return {
        id: newId,
        user_id: userId,
        program_id: mappedProgramId,
        name: c.name,
        issuer: c.issuer,
        currency: c.currency.toUpperCase(),
        block_size: c.blockSize,
        rounding_mode: c.roundingMode,
        unlock_enabled: c.unlockEnabled,
        unlock_label: c.unlockLabel,
        unlock_target: c.unlockTarget,
        unlock_period: c.unlockPeriod,
        unlock_bonus_type: c.unlockBonusType,
        unlock_lump_sum_points: c.unlockLumpSumPoints,
        stack_enabled: c.stackEnabled,
        stack_name: c.stackName,
        stack_transfer_note: c.stackTransferNote,
        categories: c.categories,
        accent_tone: c.accentTone,
        card_category: c.cardCategory ?? "credit",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (cardPayloads.length > 0) {
    const { error } = await supabase.from("milepost_cards").insert(cardPayloads);
    if (error) throw new Error(error.message);
  }

  // 3. Insert transactions
  const txPayloads = source.transactions
    .map((tx) => {
      const mappedCardId = cardIdMap.get(tx.cardId);
      if (!mappedCardId) return null;
      return {
        id: crypto.randomUUID(),
        user_id: userId,
        card_id: mappedCardId,
        tx_date: tx.txDate,
        merchant: tx.merchant,
        category_key: tx.categoryKey,
        amount: tx.amount,
        stack_rate: tx.stackRate,
        stack_source: tx.stackSource,
        notes: tx.notes,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (txPayloads.length > 0) {
    const { error } = await supabase.from("milepost_transactions").insert(txPayloads);
    if (error) throw new Error(error.message);
  }

  // 4. Insert redemption goals
  const goalPayloads = source.goals
    .map((g) => {
      const mappedProgramId = programIdMap.get(g.programId);
      if (!mappedProgramId) return null;
      return {
        id: crypto.randomUUID(),
        user_id: userId,
        program_id: mappedProgramId,
        title: g.title,
        target_points: g.targetPoints,
        cash_price_estimate: g.cashPriceEstimate,
        target_date: g.targetDate,
        notes: g.notes,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (goalPayloads.length > 0) {
    const { error } = await supabase.from("milepost_goals").insert(goalPayloads);
    if (error) throw new Error(error.message);
  }
}

export async function loadOrSeedWorkspace(
  authUser: User,
  seedCandidate?: WorkspaceState
): Promise<WorkspaceState> {
  const [programsRes, cardsRes, txsRes, goalsRes] = await Promise.all([
    supabase
      .from("milepost_programs")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase
      .from("milepost_cards")
      .select("*")
      .order("created_at", { ascending: true }),
    supabase
      .from("milepost_transactions")
      .select("*")
      .order("tx_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("milepost_goals")
      .select("*")
      .order("created_at", { ascending: true }),
  ]);

  if (programsRes.error) throw new Error(programsRes.error.message);
  if (cardsRes.error) throw new Error(cardsRes.error.message);
  if (txsRes.error) throw new Error(txsRes.error.message);
  if (goalsRes.error) throw new Error(goalsRes.error.message);

  const programs = (programsRes.data ?? []).map((r) =>
    mapProgramRow(r as Record<string, unknown>)
  );
  const cards = (cardsRes.data ?? []).map((r) =>
    mapCardRow(r as Record<string, unknown>)
  );
  const transactions = (txsRes.data ?? []).map((r) =>
    mapTransactionRow(r as Record<string, unknown>)
  );
  const goals = (goalsRes.data ?? []).map((r) =>
    mapGoalRow(r as Record<string, unknown>)
  );

  // Brand-new authenticated user starts cleanly at 0 miles / 0 cards unless they explicitly chose to import guest entries
  if (programs.length === 0 && cards.length === 0) {
    const shouldImportGuest = consumePendingGuestImport();
    const guest = shouldImportGuest ? loadGuestWorkspace() : null;
    const toSeed = seedCandidate ?? guest;
    if (toSeed && (toSeed.programs.length > 0 || toSeed.cards.length > 0)) {
      await seedSupabaseWorkspace(authUser.id, toSeed);
      return loadOrSeedWorkspace(authUser);
    }
    return { programs: [], cards: [], transactions: [], goals: [] };
  }

  consumePendingGuestImport();
  return { programs, cards, transactions, goals };
}

// ---------- CRUD API backed by Supabase Postgres (RLS protected) ----------

export const api = {
  async updateProfile(payload: {
    displayName: string;
    homeCurrency: string;
  }): Promise<{ user: UserProfile }> {
    const userId = await requireUserId();
    const { data: authData } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from("milepost_profiles")
      .upsert(
        {
          user_id: userId,
          display_name: payload.displayName.trim(),
          home_currency: payload.homeCurrency.toUpperCase(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("user_id, display_name, home_currency, created_at")
      .single();

    if (error) throw new Error(error.message);
    return {
      user: {
        id: userId,
        email: authData.user?.email ?? "",
        displayName: data.display_name,
        homeCurrency: data.home_currency,
        createdAt: String(data.created_at),
      },
    };
  },

  async createProgram(
    payload: Omit<LoyaltyProgram, "id" | "createdAt">
  ): Promise<{ program: LoyaltyProgram }> {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("milepost_programs")
      .insert({
        user_id: userId,
        name: payload.name,
        short_name: payload.shortName,
        program_type: payload.programType,
        unit_name: payload.unitName,
        starting_balance: payload.startingBalance,
        valuation_cpp: payload.valuationCpp,
        transfer_partners: payload.transferPartners,
        notes: payload.notes,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { program: mapProgramRow(data as Record<string, unknown>) };
  },

  async updateProgram(
    id: string,
    payload: Omit<LoyaltyProgram, "id" | "createdAt">
  ): Promise<{ program: LoyaltyProgram }> {
    await requireUserId();
    const { data, error } = await supabase
      .from("milepost_programs")
      .update({
        name: payload.name,
        short_name: payload.shortName,
        program_type: payload.programType,
        unit_name: payload.unitName,
        starting_balance: payload.startingBalance,
        valuation_cpp: payload.valuationCpp,
        transfer_partners: payload.transferPartners,
        notes: payload.notes,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { program: mapProgramRow(data as Record<string, unknown>) };
  },

  async deleteProgram(id: string): Promise<{ ok: boolean }> {
    await requireUserId();
    const { error } = await supabase.from("milepost_programs").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async createCard(
    payload: Omit<RewardCard, "id" | "createdAt">
  ): Promise<{ card: RewardCard }> {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("milepost_cards")
      .insert({
        user_id: userId,
        program_id: payload.programId,
        name: payload.name,
        issuer: payload.issuer,
        currency: payload.currency.toUpperCase(),
        block_size: payload.blockSize,
        rounding_mode: payload.roundingMode,
        unlock_enabled: payload.unlockEnabled,
        unlock_label: payload.unlockLabel,
        unlock_target: payload.unlockTarget,
        unlock_period: payload.unlockPeriod,
        unlock_bonus_type: payload.unlockBonusType,
        unlock_lump_sum_points: payload.unlockLumpSumPoints,
        stack_enabled: payload.stackEnabled,
        stack_name: payload.stackName,
        stack_transfer_note: payload.stackTransferNote,
        categories: payload.categories,
        accent_tone: payload.accentTone,
        card_category: payload.cardCategory ?? "credit",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { card: mapCardRow(data as Record<string, unknown>) };
  },

  async deleteCard(id: string): Promise<{ ok: boolean }> {
    await requireUserId();
    const { error } = await supabase.from("milepost_cards").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async createTransaction(
    payload: Omit<RewardTransaction, "id" | "createdAt">
  ): Promise<{ transaction: RewardTransaction }> {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("milepost_transactions")
      .insert({
        user_id: userId,
        card_id: payload.cardId,
        tx_date: payload.txDate,
        merchant: payload.merchant.trim(),
        category_key: payload.categoryKey,
        amount: payload.amount,
        stack_rate: payload.stackRate,
        stack_source: payload.stackSource.trim(),
        notes: payload.notes.trim(),
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { transaction: mapTransactionRow(data as Record<string, unknown>) };
  },

  async deleteTransaction(id: string): Promise<{ ok: boolean }> {
    await requireUserId();
    const { error } = await supabase
      .from("milepost_transactions")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async clearTransactions(): Promise<{ ok: boolean }> {
    const userId = await requireUserId();
    const { error } = await supabase
      .from("milepost_transactions")
      .delete()
      .eq("user_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  },

  async createGoal(
    payload: Omit<RedemptionGoal, "id" | "createdAt">
  ): Promise<{ goal: RedemptionGoal }> {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from("milepost_goals")
      .insert({
        user_id: userId,
        program_id: payload.programId,
        title: payload.title.trim(),
        target_points: payload.targetPoints,
        cash_price_estimate: payload.cashPriceEstimate,
        target_date: payload.targetDate,
        notes: payload.notes.trim(),
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { goal: mapGoalRow(data as Record<string, unknown>) };
  },

  async deleteGoal(id: string): Promise<{ ok: boolean }> {
    await requireUserId();
    const { error } = await supabase.from("milepost_goals").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  },
};

// =========================================================================
// ZERO-PASSWORD AUTOMATED SYNC HUB & SINGAPORE PDPA GOVERNANCE API
// =========================================================================

export interface AutoSyncTokenSummary {
  id: number;
  programId: string;
  programName: string;
  tokenHint: string;
  channels: string[];
  pdpaConsentAt: string;
  pdpaConsentVersion: string;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface AutoSyncCreatedResult {
  programId: string;
  programName: string;
  tokenHint: string;
  webhookUrl: string;
  pdpaConsentAt: string;
  pdpaConsentVersion: string;
  setupGuides: {
    appleShortcut: string;
    androidAuto: string;
    harmonyAuto: string;
    emailForward: string;
  };
}

export interface SyncInboxItem {
  id: number;
  programId: string;
  programName: string;
  parsedBalance: number | null;
  parsedDelta: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
  sourceChannel: string;
  summaryNote: string;
  receivedAt: string;
}

export interface BatchImportedLoyaltyItem {
  brand: string;
  balance: number | null;
  delta: number | null;
  tierStatus: string | null;
  expiryDate: string | null;
  memberIdMasked: string | null;
  note: string;
}

async function getBearerHeader(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Please sign in to enable cloud automated sync.");
  return { Authorization: `Bearer ${token}` };
}

export async function recordPdpaConsent(
  consentScope: string,
  status: "granted" | "withdrawn",
  purposeSummary: string
): Promise<void> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase.from("milepost_pdpa_consents").insert({
    user_id: data.user.id,
    consent_scope: consentScope,
    consent_version: "SG-PDPA-2026-v1",
    status,
    purpose_summary: purposeSummary,
  });
}

export async function fetchAutoSyncTokens(): Promise<AutoSyncTokenSummary[]> {
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) return [];
  const res = await fetch("/api/sync/tokens", {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { tokens?: AutoSyncTokenSummary[] };
  return Array.isArray(json.tokens) ? json.tokens : [];
}

export async function createAutoSyncToken(payload: {
  programId: string;
  programName: string;
  channels?: string[];
}): Promise<AutoSyncCreatedResult> {
  const headers = await getBearerHeader();
  await recordPdpaConsent(
    `loyalty_auto_sync:${payload.programId}`,
    "granted",
    `Zero-password automated loyalty point status sync for ${payload.programName} under Singapore PDPA 2012 (Zero raw text retention).`
  ).catch(() => {});

  const res = await fetch("/api/sync/tokens", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      programId: payload.programId,
      programName: payload.programName,
      channels: payload.channels,
      pdpaConsentAccepted: true,
    }),
  });
  const json = (await res.json()) as AutoSyncCreatedResult & { error?: string };
  if (!res.ok) throw new Error(json.error || "Could not create automated sync bridge.");
  return json;
}

export async function revokeAutoSyncToken(programId: string, programName = ""): Promise<void> {
  const headers = await getBearerHeader();
  await fetch(`/api/sync/tokens/${encodeURIComponent(programId)}`, {
    method: "DELETE",
    headers,
  });
  await recordPdpaConsent(
    `loyalty_auto_sync:${programId}`,
    "withdrawn",
    `Withdrew automated sync consent and revoked personal sync key for ${programName || programId}.`
  ).catch(() => {});
}

export async function fetchPendingSyncInbox(): Promise<SyncInboxItem[]> {
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) return [];
  const res = await fetch("/api/sync/inbox", {
    headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as { items?: SyncInboxItem[] };
  return Array.isArray(json.items) ? json.items : [];
}

export async function acknowledgeSyncInbox(ids: number[]): Promise<void> {
  if (!ids.length) return;
  const { data } = await supabase.auth.getSession();
  if (!data.session?.access_token) return;
  await fetch("/api/sync/inbox/ack", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ids }),
  });
}

export async function pushLiveAlertToWebhook(
  webhookUrl: string,
  payload: { rawText?: string; balance?: number; delta?: number; channel?: string }
): Promise<{
  ok: boolean;
  parsedBalance: number | null;
  parsedDelta: number | null;
  programName?: string;
  error?: string;
}> {
  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    parsedBalance?: number | null;
    parsedDelta?: number | null;
    programName?: string;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || "Live sync push failed.");
  return {
    ok: Boolean(data.ok),
    parsedBalance: typeof data.parsedBalance === "number" ? data.parsedBalance : null,
    parsedDelta: typeof data.parsedDelta === "number" ? data.parsedDelta : null,
    programName: data.programName,
  };
}

export async function batchImportStatements(
  fileName: string,
  content: string
): Promise<BatchImportedLoyaltyItem[]> {
  const res = await fetch("/api/sync/batch-import", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fileName, content }),
  });
  const json = (await res.json()) as { items?: BatchImportedLoyaltyItem[]; error?: string };
  if (!res.ok) throw new Error(json.error || "Could not parse statement file.");
  return Array.isArray(json.items) ? json.items : [];
}

export async function purgeAllPdpaSyncData(): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch("/api/pdpa/purge-sync-data", { method: "POST", headers });
  if (!res.ok) throw new Error("Could not purge automated sync tokens.");
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    await supabase.from("milepost_program_links").delete().eq("user_id", data.user.id);
    await recordPdpaConsent(
      "all_loyalty_sync_linkages",
      "withdrawn",
      "User executed 1-click Singapore PDPA full sync linkage & token erasure."
    ).catch(() => {});
  }
}
