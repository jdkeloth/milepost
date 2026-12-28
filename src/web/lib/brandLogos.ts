import type { CardNetwork } from "../../shared/presets.ts";

export interface BrandLogoMeta {
  slug: string;
  label: string;
  src: string;
  filterKey: string;
}

/**
 * Authentic, unaltered official corporate logos bundled locally in /public/brands/.
 */
export const OFFICIAL_BRAND_FILES: Record<string, { label: string; src: string }> = {
  uob: { label: "UOB", src: "/brands/uob.svg" },
  dbs: { label: "DBS", src: "/brands/dbs.svg" },
  posb: { label: "POSB", src: "/brands/posb.svg" },
  ocbc: { label: "OCBC", src: "/brands/ocbc.svg" },
  citi: { label: "Citibank", src: "/brands/citi.svg" },
  hsbc: { label: "HSBC", src: "/brands/hsbc.svg" },
  sc: { label: "Standard Chartered", src: "/brands/sc.svg" },
  amex: { label: "American Express", src: "/brands/amex.svg" },
  "singapore-airlines": { label: "Singapore Airlines", src: "/brands/singapore-airlines.svg" },
  yuu: { label: "yuu Rewards Club", src: "/brands/yuu.png" },
  maybank: { label: "Maybank", src: "/brands/maybank.svg" },
  cimb: { label: "CIMB", src: "/brands/cimb.svg" },
  woolworths: { label: "Woolworths", src: "/brands/woolworths.svg" },
  "everyday-rewards": { label: "Everyday Rewards", src: "/brands/everyday-rewards.png" },
  coles: { label: "Coles", src: "/brands/coles.svg" },
  flybuys: { label: "Flybuys", src: "/brands/flybuys.svg" },
  qantas: { label: "Qantas", src: "/brands/qantas.svg" },
  "virgin-australia": { label: "Virgin Australia", src: "/brands/virgin-australia.svg" },
  anz: { label: "ANZ", src: "/brands/anz.svg" },
  commbank: { label: "CommBank", src: "/brands/commbank.svg" },
  westpac: { label: "Westpac", src: "/brands/westpac.svg" },
  nab: { label: "NAB", src: "/brands/nab.svg" },
  chase: { label: "Chase", src: "/brands/chase.svg" },
  "capital-one": { label: "Capital One", src: "/brands/capital-one.svg" },
  bilt: { label: "Bilt", src: "/brands/bilt.svg" },
  barclays: { label: "Barclays", src: "/brands/barclays.svg" },
  "virgin-money": { label: "Virgin Money", src: "/brands/virgin-money.svg" },
  "virgin-atlantic": { label: "Virgin Atlantic", src: "/brands/virgin-atlantic.svg" },
  "british-airways": { label: "British Airways", src: "/brands/british-airways.svg" },
  "cathay-pacific": { label: "Cathay Pacific", src: "/brands/cathay-pacific.svg" },
  ana: { label: "ANA", src: "/brands/ana.svg" },
  jal: { label: "Japan Airlines", src: "/brands/jal.svg" },
  jcb: { label: "JCB", src: "/brands/jcb.svg" },
  "air-canada": { label: "Air Canada", src: "/brands/air-canada.svg" },
  td: { label: "TD", src: "/brands/td.svg" },
  rbc: { label: "RBC", src: "/brands/rbc.svg" },
  scotiabank: { label: "Scotiabank", src: "/brands/scotiabank.svg" },
  "scene-plus": { label: "Scene+", src: "/brands/scene-plus.svg" },
  "air-france-klm": { label: "Air France-KLM", src: "/brands/air-france-klm.svg" },
  lufthansa: { label: "Lufthansa", src: "/brands/lufthansa.svg" },
  emirates: { label: "Emirates", src: "/brands/emirates.svg" },
  "emirates-nbd": { label: "Emirates NBD", src: "/brands/emirates-nbd.png" },
  etihad: { label: "Etihad Airways", src: "/brands/etihad.svg" },
  adcb: { label: "ADCB", src: "/brands/adcb.svg" },
  hdfc: { label: "HDFC Bank", src: "/brands/hdfc.svg" },
  axis: { label: "Axis Bank", src: "/brands/axis.svg" },
  united: { label: "United Airlines", src: "/brands/united.svg" },
  delta: { label: "Delta Air Lines", src: "/brands/delta.svg" },
  marriott: { label: "Marriott Bonvoy", src: "/brands/marriott.svg" },
  hyatt: { label: "World of Hyatt", src: "/brands/hyatt.svg" },
  accor: { label: "Accor", src: "/brands/accor.svg" },
  visa: { label: "Visa", src: "/brands/visa.svg" },
  mastercard: { label: "Mastercard", src: "/brands/mastercard.svg" },
  unionpay: { label: "UnionPay", src: "/brands/unionpay.svg" },
  takashimaya: { label: "Takashimaya", src: "/brands/takashimaya.svg" },
  safra: { label: "SAFRA", src: "/brands/safra-color.png" },
  shopback: { label: "ShopBack", src: "/brands/shopback-logo.png" },
  grab: { label: "Grab", src: "/brands/grab.svg" },
  rakuten: { label: "Rakuten", src: "/brands/rakuten.svg" },
  wise: { label: "Wise", src: "/brands/wise.svg" },
  revolut: { label: "Revolut", src: "/brands/revolut.svg" },
};

/**
 * Curated official bank & rewards logos displayed in the interactive Brand Filter bar.
 */
export const FEATURED_BANK_LOGOS: BrandLogoMeta[] = [
  { slug: "uob", label: "UOB", src: "/brands/uob.svg", filterKey: "uob" },
  { slug: "dbs", label: "DBS", src: "/brands/dbs.svg", filterKey: "dbs" },
  { slug: "posb", label: "POSB", src: "/brands/posb.svg", filterKey: "posb" },
  { slug: "amex", label: "AMEX", src: "/brands/amex.svg", filterKey: "american express" },
  { slug: "ocbc", label: "OCBC", src: "/brands/ocbc.svg", filterKey: "ocbc" },
  { slug: "citi", label: "Citi", src: "/brands/citi.svg", filterKey: "citi" },
  { slug: "hsbc", label: "HSBC", src: "/brands/hsbc.svg", filterKey: "hsbc" },
  { slug: "sc", label: "Standard Chartered", src: "/brands/sc.svg", filterKey: "standard chartered" },
  { slug: "yuu", label: "yuu", src: "/brands/yuu.png", filterKey: "yuu" },
  { slug: "shopback", label: "ShopBack", src: "/brands/shopback-logo.png", filterKey: "shopback" },
  { slug: "safra", label: "SAFRA", src: "/brands/safra-color.png", filterKey: "safra" },
  { slug: "takashimaya", label: "Takashimaya", src: "/brands/takashimaya.svg", filterKey: "takashimaya" },
  { slug: "unionpay", label: "UnionPay", src: "/brands/unionpay.svg", filterKey: "unionpay" },
  { slug: "wise", label: "Wise", src: "/brands/wise.svg", filterKey: "wise" },
  { slug: "revolut", label: "Revolut", src: "/brands/revolut.svg", filterKey: "revolut" },
  { slug: "grab", label: "Grab / GXS", src: "/brands/grab.svg", filterKey: "gxs" },
  { slug: "woolworths", label: "Woolworths", src: "/brands/woolworths.svg", filterKey: "woolworths" },
  { slug: "coles", label: "Coles", src: "/brands/coles.svg", filterKey: "coles" },
  { slug: "flybuys", label: "Flybuys", src: "/brands/flybuys.svg", filterKey: "flybuys" },
  { slug: "qantas", label: "Qantas", src: "/brands/qantas.svg", filterKey: "qantas" },
  { slug: "anz", label: "ANZ", src: "/brands/anz.svg", filterKey: "anz" },
  { slug: "commbank", label: "CommBank", src: "/brands/commbank.svg", filterKey: "commbank" },
  { slug: "westpac", label: "Westpac", src: "/brands/westpac.svg", filterKey: "westpac" },
  { slug: "nab", label: "NAB", src: "/brands/nab.svg", filterKey: "nab" },
  { slug: "chase", label: "Chase", src: "/brands/chase.svg", filterKey: "chase" },
  { slug: "capital-one", label: "Capital One", src: "/brands/capital-one.svg", filterKey: "capital one" },
  { slug: "barclays", label: "Barclays", src: "/brands/barclays.svg", filterKey: "barclay" },
  { slug: "maybank", label: "Maybank", src: "/brands/maybank.svg", filterKey: "maybank" },
  { slug: "cimb", label: "CIMB", src: "/brands/cimb.svg", filterKey: "cimb" },
  { slug: "rbc", label: "RBC", src: "/brands/rbc.svg", filterKey: "rbc" },
  { slug: "td", label: "TD", src: "/brands/td.svg", filterKey: "td" },
  { slug: "scotiabank", label: "Scotiabank", src: "/brands/scotiabank.svg", filterKey: "scotia" },
  { slug: "hdfc", label: "HDFC", src: "/brands/hdfc.svg", filterKey: "hdfc" },
  { slug: "axis", label: "Axis Bank", src: "/brands/axis.svg", filterKey: "axis" },
];

/**
 * Resolve 1 or 2 official corporate logos for any card based on issuer + card name
 * (e.g., KrisFlyer UOB -> [UOB, Singapore Airlines]; DBS yuu -> [DBS, yuu]).
 */
export function resolveCardBrandLogos(
  issuer: string,
  cardName: string
): { label: string; src: string }[] {
  const iss = issuer.toLowerCase();
  const full = `${issuer} ${cardName}`.toLowerCase();
  const out: { label: string; src: string }[] = [];
  const push = (slug: string) => {
    const item = OFFICIAL_BRAND_FILES[slug];
    if (item && !out.some((x) => x.src === item.src)) {
      out.push(item);
    }
  };

  // Primary Bank / Issuer Brand (exact match order)
  if (iss.includes("posb") || full.includes("posb")) push("posb");
  else if (iss.includes("dbs")) push("dbs");
  else if (iss.includes("uob")) push("uob");
  else if (iss.includes("ocbc")) push("ocbc");
  else if (iss.includes("citi")) push("citi");
  else if (iss.includes("hsbc")) push("hsbc");
  else if (iss.includes("standard chartered")) push("sc");
  else if (iss.includes("american express") || iss.includes("amex")) push("amex");
  else if (iss.includes("woolworths")) push("woolworths");
  else if (iss.includes("coles")) push("coles");
  else if (iss.includes("qantas")) push("qantas");
  else if (iss.includes("anz")) push("anz");
  else if (iss.includes("commonwealth") || iss.includes("commbank")) push("commbank");
  else if (iss.includes("westpac")) push("westpac");
  else if (iss.includes("nab")) push("nab");
  else if (iss.includes("chase")) push("chase");
  else if (iss.includes("capital one")) push("capital-one");
  else if (iss.includes("bilt")) push("bilt");
  else if (iss.includes("barclay")) push("barclays");
  else if (iss.includes("virgin money")) push("virgin-money");
  else if (iss.includes("jcb")) push("jcb");
  else if (iss.includes("jal")) push("jal");
  else if (iss.includes("td")) push("td");
  else if (iss.includes("rbc")) push("rbc");
  else if (iss.includes("scotia")) push("scotiabank");
  else if (iss.includes("maybank")) push("maybank");
  else if (iss.includes("cimb")) push("cimb");
  else if (iss.includes("lufthansa")) push("lufthansa");
  else if (iss.includes("emirates nbd")) push("emirates-nbd");
  else if (iss.includes("adcb")) push("adcb");
  else if (iss.includes("hdfc")) push("hdfc");
  else if (iss.includes("axis")) push("axis");
  else if (iss.includes("wise")) push("wise");
  else if (iss.includes("revolut")) push("revolut");
  else if (iss.includes("gxs") || iss.includes("grab")) push("grab");
  else if (iss.includes("shopback")) push("shopback");
  else if (iss.includes("rakuten")) push("rakuten");

  // Co-brand Partner Logo (Airline / Retail / Hotel)
  if (full.includes("yuu")) push("yuu");
  else if (full.includes("takashimaya")) push("takashimaya");
  else if (full.includes("safra")) push("safra");
  else if (full.includes("unionpay")) push("unionpay");
  else if (full.includes("everyday rewards")) push("everyday-rewards");
  else if (full.includes("flybuys")) push("flybuys");
  else if (full.includes("krisflyer") || full.includes("singapore airlines")) push("singapore-airlines");
  else if (full.includes("qantas")) push("qantas");
  else if (full.includes("velocity")) push("virgin-australia");
  else if (full.includes("cathay") || full.includes("asia miles")) push("cathay-pacific");
  else if (full.includes("british airways") || full.includes("avios")) push("british-airways");
  else if (full.includes("virgin atlantic")) push("virgin-atlantic");
  else if (full.includes("ana")) push("ana");
  else if (full.includes("jal")) push("jal");
  else if (full.includes("aeroplan") || full.includes("air canada")) push("air-canada");
  else if (full.includes("flying blue") || full.includes("air france") || full.includes("klm")) push("air-france-klm");
  else if (full.includes("lufthansa") || full.includes("miles & more")) push("lufthansa");
  else if (full.includes("skywards") || (full.includes("emirates") && !iss.includes("emirates nbd"))) push("emirates");
  else if (full.includes("etihad")) push("etihad");
  else if (full.includes("united")) push("united");
  else if (full.includes("delta")) push("delta");
  else if (full.includes("marriott") || full.includes("bonvoy")) push("marriott");
  else if (full.includes("hyatt")) push("hyatt");
  else if (full.includes("scene+")) push("scene-plus");

  return out.slice(0, 2);
}

/**
 * Resolve the single exact official logo for any loyalty program / brand.
 */
export function resolveProgramBrandLogo(
  name: string,
  shortName = ""
): { label: string; src: string } | null {
  const s = `${name} ${shortName}`.toLowerCase();
  if (s.includes("shopback")) return OFFICIAL_BRAND_FILES["shopback"];
  if (s.includes("grab") || s.includes("gxs")) return OFFICIAL_BRAND_FILES["grab"];
  if (s.includes("rakuten")) return OFFICIAL_BRAND_FILES["rakuten"];
  if (s.includes("wise")) return OFFICIAL_BRAND_FILES["wise"];
  if (s.includes("revolut") || s.includes("revpoints")) return OFFICIAL_BRAND_FILES["revolut"];
  if (s.includes("posb")) return OFFICIAL_BRAND_FILES["posb"];
  if (s.includes("takashimaya")) return OFFICIAL_BRAND_FILES["takashimaya"];
  if (s.includes("safra")) return OFFICIAL_BRAND_FILES["safra"];
  if (s.includes("unionpay")) return OFFICIAL_BRAND_FILES["unionpay"];
  if (s.includes("dbs")) return OFFICIAL_BRAND_FILES["dbs"];
  if (s.includes("uob")) return OFFICIAL_BRAND_FILES["uob"];
  if (s.includes("ocbc")) return OFFICIAL_BRAND_FILES["ocbc"];
  if (s.includes("yuu")) return OFFICIAL_BRAND_FILES["yuu"];
  if (s.includes("krisflyer") || s.includes("kris+") || s.includes("singapore airlines")) return OFFICIAL_BRAND_FILES["singapore-airlines"];
  if (s.includes("everyday rewards") || s.includes("woolworths")) return OFFICIAL_BRAND_FILES["everyday-rewards"];
  if (s.includes("flybuys")) return OFFICIAL_BRAND_FILES["flybuys"];
  if (s.includes("qantas")) return OFFICIAL_BRAND_FILES["qantas"];
  if (s.includes("velocity") || s.includes("virgin australia")) return OFFICIAL_BRAND_FILES["virgin-australia"];
  if (s.includes("cathay") || s.includes("asia miles")) return OFFICIAL_BRAND_FILES["cathay-pacific"];
  if (s.includes("avios") || s.includes("british airways")) return OFFICIAL_BRAND_FILES["british-airways"];
  if (s.includes("aeroplan") || s.includes("air canada")) return OFFICIAL_BRAND_FILES["air-canada"];
  if (s.includes("flying blue") || s.includes("air france") || s.includes("klm")) return OFFICIAL_BRAND_FILES["air-france-klm"];
  if (s.includes("ana")) return OFFICIAL_BRAND_FILES["ana"];
  if (s.includes("jal")) return OFFICIAL_BRAND_FILES["jal"];
  if (s.includes("skywards") || s.includes("emirates")) return OFFICIAL_BRAND_FILES["emirates"];
  if (s.includes("etihad")) return OFFICIAL_BRAND_FILES["etihad"];
  if (s.includes("lufthansa") || s.includes("miles & more")) return OFFICIAL_BRAND_FILES["lufthansa"];
  if (s.includes("virgin atlantic")) return OFFICIAL_BRAND_FILES["virgin-atlantic"];
  if (s.includes("united")) return OFFICIAL_BRAND_FILES["united"];
  if (s.includes("delta")) return OFFICIAL_BRAND_FILES["delta"];
  if (s.includes("chase")) return OFFICIAL_BRAND_FILES["chase"];
  if (s.includes("amex") || s.includes("american express")) return OFFICIAL_BRAND_FILES["amex"];
  if (s.includes("capital one")) return OFFICIAL_BRAND_FILES["capital-one"];
  if (s.includes("bilt")) return OFFICIAL_BRAND_FILES["bilt"];
  if (s.includes("citi")) return OFFICIAL_BRAND_FILES["citi"];
  if (s.includes("hsbc")) return OFFICIAL_BRAND_FILES["hsbc"];
  if (s.includes("commbank") || s.includes("commonwealth")) return OFFICIAL_BRAND_FILES["commbank"];
  if (s.includes("maybank")) return OFFICIAL_BRAND_FILES["maybank"];
  if (s.includes("cimb")) return OFFICIAL_BRAND_FILES["cimb"];
  if (s.includes("hdfc")) return OFFICIAL_BRAND_FILES["hdfc"];
  if (s.includes("axis")) return OFFICIAL_BRAND_FILES["axis"];
  if (s.includes("rbc") || s.includes("avion")) return OFFICIAL_BRAND_FILES["rbc"];
  if (s.includes("scene+")) return OFFICIAL_BRAND_FILES["scene-plus"];
  if (s.includes("hyatt")) return OFFICIAL_BRAND_FILES["hyatt"];
  if (s.includes("marriott") || s.includes("bonvoy")) return OFFICIAL_BRAND_FILES["marriott"];
  if (s.includes("accor")) return OFFICIAL_BRAND_FILES["accor"];
  return null;
}

export function resolveNetworkLogo(network: CardNetwork): { label: string; src: string } | null {
  if (network === "visa") return OFFICIAL_BRAND_FILES["visa"];
  if (network === "mastercard") return OFFICIAL_BRAND_FILES["mastercard"];
  if (network === "amex") return OFFICIAL_BRAND_FILES["amex"];
  if (network === "jcb") return OFFICIAL_BRAND_FILES["jcb"];
  if (network === "unionpay") return OFFICIAL_BRAND_FILES["unionpay"];
  return null;
}
