export type ProgramType = "airline" | "bank" | "hotel" | "travel";
export type UnitName = "miles" | "points";
export type RoundingMode = "floor" | "round" | "exact";
export type UnlockPeriod = "annual" | "monthly" | "welcome";
export type UnlockBonusType = "deferred_rate" | "lump_sum";
export type AccentTone = "forest" | "ochre" | "slate" | "terracotta" | "ink";
export type CardProductType = "credit" | "debit" | "loyalty";
export type ProgramSyncMethod = "manual" | "ai_statement" | "webhook" | "portal";
export type ProgramSyncStatus = "linked" | "synced" | "needs_refresh";

export interface ProgramSyncHistoryEntry {
  syncedAt: string;
  balance: number;
  delta: number;
  method: ProgramSyncMethod;
  note: string;
}

export interface ProgramAccountLink {
  id: string;
  programId: string;
  programName: string;
  memberIdMasked: string;
  tierStatus: string;
  syncedBalance: number;
  pointsExpiryDate: string; // YYYY-MM-DD or ""
  syncMethod: ProgramSyncMethod;
  syncStatus: ProgramSyncStatus;
  syncToken: string;
  portalUrl: string;
  lastSyncedAt: string;
  syncHistory: ProgramSyncHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  homeCurrency: string;
  createdAt: string;
  accountStatus?: "active" | "suspended";
  onboardingCompleted?: boolean;
}

export interface LoyaltyProgram {
  id: string;
  name: string;
  shortName: string;
  programType: ProgramType;
  unitName: UnitName;
  startingBalance: number;
  valuationCpp: number; // cents per point/mile in home currency (e.g. 1.8 = $0.018/mile)
  transferPartners: string[];
  notes: string;
  createdAt: string;
}

export interface CardCategory {
  key: string;
  label: string;
  groupTag?: "flights" | "dining" | "online" | "transport" | "groceries" | "hotel" | "portal" | "general";
  rate: number; // Statement / immediate card earn rate (mpd / ppd)
  deferredRate: number; // Bonus rate credited after milestone unlock (e.g. 1.2 on KF UOB)
  countsTowardUnlock: boolean;
  isStackCategory?: boolean; // Automatically opens portal/app stack selector (e.g. Kris+)
  monthlyCapSpend?: number; // 0 or undefined = uncapped
  capGroup?: string; // Optional shared monthly cap pool key
  baseRateAfterCap?: number; // Rate applied after monthly cap is exhausted
}

export interface RewardCard {
  id: string;
  programId: string;
  name: string;
  issuer: string;
  currency: string;
  blockSize: number; // e.g. 5 for S$5 block, 1 for $1 block, 0 for exact
  roundingMode: RoundingMode;
  unlockEnabled: boolean;
  unlockLabel: string;
  unlockTarget: number;
  unlockPeriod: UnlockPeriod;
  unlockBonusType: UnlockBonusType;
  unlockLumpSumPoints: number;
  stackEnabled: boolean;
  stackName: string;
  stackTransferNote: string;
  categories: CardCategory[];
  accentTone: AccentTone;
  cardCategory?: CardProductType;
  createdAt: string;
}

export interface RewardTransaction {
  id: string;
  cardId: string;
  txDate: string; // YYYY-MM-DD
  merchant: string;
  categoryKey: string;
  amount: number;
  stackRate: number; // Extra portal / app rate (e.g. 6.0 mpd on Kris+ or 4x Rakuten)
  stackSource: string; // e.g. "Kris+", "Rakuten", "Airline eStore"
  notes: string;
  createdAt: string;
}

export interface RedemptionGoal {
  id: string;
  programId: string;
  title: string;
  targetPoints: number;
  cashPriceEstimate: number; // In home currency, for calculating implied cpp
  targetDate: string;
  notes: string;
  createdAt: string;
}

export interface WorkspaceState {
  programs: LoyaltyProgram[];
  cards: RewardCard[];
  transactions: RewardTransaction[];
  goals: RedemptionGoal[];
}

export interface ComputedTransaction {
  tx: RewardTransaction;
  card: RewardCard;
  program: LoyaltyProgram;
  category: CardCategory;
  qualifyingSpend: number;
  wastedSpend: number;
  statementPoints: number;
  stackPoints: number;
  deferredPoints: number;
  deferredUnlocked: boolean;
  capOverflowAmount: number;
  totalEffectivePoints: number;
  effectiveRate: number;
}

export interface CapUsageSummary {
  capKey: string;
  label: string;
  month: string;
  used: number;
  limit: number;
  percent: number;
  exceeded: boolean;
}

export interface CardMetrics {
  card: RewardCard;
  program: LoyaltyProgram;
  totalSpend: number;
  totalWastedSpend: number;
  statementPoints: number;
  stackPoints: number;
  rawDeferredPoints: number;
  unlockedDeferredPoints: number;
  unlockSpend: number;
  unlockUnlocked: boolean;
  unlockProgressPct: number;
  unlockLumpSumAwarded: number;
  totalEffectivePoints: number;
  effectiveRate: number;
  transactionCount: number;
  currentMonthCaps: CapUsageSummary[];
}

export interface ProgramMetrics {
  program: LoyaltyProgram;
  startingBalance: number;
  earnedStatement: number;
  earnedStack: number;
  earnedDeferredUnlocked: number;
  earnedDeferredPending: number;
  earnedMilestoneLumpSum: number;
  totalCurrentBalance: number;
  estimatedValue: number;
  cardCount: number;
}

export interface PortfolioSummary {
  computedTransactions: ComputedTransaction[];
  cardMetricsMap: Record<string, CardMetrics>;
  programMetricsMap: Record<string, ProgramMetrics>;
  totalPointsAcrossPrograms: number;
  totalEarnedPoints: number;
  totalStatementPoints: number;
  totalStackPoints: number;
  totalDeferredUnlocked: number;
  totalDeferredPending: number;
  totalMilestoneLumpSum: number;
  totalSpendHomeCurrency: number;
  totalWastedHomeCurrency: number;
  blendedEffectiveRate: number;
  totalEstimatedValue: number;
}
