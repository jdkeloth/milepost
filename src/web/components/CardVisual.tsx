import { useState } from "react";
import type { CardNetwork, CardVisualStyle } from "../../shared/presets.ts";
import {
  resolveCardBrandLogos,
  resolveNetworkLogo,
  resolveProgramBrandLogo,
} from "../lib/brandLogos.ts";
import { resolveCardArtwork } from "../lib/cardArtwork.ts";

interface VisualPalette {
  bg: string;
  accent: string;
  text: string;
  subtext: string;
  chipColor: "gold" | "silver";
  pattern: "batik" | "guilloche" | "waves" | "grid" | "horizon" | "radial";
}

const CARD_PALETTES: Record<CardVisualStyle, VisualPalette> = {
  obsidian: {
    bg: "linear-gradient(135deg, #272624 0%, #141312 58%, #221F1D 100%)",
    accent: "#DFB878",
    text: "#FAF7F2",
    subtext: "#B8B1A5",
    chipColor: "gold",
    pattern: "grid",
  },
  navy_gold: {
    bg: "linear-gradient(135deg, #1B365D 0%, #0E1F3A 62%, #1C2E4A 100%)",
    accent: "#E3B866",
    text: "#FAF7F2",
    subtext: "#B9C9DE",
    chipColor: "gold",
    pattern: "batik",
  },
  sapphire: {
    bg: "linear-gradient(135deg, #1555A8 0%, #0B2D63 60%, #134487 100%)",
    accent: "#8EC3F5",
    text: "#FFFFFF",
    subtext: "#BDD8F4",
    chipColor: "silver",
    pattern: "grid",
  },
  champagne_gold: {
    bg: "linear-gradient(135deg, #DFBE7E 0%, #BC9045 55%, #8F6828 100%)",
    accent: "#FFF4D9",
    text: "#1B160D",
    subtext: "#453314",
    chipColor: "gold",
    pattern: "guilloche",
  },
  titanium: {
    bg: "linear-gradient(135deg, #E2E4E6 0%, #B8BEC4 52%, #8F969E 100%)",
    accent: "#FFFFFF",
    text: "#181B1F",
    subtext: "#3C424A",
    chipColor: "silver",
    pattern: "guilloche",
  },
  emerald: {
    bg: "linear-gradient(135deg, #1D6E59 0%, #0F4034 62%, #195948 100%)",
    accent: "#9ED9C4",
    text: "#F7FBF9",
    subtext: "#B4DDD0",
    chipColor: "gold",
    pattern: "waves",
  },
  crimson: {
    bg: "linear-gradient(135deg, #B51B29 0%, #6E0D17 62%, #911420 100%)",
    accent: "#F3B6BC",
    text: "#FFF9F9",
    subtext: "#F0C5C9",
    chipColor: "silver",
    pattern: "horizon",
  },
  yuu_teal: {
    bg: "linear-gradient(135deg, #0092B3 0%, #006687 56%, #B8275B 100%)",
    accent: "#FFD166",
    text: "#FFFFFF",
    subtext: "#D9F3FA",
    chipColor: "gold",
    pattern: "radial",
  },
  woolworths_green: {
    bg: "linear-gradient(135deg, #1E7E3E 0%, #104D25 60%, #2A8A45 100%)",
    accent: "#B6E66D",
    text: "#FFFFFF",
    subtext: "#CBEED6",
    chipColor: "silver",
    pattern: "radial",
  },
  flybuys_blue: {
    bg: "linear-gradient(135deg, #0077D4 0%, #004793 60%, #0095DA 100%)",
    accent: "#9CE0FF",
    text: "#FFFFFF",
    subtext: "#CFEBFF",
    chipColor: "silver",
    pattern: "waves",
  },
  cathay_jade: {
    bg: "linear-gradient(135deg, #006E6C 0%, #004241 62%, #0A5B5A 100%)",
    accent: "#C5E3DF",
    text: "#F5FBF9",
    subtext: "#AED4D1",
    chipColor: "silver",
    pattern: "horizon",
  },
  ana_blue: {
    bg: "linear-gradient(135deg, #1851A3 0%, #0C2B63 60%, #2272C9 100%)",
    accent: "#89D0F5",
    text: "#FFFFFF",
    subtext: "#C2DDF7",
    chipColor: "gold",
    pattern: "horizon",
  },
  jal_red: {
    bg: "linear-gradient(135deg, #C71E26 0%, #7F1016 62%, #A6171E 100%)",
    accent: "#F7D9A8",
    text: "#FFFFFF",
    subtext: "#F5C6C9",
    chipColor: "gold",
    pattern: "radial",
  },
  plum_rose: {
    bg: "linear-gradient(135deg, #742D52 0%, #3F162C 60%, #5C2240 100%)",
    accent: "#EBC2D5",
    text: "#FDF8FA",
    subtext: "#DFB8CA",
    chipColor: "gold",
    pattern: "guilloche",
  },
  marriott_burgundy: {
    bg: "linear-gradient(135deg, #6A2535 0%, #3B121C 62%, #571D2B 100%)",
    accent: "#E6AF8F",
    text: "#FDF7F5",
    subtext: "#DFBCC3",
    chipColor: "gold",
    pattern: "grid",
  },
  cobalt_wave: {
    bg: "linear-gradient(135deg, #214B75 0%, #102A45 60%, #285C8C 100%)",
    accent: "#9AD2F5",
    text: "#F7FBFF",
    subtext: "#B8D4EA",
    chipColor: "silver",
    pattern: "waves",
  },
  sand_gold: {
    bg: "linear-gradient(135deg, #9C7847 0%, #5B4324 62%, #7D5E34 100%)",
    accent: "#F3D9A6",
    text: "#FFFBF2",
    subtext: "#E8D5B5",
    chipColor: "gold",
    pattern: "batik",
  },
};

export function inferCardStyle(name: string, issuer: string): {
  style: CardVisualStyle;
  network: CardNetwork;
} {
  const s = `${name} ${issuer}`.toLowerCase();
  let style: CardVisualStyle = "obsidian";
  if (s.includes("yuu")) style = "yuu_teal";
  else if (s.includes("posb")) style = "sapphire";
  else if (s.includes("woolworths") || s.includes("everyday rewards")) style = "woolworths_green";
  else if (s.includes("flybuys") || s.includes("coles")) style = "flybuys_blue";
  else if (s.includes("krisflyer uob") || s.includes("british airways") || s.includes("hyatt") || s.includes("avion")) style = "navy_gold";
  else if (s.includes("sapphire") || s.includes("cobalt") || s.includes("united")) style = "sapphire";
  else if (s.includes("gold") || s.includes("ascend") || s.includes("commbank") || s.includes("maybank")) style = "champagne_gold";
  else if (s.includes("platinum") || s.includes("explorer")) style = "titanium";
  else if (s.includes("cathay")) style = "cathay_jade";
  else if (s.includes("ana ")) style = "ana_blue";
  else if (s.includes("jal ")) style = "jal_red";
  else if (s.includes("qantas") || s.includes("virgin") || s.includes("revolution") || s.includes("everymile") || s.includes("scotia")) style = "crimson";
  else if (s.includes("woman") || s.includes("lady")) style = "plum_rose";
  else if (s.includes("bonvoy") || s.includes("marriott") || s.includes("skywards") || s.includes("velocity")) style = "marriott_burgundy";
  else if (s.includes("journey") || s.includes("aeroplan") || s.includes("atlas")) style = "emerald";
  else if (s.includes("90") || s.includes("altitude") || s.includes("barclaycard") || s.includes("strata")) style = "cobalt_wave";
  else if (s.includes("etihad") || s.includes("miles & more")) style = "sand_gold";

  let network: CardNetwork = "visa";
  if (s.includes("amex") || s.includes("american express")) network = "amex";
  else if (s.includes("mastercard") || s.includes("posb") || s.includes("world") || s.includes("krisflyer uob") || s.includes("citi rewards") || s.includes("cathay") || s.includes("bilt") || s.includes("barclaycard") || s.includes("virgin") || s.includes("flybuys") || s.includes("commbank") || s.includes("westpac") || s.includes("premier platinum")) network = "mastercard";
  else if (s.includes("jcb") || s.includes("jal ")) network = "jcb";
  else if (s.includes("everyday rewards")) network = "loyalty";

  return { style, network };
}

function OfficialNetworkLogo({
  network,
  light,
  compact,
}: {
  network: CardNetwork;
  light: boolean;
  compact: boolean;
}) {
  const logo = resolveNetworkLogo(network);
  if (logo) {
    return (
      <span className="inline-flex items-center justify-center bg-white/95 rounded-[4px] px-1.5 py-0.5 shadow-xs">
        <img
          src={logo.src}
          alt={logo.label}
          loading="lazy"
          className={compact ? "h-3.5 w-auto max-w-[36px] object-contain" : "h-4 w-auto max-w-[44px] object-contain"}
        />
      </span>
    );
  }
  return (
    <span
      className={`text-[9px] font-semibold uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-[3px] ${
        light ? "bg-white/20 text-white" : "bg-black/10 text-black/80"
      }`}
    >
      REWARDS
    </span>
  );
}

/**
 * ISO-proportioned (1.586:1) credit / rewards card graphic displaying the
 * exact authentic real-world card face design (59 global official cards),
 * falling back to an official bank/network logo stylized card only for
 * custom user-created cards.
 */
export function CreditCardGraphic({
  presetId,
  name,
  issuer,
  programShort,
  currency,
  topRateLabel,
  visualStyle,
  network,
  cardTier,
  compact = false,
  eager = false,
}: {
  presetId?: string;
  name: string;
  issuer: string;
  programShort?: string;
  currency: string;
  topRateLabel?: string;
  visualStyle?: CardVisualStyle;
  network?: CardNetwork;
  cardTier?: string;
  compact?: boolean;
  eager?: boolean;
}) {
  const [imgError, setImgError] = useState(false);
  const artwork = resolveCardArtwork(presetId, name, issuer);

  if (artwork && !imgError) {
    if (artwork.layout === "vertical") {
      return (
        <div
          className={`relative aspect-[1.586/1] w-full rounded-[11px] overflow-hidden select-none bg-gradient-to-br from-[#1C2C63] via-[#152252] to-[#0E173B] border border-[#324B96] shadow-[0_12px_28px_rgba(4,8,24,0.45)] flex items-center justify-center ${
            compact ? "p-2" : "p-3"
          }`}
        >
          <img
            src={artwork.src}
            alt={name}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            onError={() => setImgError(true)}
            className="h-full w-auto max-w-full object-contain rounded-[6px] shadow-[0_10px_22px_rgba(4,8,24,0.5)]"
          />
        </div>
      );
    }

    if (artwork.layout === "contain") {
      return (
        <div
          className={`relative aspect-[1.586/1] w-full rounded-[11px] overflow-hidden select-none bg-gradient-to-br from-[#1C2C63] via-[#152252] to-[#0E173B] border border-[#324B96] shadow-[0_12px_28px_rgba(4,8,24,0.45)] flex items-center justify-center ${
            compact ? "p-1.5" : "p-2.5"
          }`}
        >
          <img
            src={artwork.src}
            alt={name}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            onError={() => setImgError(true)}
            className="max-w-full max-h-full object-contain drop-shadow-[0_10px_20px_rgba(4,8,24,0.55)]"
          />
        </div>
      );
    }

    return (
      <div
        className={`relative aspect-[1.586/1] w-full rounded-[11px] overflow-hidden select-none bg-gradient-to-br from-[#1C2C63] via-[#152252] to-[#0E173B] border border-[#324B96] shadow-[0_12px_28px_rgba(4,8,24,0.45)] flex items-center justify-center ${
          compact ? "p-1" : "p-1.5"
        }`}
      >
        <img
          src={artwork.src}
          alt={name}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setImgError(true)}
          className="max-w-full max-h-full w-full h-full object-contain rounded-[7px]"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(125deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 44%, rgba(0,0,0,0.04) 100%)",
          }}
        />
      </div>
    );
  }

  const inferred = inferCardStyle(name, issuer);
  const styleKey = visualStyle ?? inferred.style;
  const net = network ?? inferred.network;
  const pal = CARD_PALETTES[styleKey] ?? CARD_PALETTES.obsidian;
  const isLightText =
    pal.text.startsWith("#F") || pal.text.startsWith("#W") || pal.text === "#FFFFFF";
  const brandLogos = resolveCardBrandLogos(issuer, name);

  return (
    <div
      style={{ background: pal.bg, color: pal.text }}
      className={`relative aspect-[1.586/1] w-full rounded-[10px] overflow-hidden select-none shadow-[0_12px_28px_rgba(23,22,20,0.18)] border border-white/15 flex flex-col justify-between ${
        compact ? "p-3.5" : "p-4.5 sm:p-5"
      }`}
    >
      {/* Subtle Geometric Card Surface Pattern */}
      <svg
        viewBox="0 0 320 200"
        fill="none"
        className="absolute inset-0 w-full h-full pointer-events-none opacity-25"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {pal.pattern === "guilloche" && (
          <>
            <circle cx="255" cy="95" r="78" stroke={pal.accent} strokeWidth="0.9" />
            <circle cx="255" cy="95" r="62" stroke={pal.accent} strokeWidth="0.7" />
            <circle cx="255" cy="95" r="46" stroke={pal.accent} strokeWidth="0.6" />
          </>
        )}
        {pal.pattern === "batik" && (
          <>
            <path d="M180 -10 Q250 100 175 210" stroke={pal.accent} strokeWidth="1.2" />
            <path d="M210 -10 Q285 100 205 210" stroke={pal.accent} strokeWidth="1.1" />
            <path d="M240 -10 Q315 100 235 210" stroke={pal.accent} strokeWidth="0.9" />
          </>
        )}
        {pal.pattern === "waves" && (
          <>
            <path d="M-10 140 Q90 90 185 138 T335 125" stroke={pal.accent} strokeWidth="1.2" />
            <path d="M-10 162 Q95 112 195 158 T335 145" stroke={pal.accent} strokeWidth="1" />
          </>
        )}
        {pal.pattern === "horizon" && (
          <>
            <path d="M0 155 Q160 85 320 130" stroke={pal.accent} strokeWidth="1.4" />
            <path d="M190 45 L290 18 L255 62 Z" fill={pal.accent} fillOpacity="0.22" />
          </>
        )}
        {pal.pattern === "radial" && (
          <>
            <circle cx="280" cy="30" r="90" fill={pal.accent} fillOpacity="0.18" />
            <circle cx="40" cy="185" r="65" stroke={pal.accent} strokeWidth="1.1" />
          </>
        )}
        {pal.pattern === "grid" && (
          <>
            <line x1="210" y1="0" x2="210" y2="200" stroke={pal.accent} strokeWidth="0.6" />
            <line x1="255" y1="0" x2="255" y2="200" stroke={pal.accent} strokeWidth="0.6" />
            <line x1="0" y1="125" x2="320" y2="125" stroke={pal.accent} strokeWidth="0.6" />
          </>
        )}
      </svg>

      {/* Subtle sheen */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(120deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.02) 45%, rgba(0,0,0,0.14) 100%)",
        }}
      />

      {/* Top Row: Authentic Official Bank & Co-Brand Logos (Unaltered) + Top Earn Rate */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        {brandLogos.length > 0 ? (
          <div className="inline-flex items-center gap-1.5 bg-white/96 rounded-[5px] px-2 py-1 shadow-[0_2px_8px_rgba(0,0,0,0.14)] max-w-[68%]">
            {brandLogos.map((logo, idx) => (
              <span key={logo.src} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span className="text-[#C8C2B6] text-[10px] font-light">×</span>}
                <img
                  src={logo.src}
                  alt={logo.label}
                  loading="lazy"
                  className={
                    compact
                      ? "h-3.5 w-auto max-w-[54px] object-contain"
                      : "h-[18px] w-auto max-w-[76px] object-contain"
                  }
                />
              </span>
            ))}
          </div>
        ) : (
          <div className="min-w-0">
            <p
              style={{ color: pal.accent }}
              className={`font-semibold uppercase tracking-[0.14em] truncate ${
                compact ? "text-[8px]" : "text-[10px]"
              }`}
            >
              {issuer}
            </p>
          </div>
        )}

        <div className="flex flex-col items-end gap-0.5 shrink-0">
          {topRateLabel && (
            <span
              className={`font-mono font-semibold rounded-[3px] ${
                compact ? "text-[9px] px-1.5 py-0.5" : "text-[10px] px-2 py-0.5"
              } ${isLightText ? "bg-white/18 text-white" : "bg-black/12 text-black"}`}
            >
              {topRateLabel}
            </span>
          )}
          {!compact && cardTier && (
            <span style={{ color: pal.subtext }} className="text-[9px] uppercase tracking-[0.14em] opacity-85">
              {cardTier}
            </span>
          )}
        </div>
      </div>

      {/* Middle Row: Realistic EMV Metallic Chip + Contactless Waves */}
      <div className="relative z-10 flex items-center gap-2.5 my-1">
        <div
          className={`rounded-[4px] border overflow-hidden relative ${
            compact ? "w-7 h-5" : "w-9 h-7"
          } ${
            pal.chipColor === "gold"
              ? "bg-gradient-to-br from-[#F2D99B] via-[#D4AE5E] to-[#9E7932] border-[#F8E7BA]/60"
              : "bg-gradient-to-br from-[#ECEEF0] via-[#C3C8CE] to-[#8C939C] border-white/60"
          }`}
        >
          <div className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
          <div className="absolute inset-y-0 left-1/3 w-px bg-black/20" />
          <div className="absolute inset-y-0 right-1/3 w-px bg-black/20" />
        </div>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          className={compact ? "w-3.5 h-3.5 opacity-60" : "w-4 h-4 opacity-65"}
          aria-hidden="true"
        >
          <path d="M5 13 C7.2 10.8 7.2 9.2 5 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8.5 15 C11.8 11.7 11.8 8.3 8.5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M12 17 C16.4 12.6 16.4 7.4 12 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>

      {/* Bottom Row: Card Name, Rewards Brand & Authentic Network Logo */}
      <div className="relative z-10 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={`font-editorial font-medium leading-tight truncate ${
              compact ? "text-xs" : "text-[15px]"
            }`}
          >
            {name}
          </p>
          <p
            style={{ color: pal.subtext }}
            className={`font-mono uppercase tracking-[0.12em] mt-0.5 truncate ${
              compact ? "text-[8px]" : "text-[10px]"
            }`}
          >
            {programShort ? `${programShort} · ${currency}` : currency}
          </p>
        </div>
        <div className="shrink-0">
          <OfficialNetworkLogo network={net} light={isLightText} compact={compact} />
        </div>
      </div>
    </div>
  );
}

/**
 * Official Airline / Bank / Retail Rewards Brand Emblem displaying the
 * exact authentic brand logo (falling back to a clean monogram only for custom user brands).
 */
export function BrandEmblemBadge({
  name,
  shortName,
  programType,
  brandPrimary = "#171614",
  brandSecondary = "#C6944A",
  brandCode,
  size = "md",
}: {
  name: string;
  shortName: string;
  programType: string;
  brandPrimary?: string;
  brandSecondary?: string;
  brandCode?: string;
  size?: "sm" | "md" | "lg";
}) {
  const official = resolveProgramBrandLogo(name, shortName);

  const dims =
    size === "lg"
      ? "w-16 h-14 p-2 rounded-[8px]"
      : size === "sm"
        ? "w-9 h-8 p-1 rounded-[5px]"
        : "w-14 h-11 p-1.5 rounded-[7px]";

  if (official) {
    return (
      <div
        title={name}
        className={`${dims} mp-logo-plate shrink-0 bg-[#FFFFFF] border border-[#E5DFD3] flex items-center justify-center shadow-[0_4px_12px_rgba(4,8,24,0.28)] overflow-hidden`}
      >
        <img
          src={official.src}
          alt={official.label}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  const code =
    brandCode ||
    shortName
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 3)
      .toUpperCase();

  const fallbackDims =
    size === "lg"
      ? "w-14 h-14 text-base rounded-[10px]"
      : size === "sm"
        ? "w-8 h-8 text-[10px] rounded-[6px]"
        : "w-11 h-11 text-xs rounded-[8px]";

  return (
    <div
      style={{
        background: `linear-gradient(135deg, ${brandPrimary} 0%, ${brandPrimary}DD 70%, ${brandSecondary}88 100%)`,
      }}
      title={name}
      className={`${fallbackDims} shrink-0 relative overflow-hidden flex flex-col items-center justify-center text-white font-mono font-semibold tracking-wider shadow-sm border border-black/10`}
    >
      <span
        style={{ backgroundColor: brandSecondary }}
        className="absolute top-0 inset-x-0 h-[3px]"
      />
      <span>{code}</span>
      {size !== "sm" && (
        <span className="text-[7px] uppercase tracking-[0.14em] opacity-75 font-sans mt-0.5">
          {programType}
        </span>
      )}
    </div>
  );
}
