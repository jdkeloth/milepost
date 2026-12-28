import type { User } from "@supabase/supabase-js";
import type {
  CardCategory,
  LoyaltyProgram,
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
  createDemoWorkspace,
  type CardPreset,
  type ProgramPreset,
} from "../../shared/presets.ts";
import { supabase } from "./supabase.ts";

export interface GlobalAppSettings {
  holidayThemesEnabled: boolean;
  activeThemeMode: string;
  disabledCountries: string[];
  announcementBanner: string;
  catalogVersion: number;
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

export const DEFAULT_APP_SETTINGS: GlobalAppSettings = {
  holidayThemesEnabled: true,
  activeThemeMode: "auto",
  disabledCountries: [],
  announcementBanner: "",
  catalogVersion: 1,
};

export async function fetchAppSettings(): Promise<GlobalAppSettings> {
  const { data, error } = await supabase
    .from("milepost_app_settings")
    .select("*")
    .eq("id", "global")
    .maybeSingle();

  if (error || !data) return DEFAULT_APP_SETTINGS;

  return {
    holidayThemesEnabled: Boolean(data.holiday_themes_enabled),
    activeThemeMode: String(data.active_theme_mode || "auto"),
    disabledCountries: Array.isArray(data.disabled_countries)
      ? (data.disabled_countries as string[])
      : [],
    announcementBanner: String(data.announcement_banner || ""),
    catalogVersion: Number(data.catalog_version || 1),
  };
}

export async function checkIsCreator(): Promise<boolean> {
  const { data, error } = await supabase
    .from("milepost_admins")
    .select("email")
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

  const { data, error } = await supabase
    .from("milepost_app_settings")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return {
    holidayThemesEnabled: Boolean(data.holiday_themes_enabled),
    activeThemeMode: String(data.active_theme_mode || "auto"),
    disabledCountries: Array.isArray(data.disabled_countries)
      ? (data.disabled_countries as string[])
      : [],
    announcementBanner: String(data.announcement_banner || ""),
    catalogVersion: Number(data.catalog_version || 1),
  };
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
const PENDING_IMPORT_KEY = "milepost_pending_guest_import_v1";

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
    return localStorage.getItem(GUEST_CURRENCY_KEY) || "SGD";
  } catch {
    return "SGD";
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
    .select("user_id, display_name, home_currency, created_at")
    .eq("user_id", authUser.id)
    .maybeSingle();

  if (existing) {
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
        display_name: fallbackName,
        home_currency: fallbackCurrency,
      },
      { onConflict: "user_id" }
    )
    .select("user_id, display_name, home_currency, created_at")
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
  };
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

  // First-time authenticated user: seed either their guest workspace or starter demo presets
  if (programs.length === 0 && cards.length === 0) {
    const shouldImportGuest = consumePendingGuestImport();
    const guest = shouldImportGuest ? loadGuestWorkspace() : null;
    const toSeed = seedCandidate ?? guest ?? createDemoWorkspace();
    await seedSupabaseWorkspace(authUser.id, toSeed);
    return loadOrSeedWorkspace(authUser);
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
