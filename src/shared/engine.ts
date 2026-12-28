import type {
  CapUsageSummary,
  CardCategory,
  CardMetrics,
  ComputedTransaction,
  LoyaltyProgram,
  PortfolioSummary,
  ProgramMetrics,
  RewardCard,
  WorkspaceState,
} from "./types.ts";

export const CURRENCY_SYMBOLS: Record<string, string> = {
  SGD: "S$",
  USD: "$",
  GBP: "£",
  EUR: "€",
  AUD: "A$",
  HKD: "HK$",
  JPY: "¥",
  CAD: "C$",
  MYR: "RM",
  AED: "AED ",
  INR: "₹",
  NZD: "NZ$",
  CHF: "CHF ",
  THB: "฿",
  KRW: "₩",
  TWD: "NT$",
};

// Reference FX rates relative to USD for multi-currency portfolio valuation estimates
const RATES_TO_USD: Record<string, number> = {
  USD: 1,
  SGD: 0.745,
  GBP: 1.27,
  EUR: 1.08,
  AUD: 0.65,
  HKD: 0.128,
  JPY: 0.0066,
  CAD: 0.73,
  MYR: 0.225,
  AED: 0.272,
  INR: 0.0118,
  NZD: 0.59,
  CHF: 1.13,
  THB: 0.029,
  KRW: 0.00072,
  TWD: 0.031,
};

export function convertCurrency(amount: number, from: string, to: string): number {
  if (from === to) return amount;
  const fromRate = RATES_TO_USD[from] ?? 1;
  const toRate = RATES_TO_USD[to] ?? 1;
  return (amount * fromRate) / toRate;
}

export function formatMoney(amount: number, currency = "SGD", decimals = 2): string {
  const sym = CURRENCY_SYMBOLS[currency] ?? `${currency} `;
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sym}${formatted}`;
}

export function formatPoints(points: number): string {
  return Math.round(points).toLocaleString("en-US");
}

export function computeBlockSpend(
  amount: number,
  blockSize: number,
  roundingMode: "floor" | "round" | "exact"
): { qualifyingSpend: number; wastedSpend: number } {
  if (amount <= 0) return { qualifyingSpend: 0, wastedSpend: 0 };
  if (roundingMode === "exact" || blockSize <= 0) {
    return { qualifyingSpend: amount, wastedSpend: 0 };
  }
  if (roundingMode === "round") {
    const qualifying = Math.round(amount / blockSize) * blockSize;
    return {
      qualifyingSpend: qualifying,
      wastedSpend: Math.max(0, amount - qualifying),
    };
  }
  // Floor block rounding (e.g. UOB & DBS S$5 block)
  const qualifying = Math.floor(amount / blockSize) * blockSize;
  return {
    qualifyingSpend: qualifying,
    wastedSpend: Math.max(0, amount - qualifying),
  };
}

export function previewSingleTransaction(
  card: RewardCard,
  categoryKey: string,
  amount: number,
  stackRate = 0,
  alreadyUsedMonthlyCap = 0
): {
  qualifyingSpend: number;
  wastedSpend: number;
  statementPoints: number;
  stackPoints: number;
  deferredPoints: number;
  capOverflowAmount: number;
  totalPointsIfUnlocked: number;
  effectiveRate: number;
} {
  const category =
    card.categories.find((c) => c.key === categoryKey) ??
    card.categories[card.categories.length - 1] ?? {
      key: "general",
      label: "General Spend",
      rate: 1,
      deferredRate: 0,
      countsTowardUnlock: false,
    };

  const { qualifyingSpend, wastedSpend } = computeBlockSpend(
    amount,
    card.blockSize,
    card.roundingMode
  );

  let bonusQualifying = qualifyingSpend;
  let overflowQualifying = 0;

  if (category.monthlyCapSpend && category.monthlyCapSpend > 0) {
    const remainingCap = Math.max(0, category.monthlyCapSpend - alreadyUsedMonthlyCap);
    const cappedAmount = Math.min(amount, remainingCap);
    const { qualifyingSpend: cappedQual } = computeBlockSpend(
      cappedAmount,
      card.blockSize,
      card.roundingMode
    );
    bonusQualifying = Math.min(qualifyingSpend, cappedQual);
    overflowQualifying = Math.max(0, qualifyingSpend - bonusQualifying);
  }

  const baseAfterCap = category.baseRateAfterCap ?? 0.4;
  const statementPoints =
    Math.round(bonusQualifying * category.rate) +
    Math.round(overflowQualifying * baseAfterCap);

  const deferredPoints = Math.round(bonusQualifying * (category.deferredRate || 0));

  // Instant app / portal stack (e.g. Kris+ rounds down to whole mile on exact spend before card block rounding)
  const stackPoints = stackRate > 0 ? Math.floor(amount * stackRate) : 0;

  const totalPointsIfUnlocked = statementPoints + stackPoints + deferredPoints;
  const effectiveRate = amount > 0 ? totalPointsIfUnlocked / amount : 0;

  return {
    qualifyingSpend,
    wastedSpend,
    statementPoints,
    stackPoints,
    deferredPoints,
    capOverflowAmount: overflowQualifying,
    totalPointsIfUnlocked,
    effectiveRate,
  };
}

export function computePortfolio(
  state: WorkspaceState,
  homeCurrency = "SGD",
  referenceMonth?: string
): PortfolioSummary {
  const programById = new Map<string, LoyaltyProgram>();
  for (const p of state.programs) programById.set(p.id, p);

  const cardById = new Map<string, RewardCard>();
  for (const c of state.cards) cardById.set(c.id, c);

  const currentMonth = referenceMonth ?? new Date().toISOString().slice(0, 7);

  // First pass: calculate unlock spend per card (chronologically independent for annual/welcome targets)
  const unlockSpendByCard = new Map<string, number>();
  for (const tx of state.transactions) {
    const card = cardById.get(tx.cardId);
    if (!card || !card.unlockEnabled) continue;
    const cat = card.categories.find((c) => c.key === tx.categoryKey);
    if (!cat?.countsTowardUnlock) continue;
    if (card.unlockPeriod === "monthly" && !tx.txDate.startsWith(currentMonth)) {
      continue;
    }
    unlockSpendByCard.set(card.id, (unlockSpendByCard.get(card.id) ?? 0) + tx.amount);
  }

  // Sort chronologically for accurate monthly cap consumption
  const sortedTxs = [...state.transactions].sort((a, b) => {
    if (a.txDate !== b.txDate) return a.txDate.localeCompare(b.txDate);
    return a.createdAt.localeCompare(b.createdAt);
  });

  // Track monthly cap usage: `${cardId}::${capKey}::${YYYY-MM}` -> cumulative spend
  const capUsage = new Map<string, number>();
  const computedTransactions: ComputedTransaction[] = [];

  const cardAccum = new Map<
    string,
    {
      totalSpend: number;
      totalWastedSpend: number;
      statementPoints: number;
      stackPoints: number;
      rawDeferredPoints: number;
      transactionCount: number;
    }
  >();

  for (const card of state.cards) {
    cardAccum.set(card.id, {
      totalSpend: 0,
      totalWastedSpend: 0,
      statementPoints: 0,
      stackPoints: 0,
      rawDeferredPoints: 0,
      transactionCount: 0,
    });
  }

  for (const tx of sortedTxs) {
    const card = cardById.get(tx.cardId);
    if (!card) continue;
    const program = programById.get(card.programId);
    if (!program) continue;

    const category: CardCategory =
      card.categories.find((c) => c.key === tx.categoryKey) ??
      card.categories[card.categories.length - 1] ?? {
        key: tx.categoryKey,
        label: tx.categoryKey,
        rate: 1,
        deferredRate: 0,
        countsTowardUnlock: false,
      };

    const month = tx.txDate.slice(0, 7);
    const capKey = category.capGroup || category.key;
    const mapKey = `${card.id}::${capKey}::${month}`;
    const usedBefore = capUsage.get(mapKey) ?? 0;

    const calc = previewSingleTransaction(
      card,
      category.key,
      tx.amount,
      tx.stackRate || 0,
      usedBefore
    );

    if (category.monthlyCapSpend && category.monthlyCapSpend > 0) {
      capUsage.set(mapKey, usedBefore + tx.amount);
    }

    const unlockSpend = unlockSpendByCard.get(card.id) ?? 0;
    const isUnlocked = !card.unlockEnabled || unlockSpend >= card.unlockTarget;
    const effectiveDeferred = isUnlocked ? calc.deferredPoints : 0;
    const totalEffectivePoints =
      calc.statementPoints + calc.stackPoints + effectiveDeferred;

    computedTransactions.push({
      tx,
      card,
      program,
      category,
      qualifyingSpend: calc.qualifyingSpend,
      wastedSpend: calc.wastedSpend,
      statementPoints: calc.statementPoints,
      stackPoints: calc.stackPoints,
      deferredPoints: calc.deferredPoints,
      deferredUnlocked: isUnlocked,
      capOverflowAmount: calc.capOverflowAmount,
      totalEffectivePoints,
      effectiveRate: tx.amount > 0 ? totalEffectivePoints / tx.amount : 0,
    });

    const acc = cardAccum.get(card.id)!;
    acc.totalSpend += tx.amount;
    acc.totalWastedSpend += calc.wastedSpend;
    acc.statementPoints += calc.statementPoints;
    acc.stackPoints += calc.stackPoints;
    acc.rawDeferredPoints += calc.deferredPoints;
    acc.transactionCount += 1;
  }

  // Build CardMetrics
  const cardMetricsMap: Record<string, CardMetrics> = {};
  for (const card of state.cards) {
    const program = programById.get(card.programId);
    if (!program) continue;
    const acc = cardAccum.get(card.id)!;
    const unlockSpend = unlockSpendByCard.get(card.id) ?? 0;
    const unlockUnlocked = card.unlockEnabled && unlockSpend >= card.unlockTarget;
    const unlockProgressPct =
      card.unlockEnabled && card.unlockTarget > 0
        ? Math.min(100, (unlockSpend / card.unlockTarget) * 100)
        : 0;

    const unlockedDeferredPoints =
      !card.unlockEnabled || unlockUnlocked ? acc.rawDeferredPoints : 0;
    const unlockLumpSumAwarded =
      card.unlockEnabled && card.unlockBonusType === "lump_sum" && unlockUnlocked
        ? card.unlockLumpSumPoints
        : 0;

    const totalEffectivePoints =
      acc.statementPoints +
      acc.stackPoints +
      unlockedDeferredPoints +
      unlockLumpSumAwarded;

    // Collect distinct monthly caps for current month (or latest transaction month on this card)
    const cardLatestMonth =
      sortedTxs
        .filter((t) => t.cardId === card.id)
        .map((t) => t.txDate.slice(0, 7))
        .pop() ?? currentMonth;

    const seenCaps = new Set<string>();
    const currentMonthCaps: CapUsageSummary[] = [];
    for (const cat of card.categories) {
      if (!cat.monthlyCapSpend || cat.monthlyCapSpend <= 0) continue;
      const capKey = cat.capGroup || cat.key;
      if (seenCaps.has(capKey)) continue;
      seenCaps.add(capKey);
      const used = capUsage.get(`${card.id}::${capKey}::${cardLatestMonth}`) ?? 0;
      const label = cat.capGroup
        ? card.categories
            .filter((c) => c.capGroup === cat.capGroup)
            .map((c) => c.label.split(" ")[0])
            .slice(0, 3)
            .join(" / ") + " Cap"
        : `${cat.label} Cap`;
      currentMonthCaps.push({
        capKey,
        label,
        month: cardLatestMonth,
        used,
        limit: cat.monthlyCapSpend,
        percent: Math.min(100, (used / cat.monthlyCapSpend) * 100),
        exceeded: used >= cat.monthlyCapSpend,
      });
    }

    cardMetricsMap[card.id] = {
      card,
      program,
      totalSpend: acc.totalSpend,
      totalWastedSpend: acc.totalWastedSpend,
      statementPoints: acc.statementPoints,
      stackPoints: acc.stackPoints,
      rawDeferredPoints: acc.rawDeferredPoints,
      unlockedDeferredPoints,
      unlockSpend,
      unlockUnlocked,
      unlockProgressPct,
      unlockLumpSumAwarded,
      totalEffectivePoints,
      effectiveRate: acc.totalSpend > 0 ? totalEffectivePoints / acc.totalSpend : 0,
      transactionCount: acc.transactionCount,
      currentMonthCaps,
    };
  }

  // Build ProgramMetrics
  const programMetricsMap: Record<string, ProgramMetrics> = {};
  for (const program of state.programs) {
    const programCards = state.cards.filter((c) => c.programId === program.id);
    let earnedStatement = 0;
    let earnedStack = 0;
    let earnedDeferredUnlocked = 0;
    let earnedDeferredPending = 0;
    let earnedMilestoneLumpSum = 0;

    for (const c of programCards) {
      const m = cardMetricsMap[c.id];
      if (!m) continue;
      earnedStatement += m.statementPoints;
      earnedStack += m.stackPoints;
      earnedDeferredUnlocked += m.unlockedDeferredPoints;
      earnedDeferredPending += Math.max(0, m.rawDeferredPoints - m.unlockedDeferredPoints);
      earnedMilestoneLumpSum += m.unlockLumpSumAwarded;
    }

    const totalCurrentBalance =
      program.startingBalance +
      earnedStatement +
      earnedStack +
      earnedDeferredUnlocked +
      earnedMilestoneLumpSum;

    const estimatedValue = (totalCurrentBalance * program.valuationCpp) / 100;

    programMetricsMap[program.id] = {
      program,
      startingBalance: program.startingBalance,
      earnedStatement,
      earnedStack,
      earnedDeferredUnlocked,
      earnedDeferredPending,
      earnedMilestoneLumpSum,
      totalCurrentBalance,
      estimatedValue,
      cardCount: programCards.length,
    };
  }

  // Aggregate Portfolio Totals
  let totalPointsAcrossPrograms = 0;
  let totalStatementPoints = 0;
  let totalStackPoints = 0;
  let totalDeferredUnlocked = 0;
  let totalDeferredPending = 0;
  let totalMilestoneLumpSum = 0;
  let totalEstimatedValue = 0;

  for (const pm of Object.values(programMetricsMap)) {
    totalPointsAcrossPrograms += pm.totalCurrentBalance;
    totalStatementPoints += pm.earnedStatement;
    totalStackPoints += pm.earnedStack;
    totalDeferredUnlocked += pm.earnedDeferredUnlocked;
    totalDeferredPending += pm.earnedDeferredPending;
    totalMilestoneLumpSum += pm.earnedMilestoneLumpSum;
    totalEstimatedValue += pm.estimatedValue;
  }

  let totalSpendHomeCurrency = 0;
  let totalWastedHomeCurrency = 0;
  for (const cm of Object.values(cardMetricsMap)) {
    totalSpendHomeCurrency += convertCurrency(
      cm.totalSpend,
      cm.card.currency,
      homeCurrency
    );
    totalWastedHomeCurrency += convertCurrency(
      cm.totalWastedSpend,
      cm.card.currency,
      homeCurrency
    );
  }

  const totalEarnedPoints =
    totalStatementPoints +
    totalStackPoints +
    totalDeferredUnlocked +
    totalMilestoneLumpSum;

  const blendedEffectiveRate =
    totalSpendHomeCurrency > 0 ? totalEarnedPoints / totalSpendHomeCurrency : 0;

  return {
    computedTransactions,
    cardMetricsMap,
    programMetricsMap,
    totalPointsAcrossPrograms,
    totalEarnedPoints,
    totalStatementPoints,
    totalStackPoints,
    totalDeferredUnlocked,
    totalDeferredPending,
    totalMilestoneLumpSum,
    totalSpendHomeCurrency,
    totalWastedHomeCurrency,
    blendedEffectiveRate,
    totalEstimatedValue,
  };
}
