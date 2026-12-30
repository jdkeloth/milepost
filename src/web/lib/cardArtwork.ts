import { CARD_PRESETS } from "../../shared/presets.ts";

export interface CardArtworkMeta {
  /** Public static path served from /cards/<presetId>.<ext> */
  src: string;
  /**
   * - "iso": flat borderless horizontal ISO 1.586:1 physical card face
   * - "vertical": authentic portrait physical card (e.g. OCBC 90°N, HSBC TravelOne, Barclaycard Avios Plus)
   * - "contain": angled or paired transparent card cutout rendered cleanly on a studio stage
   */
  layout: "iso" | "vertical" | "contain";
}

export const CARD_ARTWORK_BY_PRESET: Record<string, CardArtworkMeta> = {
  // Singapore (14)
  "dbs-yuu": { src: "/cards/dbs-yuu.png", layout: "iso" },
  "posb-everyday": { src: "/cards/posb-everyday.png", layout: "iso" },
  "uob-kf": { src: "/cards/uob-kf.png", layout: "iso" },
  "dbs-wwmc": { src: "/cards/dbs-wwmc.png", layout: "iso" },
  "dbs-altitude": { src: "/cards/dbs-altitude.webp", layout: "contain" },
  "citi-rewards": { src: "/cards/citi-rewards.webp", layout: "iso" },
  "citi-premiermiles-sg": { src: "/cards/citi-premiermiles-sg.webp", layout: "iso" },
  "hsbc-revolution": { src: "/cards/hsbc-revolution.png", layout: "iso" },
  "hsbc-travelone": { src: "/cards/hsbc-travelone.png", layout: "vertical" },
  "uob-ppv": { src: "/cards/uob-ppv.png", layout: "iso" },
  "uob-ladys": { src: "/cards/uob-ladys.webp", layout: "iso" },
  "amex-kf-ascend": { src: "/cards/amex-kf-ascend.webp", layout: "iso" },
  "ocbc-90n": { src: "/cards/ocbc-90n.png", layout: "vertical" },
  "sc-journey-sg": { src: "/cards/sc-journey-sg.jpg", layout: "iso" },
  "dbs-takashimaya": { src: "/cards/dbs-takashimaya.png", layout: "iso" },
  "dbs-safra": { src: "/cards/dbs-safra.webp", layout: "iso" },
  "posb-passion": { src: "/cards/posb-passion.webp", layout: "iso" },
  "dbs-unionpay": { src: "/cards/dbs-unionpay.webp", layout: "iso" },
  "dbs-safra-debit": { src: "/cards/dbs-safra-debit.webp", layout: "iso" },
  "dbs-visa-debit": { src: "/cards/dbs-visa-debit.webp", layout: "iso" },
  "uob-kf-debit": { src: "/cards/uob-kf-debit.png", layout: "iso" },
  "uob-one-debit": { src: "/cards/uob-one-debit.webp", layout: "contain" },
  "uob-fx-plus-debit": { src: "/cards/uob-fx-plus-debit.jpg", layout: "contain" },
  "uob-ladys-debit": { src: "/cards/uob-ladys-debit.webp", layout: "iso" },
  "trust-link-debit": { src: "/cards/trust-link-debit.webp", layout: "iso" },
  "ocbc-debit-sg": { src: "/cards/ocbc-debit-sg.webp", layout: "iso" },
  "ocbc-frank-debit": { src: "/cards/ocbc-frank-debit.webp", layout: "iso" },
  "gxs-debit-sg": { src: "/cards/gxs-debit-sg.webp", layout: "vertical" },
  "youtrip-sg": { src: "/cards/youtrip-sg.webp", layout: "contain" },
  "wise-debit-global": { src: "/cards/wise-debit-global.webp", layout: "contain" },
  "revolut-debit-global": { src: "/cards/revolut-debit-global.webp", layout: "iso" },
  "hsbc-ega-debit-sg": { src: "/cards/hsbc-ega-debit-sg.webp", layout: "iso" },

  // Australia (11)
  "woolworths-everyday-au": { src: "/cards/woolworths-everyday-au.png", layout: "iso" },
  "flybuys-coles-au": { src: "/cards/flybuys-coles-au.jpg", layout: "contain" },
  "amex-qantas-ult": { src: "/cards/amex-qantas-ult.png", layout: "iso" },
  "qantas-premier-plat": { src: "/cards/qantas-premier-plat.png", layout: "iso" },
  "anz-ff-black": { src: "/cards/anz-ff-black.webp", layout: "iso" },
  "commbank-ultimate-au": { src: "/cards/commbank-ultimate-au.jpg", layout: "contain" },
  "westpac-velocity-black": { src: "/cards/westpac-velocity-black.webp", layout: "iso" },
  "amex-explorer-au": { src: "/cards/amex-explorer-au.png", layout: "iso" },
  "nab-qantas-sig": { src: "/cards/nab-qantas-sig.jpg", layout: "contain" },
  "qantas-pay-debit-au": { src: "/cards/qantas-pay-debit-au.png", layout: "iso" },
  "commbank-debit-au": { src: "/cards/commbank-debit-au.png", layout: "contain" },

  // United States (10)
  "chase-csp": { src: "/cards/chase-csp.png", layout: "iso" },
  "chase-csr": { src: "/cards/chase-csr.png", layout: "iso" },
  "amex-gold-us": { src: "/cards/amex-gold-us.webp", layout: "contain" },
  "amex-plat-us": { src: "/cards/amex-plat-us.png", layout: "iso" },
  "cap1-vx": { src: "/cards/cap1-vx.png", layout: "iso" },
  "bilt-mc": { src: "/cards/bilt-mc.png", layout: "iso" },
  "citi-strata-premier": { src: "/cards/citi-strata-premier.webp", layout: "contain" },
  "hyatt-card": { src: "/cards/hyatt-card.png", layout: "iso" },
  "marriott-boundless": { src: "/cards/marriott-boundless.png", layout: "iso" },
  "united-quest-us": { src: "/cards/united-quest-us.png", layout: "iso" },

  // United Kingdom (5)
  "ba-amex-pp": { src: "/cards/ba-amex-pp.png", layout: "iso" },
  "amex-gold-uk": { src: "/cards/amex-gold-uk.webp", layout: "contain" },
  "barclaycard-avios-plus": { src: "/cards/barclaycard-avios-plus.png", layout: "vertical" },
  "virgin-reward-plus": { src: "/cards/virgin-reward-plus.png", layout: "iso" },
  "hsbc-premier-we-uk": { src: "/cards/hsbc-premier-we-uk.png", layout: "vertical" },
  "barclays-premier-debit-uk": { src: "/cards/barclays-premier-debit-uk.png", layout: "vertical" },
  "hsbc-global-money-uk": { src: "/cards/hsbc-global-money-uk.png", layout: "vertical" },

  // Hong Kong (3)
  "sc-cathay": { src: "/cards/sc-cathay.webp", layout: "iso" },
  "hsbc-everymile": { src: "/cards/hsbc-everymile.webp", layout: "iso" },
  "amex-explorer-hk": { src: "/cards/amex-explorer-hk.webp", layout: "iso" },

  // Japan (3)
  "ana-jcb-gold": { src: "/cards/ana-jcb-gold.png", layout: "iso" },
  "jal-club-a-gold": { src: "/cards/jal-club-a-gold.webp", layout: "iso" },
  "marriott-amex-jp": { src: "/cards/marriott-amex-jp.webp", layout: "iso" },

  // Canada (4)
  "amex-cobalt-ca": { src: "/cards/amex-cobalt-ca.png", layout: "iso" },
  "td-aeroplan-vi": { src: "/cards/td-aeroplan-vi.png", layout: "iso" },
  "rbc-avion-vi": { src: "/cards/rbc-avion-vi.png", layout: "iso" },
  "scotia-passport-vi": { src: "/cards/scotia-passport-vi.png", layout: "iso" },
  "scotia-scene-debit-ca": { src: "/cards/scotia-scene-debit-ca.webp", layout: "iso" },

  // Malaysia (4)
  "maybank-2-premier": { src: "/cards/maybank-2-premier.jpg", layout: "iso" },
  "cimb-travel-we": { src: "/cards/cimb-travel-we.jpg", layout: "iso" },
  "uob-prvi-my": { src: "/cards/uob-prvi-my.jpg", layout: "iso" },
  "maybank-debit-my": { src: "/cards/maybank-debit-my.webp", layout: "iso" },

  // Europe (3)
  "amex-fb-gold-eu": { src: "/cards/amex-fb-gold-eu.webp", layout: "iso" },
  "miles-and-more-gold-eu": { src: "/cards/miles-and-more-gold-eu.png", layout: "iso" },
  "amex-plat-eu": { src: "/cards/amex-plat-eu.png", layout: "iso" },

  // UAE / Middle East (2)
  "enbd-skywards-inf": { src: "/cards/enbd-skywards-inf.webp", layout: "iso" },
  "adcb-etihad-inf": { src: "/cards/adcb-etihad-inf.png", layout: "contain" },

  // India (3)
  "hdfc-infinia-in": { src: "/cards/hdfc-infinia-in.jpg", layout: "contain" },
  "axis-atlas-in": { src: "/cards/axis-atlas-in.webp", layout: "iso" },
  "amex-plat-travel-in": { src: "/cards/amex-plat-travel-in.png", layout: "iso" },
  "hdfc-millennia-debit-in": { src: "/cards/hdfc-millennia-debit-in.png", layout: "iso" },
};

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const NAME_TO_PRESET_ID: Record<string, string> = {};
for (const preset of CARD_PRESETS) {
  NAME_TO_PRESET_ID[normalizeKey(preset.name)] = preset.presetId;
}

const KEYWORD_ALIASES: Array<[string[], string]> = [
  [["uob", "one", "debit"], "uob-one-debit"],
  [["uob", "fx"], "uob-fx-plus-debit"],
  [["mighty", "fx"], "uob-fx-plus-debit"],
  [["uob", "lady", "debit"], "uob-ladys-debit"],
  [["trust", "link"], "trust-link-debit"],
  [["ocbc", "debit"], "ocbc-debit-sg"],
  [["gxs", "debit"], "gxs-debit-sg"],
  [["youtrip"], "youtrip-sg"],
  [["wise", "debit"], "wise-debit-global"],
  [["revolut"], "revolut-debit-global"],
  [["global", "money", "debit"], "hsbc-global-money-uk"],
  [["passion", "posb"], "posb-passion"],
  [["dbs", "takashimaya"], "dbs-takashimaya"],
  [["dbs", "unionpay"], "dbs-unionpay"],
  [["safra", "debit"], "dbs-safra-debit"],
  [["safra", "dbs"], "dbs-safra"],
  [["dbs", "visa", "debit"], "dbs-visa-debit"],
  [["krisflyer", "uob", "debit"], "uob-kf-debit"],
  [["frank", "debit"], "ocbc-frank-debit"],
  [["everyday", "global", "debit"], "hsbc-ega-debit-sg"],
  [["qantas", "pay"], "qantas-pay-debit-au"],
  [["commbank", "debit"], "commbank-debit-au"],
  [["barclays", "premier", "debit"], "barclays-premier-debit-uk"],
  [["scene", "debit"], "scotia-scene-debit-ca"],
  [["maybank", "debit"], "maybank-debit-my"],
  [["millennia", "debit"], "hdfc-millennia-debit-in"],
  [["dbs", "yuu"], "dbs-yuu"],
  [["posb", "everyday"], "posb-everyday"],
  [["krisflyer", "uob"], "uob-kf"],
  [["woman", "world"], "dbs-wwmc"],
  [["dbs", "altitude"], "dbs-altitude"],
  [["citi", "rewards"], "citi-rewards"],
  [["citi", "premiermiles"], "citi-premiermiles-sg"],
  [["hsbc", "revolution"], "hsbc-revolution"],
  [["hsbc", "travelone"], "hsbc-travelone"],
  [["preferred", "platinum", "visa"], "uob-ppv"],
  [["lady", "solitaire"], "uob-ladys"],
  [["krisflyer", "ascend"], "amex-kf-ascend"],
  [["ocbc", "90"], "ocbc-90n"],
  [["standard chartered", "journey"], "sc-journey-sg"],
  [["everyday", "rewards", "woolworths"], "woolworths-everyday-au"],
  [["flybuys", "coles"], "flybuys-coles-au"],
  [["qantas", "ultimate"], "amex-qantas-ult"],
  [["qantas", "premier", "platinum"], "qantas-premier-plat"],
  [["anz", "frequent flyer", "black"], "anz-ff-black"],
  [["commbank", "ultimate"], "commbank-ultimate-au"],
  [["westpac", "altitude", "black"], "westpac-velocity-black"],
  [["nab", "qantas", "signature"], "nab-qantas-sig"],
  [["sapphire", "preferred"], "chase-csp"],
  [["sapphire", "reserve"], "chase-csr"],
  [["venture", "x"], "cap1-vx"],
  [["bilt", "mastercard"], "bilt-mc"],
  [["strata", "premier"], "citi-strata-premier"],
  [["world", "hyatt"], "hyatt-card"],
  [["bonvoy", "boundless"], "marriott-boundless"],
  [["united", "quest"], "united-quest-us"],
  [["british airways", "premium plus"], "ba-amex-pp"],
  [["barclaycard", "avios"], "barclaycard-avios-plus"],
  [["virgin", "atlantic", "reward"], "virgin-reward-plus"],
  [["hsbc", "premier", "world elite"], "hsbc-premier-we-uk"],
  [["cathay", "mastercard"], "sc-cathay"],
  [["hsbc", "everymile"], "hsbc-everymile"],
  [["ana", "jcb"], "ana-jcb-gold"],
  [["jal", "club"], "jal-club-a-gold"],
  [["cobalt"], "amex-cobalt-ca"],
  [["td", "aeroplan"], "td-aeroplan-vi"],
  [["rbc", "avion"], "rbc-avion-vi"],
  [["scotia", "passport"], "scotia-passport-vi"],
  [["maybank", "premier"], "maybank-2-premier"],
  [["cimb", "travel", "world elite"], "cimb-travel-we"],
  [["uob", "prvi"], "uob-prvi-my"],
  [["flying blue", "gold"], "amex-fb-gold-eu"],
  [["miles", "more", "gold"], "miles-and-more-gold-eu"],
  [["emirates", "nbd", "skywards"], "enbd-skywards-inf"],
  [["adcb", "etihad"], "adcb-etihad-inf"],
  [["hdfc", "infinia"], "hdfc-infinia-in"],
  [["axis", "atlas"], "axis-atlas-in"],
  [["platinum", "travel", "india"], "amex-plat-travel-in"],
];

/**
 * Resolves the authentic official card face artwork for a catalog preset or
 * saved wallet card by presetId, exact preset name, or normalized alias keywords.
 * Returns null only for custom user-created cards with no real card face file.
 */
export function resolveCardArtwork(
  presetId?: string,
  name?: string,
  issuer?: string
): CardArtworkMeta | null {
  if (presetId && CARD_ARTWORK_BY_PRESET[presetId]) {
    return CARD_ARTWORK_BY_PRESET[presetId];
  }

  if (name) {
    const norm = normalizeKey(name);
    const directId = NAME_TO_PRESET_ID[norm];
    if (directId && CARD_ARTWORK_BY_PRESET[directId]) {
      return CARD_ARTWORK_BY_PRESET[directId];
    }

    const combined = normalizeKey(`${name} ${issuer ?? ""}`);
    for (const [tokens, pid] of KEYWORD_ALIASES) {
      if (tokens.every((t) => combined.includes(t))) {
        return CARD_ARTWORK_BY_PRESET[pid] ?? null;
      }
    }
  }

  return null;
}
