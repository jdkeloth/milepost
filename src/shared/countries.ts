export type CountryCode =
  | "sg"
  | "us"
  | "uk"
  | "au"
  | "hk"
  | "jp"
  | "ca"
  | "my"
  | "eu"
  | "ae"
  | "in"
  | "global";

export type LanguageCode =
  | "en"
  | "zh"
  | "zh-HK"
  | "ms"
  | "ta"
  | "ja"
  | "fr"
  | "es"
  | "de"
  | "hi"
  | "ar";

export type HolidayThemeId =
  | "none"
  | "lunar_new_year"
  | "hari_raya"
  | "deepavali"
  | "sakura"
  | "festive_winter"
  | "summer_solstice"
  | "autumn_harvest"
  | "eid_crescent"
  | "diwali_lights"
  | "national_heritage";

export interface CountryConfig {
  code: CountryCode;
  iso2: string[]; // Cloudflare cf.country codes mapping here
  name: string;
  nativeName: string;
  currency: string;
  languages: LanguageCode[];
  defaultLanguage: LanguageCode;
  featuredThemeByMonth: Record<number, HolidayThemeId>; // 1..12
  defaultHolidayTheme: HolidayThemeId;
}

export interface LanguageOption {
  code: LanguageCode;
  nativeLabel: string;
  englishName: string;
  dir?: "ltr" | "rtl";
}

export const LANGUAGES: Record<LanguageCode, LanguageOption> = {
  en: { code: "en", nativeLabel: "English", englishName: "English", dir: "ltr" },
  zh: { code: "zh", nativeLabel: "中文", englishName: "Chinese (Simplified)", dir: "ltr" },
  "zh-HK": { code: "zh-HK", nativeLabel: "繁體中文", englishName: "Chinese (Traditional)", dir: "ltr" },
  ms: { code: "ms", nativeLabel: "Bahasa Melayu", englishName: "Malay", dir: "ltr" },
  ta: { code: "ta", nativeLabel: "தமிழ்", englishName: "Tamil", dir: "ltr" },
  ja: { code: "ja", nativeLabel: "日本語", englishName: "Japanese", dir: "ltr" },
  fr: { code: "fr", nativeLabel: "Français", englishName: "French", dir: "ltr" },
  es: { code: "es", nativeLabel: "Español", englishName: "Spanish", dir: "ltr" },
  de: { code: "de", nativeLabel: "Deutsch", englishName: "German", dir: "ltr" },
  hi: { code: "hi", nativeLabel: "हिन्दी", englishName: "Hindi", dir: "ltr" },
  ar: { code: "ar", nativeLabel: "العربية", englishName: "Arabic", dir: "rtl" },
};

export const COUNTRIES: Record<CountryCode, CountryConfig> = {
  sg: {
    code: "sg",
    iso2: ["SG"],
    name: "Singapore",
    nativeName: "Singapore",
    currency: "SGD",
    languages: ["en", "zh", "ms", "ta"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "lunar_new_year",
      2: "lunar_new_year",
      3: "hari_raya",
      4: "hari_raya",
      8: "national_heritage",
      10: "deepavali",
      11: "deepavali",
      12: "festive_winter",
    },
    defaultHolidayTheme: "lunar_new_year",
  },
  us: {
    code: "us",
    iso2: ["US"],
    name: "United States",
    nativeName: "United States",
    currency: "USD",
    languages: ["en", "es"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      7: "summer_solstice",
      10: "autumn_harvest",
      11: "autumn_harvest",
      12: "festive_winter",
      1: "festive_winter",
    },
    defaultHolidayTheme: "festive_winter",
  },
  uk: {
    code: "uk",
    iso2: ["GB", "UK", "IE"],
    name: "United Kingdom",
    nativeName: "United Kingdom",
    currency: "GBP",
    languages: ["en"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      6: "summer_solstice",
      7: "summer_solstice",
      10: "autumn_harvest",
      11: "festive_winter",
      12: "festive_winter",
      1: "festive_winter",
    },
    defaultHolidayTheme: "festive_winter",
  },
  au: {
    code: "au",
    iso2: ["AU", "NZ"],
    name: "Australia",
    nativeName: "Australia",
    currency: "AUD",
    languages: ["en"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "summer_solstice",
      2: "summer_solstice",
      12: "summer_solstice",
      4: "autumn_harvest",
    },
    defaultHolidayTheme: "summer_solstice",
  },
  hk: {
    code: "hk",
    iso2: ["HK", "MO", "TW"],
    name: "Hong Kong",
    nativeName: "香港",
    currency: "HKD",
    languages: ["en", "zh-HK"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "lunar_new_year",
      2: "lunar_new_year",
      9: "autumn_harvest",
      10: "autumn_harvest",
      12: "festive_winter",
    },
    defaultHolidayTheme: "lunar_new_year",
  },
  jp: {
    code: "jp",
    iso2: ["JP"],
    name: "Japan",
    nativeName: "日本",
    currency: "JPY",
    languages: ["ja", "en"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "festive_winter",
      3: "sakura",
      4: "sakura",
      5: "sakura",
      10: "autumn_harvest",
      11: "autumn_harvest",
      12: "festive_winter",
    },
    defaultHolidayTheme: "sakura",
  },
  ca: {
    code: "ca",
    iso2: ["CA"],
    name: "Canada",
    nativeName: "Canada",
    currency: "CAD",
    languages: ["en", "fr"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      7: "summer_solstice",
      10: "autumn_harvest",
      11: "autumn_harvest",
      12: "festive_winter",
      1: "festive_winter",
    },
    defaultHolidayTheme: "festive_winter",
  },
  my: {
    code: "my",
    iso2: ["MY", "BN"],
    name: "Malaysia",
    nativeName: "Malaysia",
    currency: "MYR",
    languages: ["en", "ms", "zh", "ta"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "lunar_new_year",
      2: "lunar_new_year",
      3: "hari_raya",
      4: "hari_raya",
      8: "national_heritage",
      10: "deepavali",
      11: "deepavali",
      12: "festive_winter",
    },
    defaultHolidayTheme: "hari_raya",
  },
  eu: {
    code: "eu",
    iso2: ["FR", "DE", "NL", "ES", "IT", "BE", "AT", "CH", "SE", "NO", "DK", "FI", "PT", "PL"],
    name: "Europe",
    nativeName: "Europe",
    currency: "EUR",
    languages: ["en", "fr", "de", "es"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      6: "summer_solstice",
      7: "summer_solstice",
      10: "autumn_harvest",
      12: "festive_winter",
      1: "festive_winter",
    },
    defaultHolidayTheme: "festive_winter",
  },
  ae: {
    code: "ae",
    iso2: ["AE", "QA", "SA", "BH", "KW", "OM"],
    name: "UAE & Gulf",
    nativeName: "الإمارات",
    currency: "AED",
    languages: ["en", "ar"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      3: "eid_crescent",
      4: "eid_crescent",
      6: "eid_crescent",
      12: "national_heritage",
      1: "eid_crescent",
    },
    defaultHolidayTheme: "eid_crescent",
  },
  in: {
    code: "in",
    iso2: ["IN"],
    name: "India",
    nativeName: "भारत",
    currency: "INR",
    languages: ["en", "hi", "ta"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      1: "diwali_lights",
      8: "national_heritage",
      10: "diwali_lights",
      11: "diwali_lights",
      12: "festive_winter",
    },
    defaultHolidayTheme: "diwali_lights",
  },
  global: {
    code: "global",
    iso2: [],
    name: "Global",
    nativeName: "Global",
    currency: "USD",
    languages: ["en", "zh", "zh-HK", "ms", "ta", "ja", "fr", "es", "de", "hi", "ar"],
    defaultLanguage: "en",
    featuredThemeByMonth: {
      12: "festive_winter",
      1: "festive_winter",
      3: "sakura",
      4: "sakura",
      6: "summer_solstice",
      10: "autumn_harvest",
    },
    defaultHolidayTheme: "festive_winter",
  },
};

export const COUNTRY_LIST: CountryConfig[] = Object.values(COUNTRIES);

export function isValidCountryCode(value: string | undefined): value is CountryCode {
  return Boolean(value && value in COUNTRIES);
}

export function mapIsoToCountryCode(iso?: string | null): CountryCode {
  if (!iso) return "global";
  const upper = iso.toUpperCase();
  for (const c of COUNTRY_LIST) {
    if (c.iso2.includes(upper)) return c.code;
  }
  return "global";
}

export function resolveHolidayTheme(
  countryCode: CountryCode,
  settings: {
    holidayThemesEnabled: boolean;
    activeThemeMode: string;
    disabledCountries: string[];
  },
  now = new Date()
): HolidayThemeId {
  if (!settings.holidayThemesEnabled) return "none";
  if (settings.disabledCountries.includes(countryCode)) return "none";
  if (settings.activeThemeMode && settings.activeThemeMode !== "auto") {
    return settings.activeThemeMode as HolidayThemeId;
  }
  const month = now.getMonth() + 1;
  const cfg = COUNTRIES[countryCode] ?? COUNTRIES.global;
  return cfg.featuredThemeByMonth[month] ?? cfg.defaultHolidayTheme;
}
