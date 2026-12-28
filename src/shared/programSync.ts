export interface ProgramPortalInfo {
  portalUrl: string;
  portalLabel: string;
  memberIdLabel: string;
  memberIdExample: string;
  suggestedTiers: string[];
  syncTip: string;
}

const PORTAL_BY_KEY: Record<string, ProgramPortalInfo> = {
  yuu: {
    portalUrl: "https://www.yuu.sg",
    portalLabel: "Open yuu Rewards Portal / App",
    memberIdLabel: "yuu Member ID (last 4 digits)",
    memberIdExample: "•••• 4821",
    suggestedTiers: ["yuu Member", "DBS yuu Cardholder", "PAssion POSB yuu Member"],
    syncTip:
      "Open the yuu App → Home screen to see your live yuu Points balance, or paste a screenshot/summary text below to auto-sync.",
  },
  krisflyer: {
    portalUrl: "https://www.singaporeair.com/en_UK/ppsclub-krisflyer/",
    portalLabel: "Open Singapore Airlines KrisFlyer",
    memberIdLabel: "KrisFlyer Membership # (last 4)",
    memberIdExample: "•••• 9042",
    suggestedTiers: [
      "KrisFlyer Member",
      "KrisFlyer Elite Silver",
      "KrisFlyer Elite Gold",
      "PPS Club",
      "Solitaire PPS Club",
    ],
    syncTip:
      "Copy your KrisFlyer statement summary or enter the miles shown in the SingaporeAir / Kris+ app to reconcile your balance.",
  },
  posb: {
    portalUrl: "https://www.posb.com.sg/personal/cards/default.page",
    portalLabel: "Open POSB digibank Rewards",
    memberIdLabel: "POSB Card / Account Label",
    memberIdExample: "POSB Everyday •••• 1108",
    suggestedTiers: ["POSB Everyday Member", "PAssion POSB Member", "POSB Treasures"],
    syncTip:
      "Check your non-expiring Daily$ balance inside DBS/POSB digibank → Rewards, then sync here.",
  },
  takashimaya: {
    portalUrl: "https://www.takashimaya.com.sg/takashimaya-card/",
    portalLabel: "Open Takashimaya Card Portal",
    memberIdLabel: "Takashimaya Card (last 4)",
    memberIdExample: "•••• 0388",
    suggestedTiers: ["Takashimaya Cardholder", "Takashimaya Prestige"],
    syncTip:
      "Check your Takashimaya Bonus Points balance on your DBS statement or at Takashimaya Customer Service (100 pts = S$30 voucher).",
  },
  safra: {
    portalUrl: "https://www.safra.sg/membership/safrapoints",
    portalLabel: "Open SAFRA Member Portal / m.safra",
    memberIdLabel: "SAFRA Member ID (last 4)",
    memberIdExample: "•••• 7731",
    suggestedTiers: ["SAFRA Ordinary Member", "SAFRA Associate", "SAFRA Life Member"],
    syncTip:
      "Check your SAFRAPOINTS in the SAFRA app and SAFRA$ rebate in DBS digibank to keep both balances in sync.",
  },
  dbs: {
    portalUrl: "https://www.dbs.com.sg/personal/cards/rewards/default.page",
    portalLabel: "Open DBS Rewards / digibank",
    memberIdLabel: "DBS Rewards Account Label",
    memberIdExample: "DBS digibank •••• 3190",
    suggestedTiers: ["DBS Cardholder", "DBS Treasures", "DBS Treasures Private Client"],
    syncTip:
      "Open DBS digibank → Rewards to view your current DBS Points or Cashback balance (1 DBS Point = 2 airline miles).",
  },
  ocbc: {
    portalUrl: "https://www.ocbc.com/personal-banking/cards/rewards",
    portalLabel: "Open OCBC Digital Rewards",
    memberIdLabel: "OCBC Rewards Label",
    memberIdExample: "OCBC Digital •••• 5210",
    suggestedTiers: ["OCBC Cardholder", "OCBC Premier Banking"],
    syncTip:
      "Check your OCBC$ / Travel$ / FRANK cashback inside OCBC Digital → Rewards & sync here.",
  },
  "everyday-rewards": {
    portalUrl: "https://www.everyday.com.au",
    portalLabel: "Open Woolworths Everyday Rewards",
    memberIdLabel: "Everyday Rewards Card (last 4)",
    memberIdExample: "•••• 6640",
    suggestedTiers: ["Everyday Rewards Member", "Everyday Extra Subscriber"],
    syncTip:
      "Check your points total in the Everyday Rewards app (every 2,000 pts auto-converts to 1,000 Qantas Points or A$10 off).",
  },
  flybuys: {
    portalUrl: "https://www.flybuys.com.au",
    portalLabel: "Open Flybuys Australia",
    memberIdLabel: "Flybuys Card (last 4)",
    memberIdExample: "•••• 8291",
    suggestedTiers: ["Flybuys Member", "OnePass Member"],
    syncTip:
      "Open the Flybuys app to check your current points balance and transfer status to Velocity.",
  },
  qantas: {
    portalUrl: "https://www.qantas.com/au/en/frequent-flyer.html",
    portalLabel: "Open Qantas Frequent Flyer",
    memberIdLabel: "Qantas FF # (last 4)",
    memberIdExample: "•••• 4321",
    suggestedTiers: ["Bronze", "Silver", "Gold", "Platinum", "Platinum One", "Points Club"],
    syncTip:
      "View your Qantas Points balance and Status Credits in the Qantas app, then paste or enter it here to sync.",
  },
  velocity: {
    portalUrl: "https://www.velocityfrequentflyer.com",
    portalLabel: "Open Velocity Frequent Flyer",
    memberIdLabel: "Velocity # (last 4)",
    memberIdExample: "•••• 2190",
    suggestedTiers: ["Red", "Silver", "Gold", "Platinum"],
    syncTip:
      "Check your Velocity Points total in the Velocity app or web portal and reconcile here.",
  },
  asiamiles: {
    portalUrl: "https://www.cathaypacific.com/cx/en_HK/membership.html",
    portalLabel: "Open Cathay Membership",
    memberIdLabel: "Cathay Membership # (last 4)",
    memberIdExample: "•••• 3901",
    suggestedTiers: ["Green", "Silver", "Gold", "Diamond"],
    syncTip:
      "Open the Cathay app to check your Asia Miles and activity-based 18-month expiry date.",
  },
  avios: {
    portalUrl: "https://www.britishairways.com/travel/home/public/en_gb/",
    portalLabel: "Open British Airways / Avios Club",
    memberIdLabel: "Executive Club # (last 4)",
    memberIdExample: "•••• 7802",
    suggestedTiers: ["Blue", "Bronze", "Silver", "Gold"],
    syncTip:
      "Combine your BA, Qatar, Iberia, and Aer Lingus Avios totals or sync directly from your BA Club dashboard.",
  },
  chase: {
    portalUrl: "https://ultimaterewards.chase.com",
    portalLabel: "Open Chase Ultimate Rewards",
    memberIdLabel: "Chase Account Label",
    memberIdExample: "Sapphire •••• 1004",
    suggestedTiers: ["Chase Cardholder", "Sapphire Preferred", "Sapphire Reserve"],
    syncTip:
      "Open Chase Ultimate Rewards to see your pooled points total across all Sapphire & Freedom cards.",
  },
  amex: {
    portalUrl: "https://global.americanexpress.com/rewards",
    portalLabel: "Open Amex Membership Rewards",
    memberIdLabel: "Amex Card (last 4)",
    memberIdExample: "•••• 7997",
    suggestedTiers: ["Member", "Gold Card Member", "Platinum Card Member", "Centurion"],
    syncTip:
      "View your Membership Rewards balance inside the Amex app → Membership tab and sync here.",
  },
  hsbc: {
    portalUrl: "https://www.hsbc.com.sg/credit-cards/rewards/",
    portalLabel: "Open HSBC Rewards",
    memberIdLabel: "HSBC Account Label",
    memberIdExample: "HSBC •••• 8812",
    suggestedTiers: ["HSBC Cardholder", "HSBC Everyday+", "HSBC Premier", "HSBC Jade"],
    syncTip:
      "Check your HSBC Rewards Points or Everyday+ Cashback in the HSBC mobile app and sync here.",
  },
  citi: {
    portalUrl: "https://www.citibank.com.sg/rewards/",
    portalLabel: "Open Citi ThankYou / Rewards",
    memberIdLabel: "Citi Account Label",
    memberIdExample: "Citi •••• 5019",
    suggestedTiers: ["Citi Cardholder", "Citigold", "Citigold Private Client"],
    syncTip:
      "View your Citi ThankYou Points or Citi Miles inside the Citi Mobile App and sync here.",
  },
  commbank: {
    portalUrl: "https://www.commbank.com.au/awards.html",
    portalLabel: "Open CommBank Awards / Yello",
    memberIdLabel: "CommBank Label",
    memberIdExample: "CommBank •••• 9914",
    suggestedTiers: ["CommBank Yello", "CommBank Yello Plus", "Awards Member"],
    syncTip:
      "Open the CommBank app → Awards & Yello to inspect your points and sync here.",
  },
  "scene-plus": {
    portalUrl: "https://www.sceneplus.ca",
    portalLabel: "Open Scene+ Canada",
    memberIdLabel: "Scene+ # (last 4)",
    memberIdExample: "•••• 6420",
    suggestedTiers: ["Scene+ Member", "Scotiabank Scene+ Holder"],
    syncTip:
      "Open the Scene+ app to view your balance (every 100 pts = C$1 toward travel, groceries, or movies).",
  },
  maybank: {
    portalUrl: "https://www.maybank2u.com.my",
    portalLabel: "Open Maybank TreatsPoints",
    memberIdLabel: "Maybank Card Label",
    memberIdExample: "Maybank •••• 3120",
    suggestedTiers: ["Maybank Cardholder", "Maybank Premier"],
    syncTip:
      "Check your TreatsPoints balance inside the MAE / Maybank2u app and sync here.",
  },
  hdfc: {
    portalUrl: "https://offers.smartbuy.hdfcbank.com",
    portalLabel: "Open HDFC SmartBuy / NetBanking",
    memberIdLabel: "HDFC Account Label",
    memberIdExample: "HDFC •••• 4401",
    suggestedTiers: ["Classic", "Preferred", "Imperia", "Infinia Reserve"],
    syncTip:
      "Check your Reward Points / CashBack Points in HDFC NetBanking or PayZapp and sync here.",
  },
  hyatt: {
    portalUrl: "https://world.hyatt.com",
    portalLabel: "Open World of Hyatt",
    memberIdLabel: "Hyatt # (last 4)",
    memberIdExample: "•••• 1938",
    suggestedTiers: ["Member", "Discoverist", "Explorist", "Globalist"],
    syncTip:
      "Check your World of Hyatt points balance and tier night count in the Hyatt app.",
  },
  bonvoy: {
    portalUrl: "https://www.marriott.com/loyalty.mi",
    portalLabel: "Open Marriott Bonvoy",
    memberIdLabel: "Bonvoy # (last 4)",
    memberIdExample: "•••• 8804",
    suggestedTiers: ["Member", "Silver Elite", "Gold Elite", "Platinum Elite", "Titanium Elite", "Ambassador"],
    syncTip:
      "View your Marriott Bonvoy points and Elite Night Credits in the Marriott app.",
  },
  accor: {
    portalUrl: "https://all.accor.com",
    portalLabel: "Open Accor Live Limitless (ALL)",
    memberIdLabel: "ALL # (last 4)",
    memberIdExample: "•••• 5509",
    suggestedTiers: ["Classic", "Silver", "Gold", "Platinum", "Diamond"],
    syncTip:
      "Open the ALL.com app to view your Reward Points (2,000 pts = €40 hotel credit).",
  },
};

const DEFAULT_PORTAL: ProgramPortalInfo = {
  portalUrl: "",
  portalLabel: "Open Official Loyalty Portal",
  memberIdLabel: "Membership / Account ID (last 4)",
  memberIdExample: "•••• 1234",
  suggestedTiers: ["Member", "Silver", "Gold", "Platinum"],
  syncTip:
    "Enter the balance shown in your official airline, bank, or retail rewards app — or paste your statement summary text for instant AI sync.",
};

export function resolveProgramPortalInfo(
  programName: string,
  shortName = "",
  programId = ""
): ProgramPortalInfo {
  const s = `${programId} ${programName} ${shortName}`.toLowerCase();
  if (s.includes("yuu")) return PORTAL_BY_KEY.yuu;
  if (s.includes("krisflyer") || s.includes("singapore airlines")) return PORTAL_BY_KEY.krisflyer;
  if (s.includes("takashimaya")) return PORTAL_BY_KEY.takashimaya;
  if (s.includes("safra")) return PORTAL_BY_KEY.safra;
  if (s.includes("posb")) return PORTAL_BY_KEY.posb;
  if (s.includes("dbs")) return PORTAL_BY_KEY.dbs;
  if (s.includes("ocbc")) return PORTAL_BY_KEY.ocbc;
  if (s.includes("everyday rewards") || s.includes("woolworths")) return PORTAL_BY_KEY["everyday-rewards"];
  if (s.includes("flybuys")) return PORTAL_BY_KEY.flybuys;
  if (s.includes("qantas")) return PORTAL_BY_KEY.qantas;
  if (s.includes("velocity")) return PORTAL_BY_KEY.velocity;
  if (s.includes("cathay") || s.includes("asia miles")) return PORTAL_BY_KEY.asiamiles;
  if (s.includes("avios") || s.includes("british airways")) return PORTAL_BY_KEY.avios;
  if (s.includes("chase")) return PORTAL_BY_KEY.chase;
  if (s.includes("amex") || s.includes("membership rewards")) return PORTAL_BY_KEY.amex;
  if (s.includes("hsbc")) return PORTAL_BY_KEY.hsbc;
  if (s.includes("citi")) return PORTAL_BY_KEY.citi;
  if (s.includes("commbank")) return PORTAL_BY_KEY.commbank;
  if (s.includes("scene")) return PORTAL_BY_KEY["scene-plus"];
  if (s.includes("maybank") || s.includes("treats")) return PORTAL_BY_KEY.maybank;
  if (s.includes("hdfc") || s.includes("india")) return PORTAL_BY_KEY.hdfc;
  if (s.includes("hyatt")) return PORTAL_BY_KEY.hyatt;
  if (s.includes("bonvoy") || s.includes("marriott")) return PORTAL_BY_KEY.bonvoy;
  if (s.includes("accor")) return PORTAL_BY_KEY.accor;
  return DEFAULT_PORTAL;
}
