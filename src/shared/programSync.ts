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
  shopback: {
    portalUrl: "https://www.shopback.sg",
    portalLabel: "Open ShopBack Cashback Portal / App",
    memberIdLabel: "ShopBack Account Label",
    memberIdExample: "ShopBack SG •••• 2201",
    suggestedTiers: ["ShopBack Member", "ShopBack Pay User", "ShopBack VIP"],
    syncTip:
      "Open the ShopBack App → Account to view your Available & Pending Cashback, or upload a screenshot below to auto-sync.",
  },
  uob: {
    portalUrl: "https://www.uob.com.sg/personal/cards/rewards/index.page",
    portalLabel: "Open UOB TMRW Rewards",
    memberIdLabel: "UOB TMRW Account Label",
    memberIdExample: "UOB TMRW •••• 6812",
    suggestedTiers: ["UOB Cardmember", "UOB One Account", "UOB Privilege Banking"],
    syncTip:
      "Open UOB TMRW → Rewards+ to check your UNI$ or One Cashback balance (1 UNI$ = 2 miles) and sync here.",
  },
  linkpoints: {
    portalUrl: "https://www.fairprice.com.sg/linkpoints",
    portalLabel: "Open FairPrice / NTUC Link",
    memberIdLabel: "Link / Trust Card (last 4)",
    memberIdExample: "•••• 5510",
    suggestedTiers: ["Link Member", "NTUC Union Member", "Trust Link Cardholder"],
    syncTip:
      "Open the FairPrice or Trust Bank app to view your live Linkpoints balance (100 Linkpoints = S$1 off groceries).",
  },
  grab: {
    portalUrl: "https://www.grab.com/sg/rewards/",
    portalLabel: "Open GrabRewards / GXS",
    memberIdLabel: "Grab Account Label",
    memberIdExample: "GrabRewards •••• 7104",
    suggestedTiers: ["Grab Member", "GrabUnlimited", "GXS Debit Holder"],
    syncTip:
      "Open the Grab or GXS Bank app to check your GrabRewards points or instant cashback balance.",
  },
  krisplus: {
    portalUrl: "https://www.singaporeair.com/en_UK/sg/ppsclub-krisflyer/use-miles/krisplus/",
    portalLabel: "Open Kris+ App Info",
    memberIdLabel: "Kris+ Linked KF # (last 4)",
    memberIdExample: "•••• 9042",
    suggestedTiers: ["Kris+ Member", "KrisFlyer Linked"],
    syncTip:
      "Check your Kris+ miles balance in the Kris+ app (remember to transfer newly earned Kris+ miles to KrisFlyer within 21 days!).",
  },
  rakuten: {
    portalUrl: "https://www.rakuten.com",
    portalLabel: "Open Rakuten Cash Back",
    memberIdLabel: "Rakuten Account Label",
    memberIdExample: "Rakuten •••• 3019",
    suggestedTiers: ["Rakuten Cash Back", "Rakuten Amex MR Earning"],
    syncTip:
      "Check your pending & confirmed Rakuten Cash Back or Amex Membership Rewards balance on Rakuten.com or the app.",
  },
  cashrewards: {
    portalUrl: "https://www.cashrewards.com.au",
    portalLabel: "Open Cashrewards Australia",
    memberIdLabel: "Cashrewards Account Label",
    memberIdExample: "Cashrewards AU",
    suggestedTiers: ["Cashrewards Member", "Cashrewards Max (ANZ)"],
    syncTip:
      "Open the Cashrewards app to check your Approved & Pending Cashback balance in AUD.",
  },
  topcashback: {
    portalUrl: "https://www.topcashback.co.uk",
    portalLabel: "Open TopCashback",
    memberIdLabel: "TopCashback Account Label",
    memberIdExample: "TopCashback UK/US",
    suggestedTiers: ["Classic Member", "Plus Member"],
    syncTip:
      "Check your Payable & Pending cashback in TopCashback (remember you can boost payouts by up to 5% via Avios / gift cards).",
  },
  youtrip: {
    portalUrl: "https://www.you.co/sg/",
    portalLabel: "Open YouTrip Perks",
    memberIdLabel: "YouTrip Card (last 4)",
    memberIdExample: "•••• 7688",
    suggestedTiers: ["YouTrip Member"],
    syncTip:
      "Track your YouTrip Perks cashback (up to 10% on Agoda, Trip.com, Klook, Expedia) right from the YouTrip app.",
  },
  wise: {
    portalUrl: "https://wise.com",
    portalLabel: "Open Wise Multi-Currency Account",
    memberIdLabel: "Wise Account Label",
    memberIdExample: "Wise Multi-Currency",
    suggestedTiers: ["Wise Personal", "Wise Business"],
    syncTip:
      "Check your Wise balance cashback / interest returns inside the Wise app.",
  },
  revolut: {
    portalUrl: "https://www.revolut.com",
    portalLabel: "Open Revolut RevPoints",
    memberIdLabel: "Revolut Account Label",
    memberIdExample: "Revolut RevPoints",
    suggestedTiers: ["Standard", "Plus", "Premium", "Metal", "Ultra"],
    syncTip:
      "Open the Revolut app → RevPoints to view your live RevPoints balance (transferable 1:1 to KrisFlyer, Avios & Flying Blue!).",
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
  if (s.includes("shopback")) return PORTAL_BY_KEY.shopback;
  if (s.includes("kris+")) return PORTAL_BY_KEY.krisplus;
  if (s.includes("krisflyer") || s.includes("singapore airlines")) return PORTAL_BY_KEY.krisflyer;
  if (s.includes("linkpoints") || s.includes("fairprice") || s.includes("trust")) return PORTAL_BY_KEY.linkpoints;
  if (s.includes("grab") || s.includes("gxs")) return PORTAL_BY_KEY.grab;
  if (s.includes("rakuten")) return PORTAL_BY_KEY.rakuten;
  if (s.includes("cashrewards")) return PORTAL_BY_KEY.cashrewards;
  if (s.includes("topcashback")) return PORTAL_BY_KEY.topcashback;
  if (s.includes("youtrip")) return PORTAL_BY_KEY.youtrip;
  if (s.includes("wise")) return PORTAL_BY_KEY.wise;
  if (s.includes("revolut") || s.includes("revpoints")) return PORTAL_BY_KEY.revolut;
  if (s.includes("uob")) return PORTAL_BY_KEY.uob;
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
