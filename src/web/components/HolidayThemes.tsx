import type { HolidayThemeId } from "../../shared/countries.ts";

export interface HolidayThemeMeta {
  id: HolidayThemeId;
  label: string;
  seasonNote: string;
  ribbonBg: string;
  ribbonBorder: string;
  accentColor: string;
  accentSoft: string;
  inkColor: string;
}

export const HOLIDAY_THEMES: Record<HolidayThemeId, HolidayThemeMeta> = {
  none: {
    id: "none",
    label: "Classic Warm Editorial",
    seasonNote: "",
    ribbonBg: "transparent",
    ribbonBorder: "transparent",
    accentColor: "#C85A32",
    accentSoft: "#FDF1EB",
    inkColor: "#171614",
  },
  lunar_new_year: {
    id: "lunar_new_year",
    label: "Lunar New Year",
    seasonNote: "Wishing you prosperous journeys and abundant miles this Lunar New Year",
    ribbonBg: "#FDF2EE",
    ribbonBorder: "#E8C5BA",
    accentColor: "#A62B2B",
    accentSoft: "#FBECE8",
    inkColor: "#691919",
  },
  hari_raya: {
    id: "hari_raya",
    label: "Hari Raya Aidilfitri",
    seasonNote: "Selamat Hari Raya — warm wishes for joyful homecomings and safe travels",
    ribbonBg: "#EEF6F2",
    ribbonBorder: "#BDD8CA",
    accentColor: "#1B6B5A",
    accentSoft: "#E6F3EE",
    inkColor: "#13473C",
  },
  deepavali: {
    id: "deepavali",
    label: "Deepavali",
    seasonNote: "Happy Deepavali — celebrating light, warmth, and bright journeys ahead",
    ribbonBg: "#FDF5EA",
    ribbonBorder: "#E8CFA8",
    accentColor: "#B86B19",
    accentSoft: "#FBF0DE",
    inkColor: "#6B3D0D",
  },
  sakura: {
    id: "sakura",
    label: "Sakura Spring Season",
    seasonNote: "Spring Cherry Blossom Season — wishing you memorable departures",
    ribbonBg: "#FCF2F4",
    ribbonBorder: "#E8CBD2",
    accentColor: "#A3485E",
    accentSoft: "#F9EBEF",
    inkColor: "#6A2B3B",
  },
  festive_winter: {
    id: "festive_winter",
    label: "Winter Holiday & New Year",
    seasonNote: "Season's Greetings — celebrating a year of travels and new horizons ahead",
    ribbonBg: "#EFF3F7",
    ribbonBorder: "#C5D2E0",
    accentColor: "#24476B",
    accentSoft: "#E8EFF6",
    inkColor: "#1A334D",
  },
  summer_solstice: {
    id: "summer_solstice",
    label: "Summer Travel Season",
    seasonNote: "Sunlit Summer Horizons — make every holiday booking go further",
    ribbonBg: "#FDF6EA",
    ribbonBorder: "#E9D4AD",
    accentColor: "#C57A25",
    accentSoft: "#FBF1DF",
    inkColor: "#6E4312",
  },
  autumn_harvest: {
    id: "autumn_harvest",
    label: "Autumn & Harvest Season",
    seasonNote: "Golden Autumn Travels — warm wishes for the harvest season",
    ribbonBg: "#FAF1EA",
    ribbonBorder: "#E3C6B0",
    accentColor: "#B1522B",
    accentSoft: "#F7EAE0",
    inkColor: "#6B2E16",
  },
  eid_crescent: {
    id: "eid_crescent",
    label: "Eid & Crescent Season",
    seasonNote: "Eid Mubarak — peace, blessings, and rewarding journeys across the globe",
    ribbonBg: "#EEF5F4",
    ribbonBorder: "#BCD6D1",
    accentColor: "#1C635A",
    accentSoft: "#E5F2F0",
    inkColor: "#12423C",
  },
  diwali_lights: {
    id: "diwali_lights",
    label: "Diwali Festival of Lights",
    seasonNote: "Shubh Deepavali — luminous celebrations and prosperous travels ahead",
    ribbonBg: "#FCF2EC",
    ribbonBorder: "#E6C7B3",
    accentColor: "#B34B27",
    accentSoft: "#F9EAE1",
    inkColor: "#6B2912",
  },
  national_heritage: {
    id: "national_heritage",
    label: "National Heritage Celebration",
    seasonNote: "Celebrating National Heritage — proud horizons at home and abroad",
    ribbonBg: "#FCF1F1",
    ribbonBorder: "#E5C2C2",
    accentColor: "#A82E34",
    accentSoft: "#F9E9EA",
    inkColor: "#68191D",
  },
};

/**
 * Custom fine-line architectural SVG holiday emblems — zero emojis.
 */
export function HolidayMotifSvg({
  theme,
  className = "w-7 h-7",
}: {
  theme: HolidayThemeId;
  className?: string;
}) {
  switch (theme) {
    case "lunar_new_year":
      // Sculptural Silk Lantern fine-line emblem
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <line x1="18" y1="3" x2="18" y2="7" stroke="#C6944A" strokeWidth="1.4" />
          <rect x="13.5" y="7" width="9" height="2.4" rx="0.8" fill="#C6944A" />
          <ellipse cx="18" cy="18" rx="9.5" ry="8.5" stroke="#A62B2B" strokeWidth="1.5" fill="#FBECE8" />
          <ellipse cx="18" cy="18" rx="4.5" ry="8.5" stroke="#A62B2B" strokeWidth="1.15" />
          <line x1="18" y1="9.5" x2="18" y2="26.5" stroke="#C6944A" strokeWidth="1.1" />
          <rect x="14" y="26.5" width="8" height="2.2" rx="0.8" fill="#C6944A" />
          <path d="M16 29 L15 33.5 M18 29 V34 M20 29 L21 33.5" stroke="#A62B2B" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case "hari_raya":
      // Geometric woven ketupat diamond & 8-point star motif
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M18 4 L30 18 L18 32 L6 18 Z" stroke="#1B6B5A" strokeWidth="1.5" fill="#E6F3EE" />
          <path d="M12 11 L24 25 M24 11 L12 25" stroke="#1B6B5A" strokeWidth="1.1" strokeOpacity="0.6" />
          <path d="M18 11.5 L20 16 L24.5 18 L20 20 L18 24.5 L16 20 L11.5 18 L16 16 Z" fill="#C6944A" />
        </svg>
      );

    case "deepavali":
    case "diwali_lights":
      // Architectural brass diya oil lamp & lotus rays
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M18 5.5 C20.5 9.8 21.5 12.2 18 15.8 C14.5 12.2 15.5 9.8 18 5.5 Z" fill="#C6944A" />
          <path d="M18 9 C19.1 11.2 19.4 12.4 18 14 C16.6 12.4 16.9 11.2 18 9 Z" fill="#FFF7E6" />
          <path d="M6.5 19.5 C9 26.5 13 29.5 18 29.5 C23 29.5 27 26.5 29.5 19.5 Q18 22.8 6.5 19.5 Z" stroke="#B86B19" strokeWidth="1.5" fill="#FBF0DE" />
          <line x1="12" y1="32" x2="24" y2="32" stroke="#B86B19" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case "sakura":
      // Minimalist five-petal cherry blossom fine-line drawing
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          {[0, 72, 144, 216, 288].map((deg) => (
            <path
              key={deg}
              d="M18 18 C14.5 13.5 15 7.5 18 5.5 C21 7.5 21.5 13.5 18 18 Z"
              stroke="#A3485E"
              strokeWidth="1.25"
              fill="#F9EBEF"
              transform={`rotate(${deg} 18 18)`}
            />
          ))}
          <circle cx="18" cy="18" r="2.2" fill="#C6944A" />
        </svg>
      );

    case "eid_crescent":
      // Architectural crescent & eight-point compass star
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M22.5 7.5 A11 11 0 1 0 27.5 24.5 A8.5 8.5 0 1 1 22.5 7.5 Z"
            stroke="#1C635A"
            strokeWidth="1.5"
            fill="#E5F2F0"
          />
          <path
            d="M25 9.5 L26.2 12.8 L29.5 14 L26.2 15.2 L25 18.5 L23.8 15.2 L20.5 14 L23.8 12.8 Z"
            fill="#C6944A"
          />
        </svg>
      );

    case "autumn_harvest":
      // Botanical golden leaf architectural line emblem
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 5 C25 10 27.5 17 24.5 23.5 C22 28 18 29 18 29 C18 29 14 28 11.5 23.5 C8.5 17 11 10 18 5 Z"
            stroke="#B1522B"
            strokeWidth="1.45"
            fill="#F7EAE0"
          />
          <path d="M18 8 V32 M18 16 L22.5 13 M18 21 L13.5 18 M18 24 L22 21.5" stroke="#B1522B" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case "summer_solstice":
      // Architectural compass sun emblem
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="6" stroke="#C57A25" strokeWidth="1.5" fill="#FBF1DF" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="18"
              y1="5"
              x2="18"
              y2="9"
              stroke="#C57A25"
              strokeWidth="1.35"
              strokeLinecap="round"
              transform={`rotate(${deg} 18 18)`}
            />
          ))}
        </svg>
      );

    case "national_heritage":
      // Architectural ribbon & 5-star horizon arch
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M7 26 A11 11 0 0 1 29 26" stroke="#A82E34" strokeWidth="1.6" fill="#F9E9EA" />
          <path d="M11 26 A7 7 0 0 1 25 26" stroke="#C6944A" strokeWidth="1.2" />
          <path d="M18 7 L19.1 10.2 L22.4 10.2 L19.7 12.2 L20.7 15.4 L18 13.5 L15.3 15.4 L16.3 12.2 L13.6 10.2 L16.9 10.2 Z" fill="#A82E34" />
        </svg>
      );

    case "festive_winter":
    default:
      // Polar star & crystalline alpine compass constellation
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M18 4 V32 M4 18 H32" stroke="#24476B" strokeWidth="1.35" strokeLinecap="round" />
          <path d="M9 9 L27 27 M27 9 L9 27" stroke="#C6944A" strokeWidth="1.15" strokeLinecap="round" />
          <path d="M18 11.5 L20.2 15.8 L24.5 18 L20.2 20.2 L18 24.5 L15.8 20.2 L11.5 18 L15.8 15.8 Z" fill="#E8EFF6" stroke="#24476B" strokeWidth="1.2" />
          <circle cx="18" cy="18" r="2" fill="#C6944A" />
        </svg>
      );
  }
}

export function HolidayBanner({
  theme,
  countryName,
}: {
  theme: HolidayThemeId;
  countryName: string;
}) {
  if (theme === "none") return null;
  const meta = HOLIDAY_THEMES[theme];
  if (!meta) return null;

  return (
    <div
      style={{
        backgroundColor: meta.ribbonBg,
        borderColor: meta.ribbonBorder,
      }}
      className="border-b transition-colors duration-300"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <HolidayMotifSvg theme={theme} className="w-7 h-7 shrink-0" />
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span
              style={{ color: meta.accentColor }}
              className="text-[11px] font-semibold uppercase tracking-[0.14em]"
            >
              {meta.label} · {countryName}
            </span>
            <span style={{ color: meta.inkColor }} className="text-xs opacity-85">
              {meta.seasonNote}
            </span>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-1.5 opacity-60">
          <span
            style={{ backgroundColor: meta.accentColor }}
            className="w-1.5 h-1.5 rounded-full"
          />
          <span
            style={{ color: meta.inkColor }}
            className="text-[10px] uppercase tracking-[0.14em]"
          >
            Seasonal Edition
          </span>
        </div>
      </div>
    </div>
  );
}
