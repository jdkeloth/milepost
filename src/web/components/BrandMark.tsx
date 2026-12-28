import { useId } from "react";

interface BrandMarkProps {
  className?: string;
  variant?: "badge" | "outline";
}

export function BrandMark({
  className = "w-8 h-8",
  variant = "badge",
}: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const brassId = `mp-brass-${uid}`;
  const obsidianId = `mp-obsidian-${uid}`;

  if (variant === "outline") {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M9 28 A23 23 0 0 1 55 28 L55 53.5 Q55 59 49.5 59 L14.5 59 Q9 59 9 53.5 Z"
          stroke="currentColor"
          strokeWidth="2.1"
        />
        <path
          d="M17 21.8 Q21 17.2 25.8 15.8"
          stroke="#9A6324"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M47 21.8 Q43 17.2 38.2 15.8"
          stroke="#9A6324"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M32 10.6 C32.42 13.35 33.18 14.12 35.9 14.5 C33.18 14.88 32.42 15.65 32 18.4 C31.58 15.65 30.82 14.88 28.1 14.5 C30.82 14.12 31.58 13.35 32 10.6 Z"
          fill="#9A6324"
        />
        <path
          d="M19.5 45.2 V25 H23 L32 37.2 L41 25 H44.5 V45.2 H41.3 V30.6 L32 42.9 L22.7 30.6 V45.2 Z"
          fill="currentColor"
        />
        <line
          x1="19.5"
          y1="50.8"
          x2="28.2"
          y2="50.8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <line
          x1="35.8"
          y1="50.8"
          x2="44.5"
          y2="50.8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <rect x="31.2" y="48.8" width="1.6" height="4" rx="0.8" fill="#9A6324" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={brassId}
          x1="18"
          y1="8"
          x2="46"
          y2="54"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#E4C185" />
          <stop offset="50%" stopColor="#C6944A" />
          <stop offset="100%" stopColor="#9A6B29" />
        </linearGradient>
        <linearGradient
          id={obsidianId}
          x1="32"
          y1="4"
          x2="32"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#24221F" />
          <stop offset="100%" stopColor="#12110F" />
        </linearGradient>
      </defs>

      {/* Architectural Milepost Arch / Aircraft Window Monolith */}
      <path
        d="M8 28 A24 24 0 0 1 56 28 L56 54 Q56 60 50 60 L14 60 Q8 60 8 54 Z"
        fill={`url(#${obsidianId})`}
      />

      {/* Inner Architectural Hairline */}
      <path
        d="M11.5 28 A20.5 20.5 0 0 1 52.5 28 L52.5 53.2 Q52.5 56.5 49.2 56.5 L14.8 56.5 Q11.5 56.5 11.5 53.2 Z"
        stroke="#F7F5F0"
        strokeOpacity="0.15"
        strokeWidth="1"
      />

      {/* Sweeping Meridian Horizon Arcs flanking Zenith Waypoint */}
      <path
        d="M16.2 21.6 Q20.4 16.8 25.4 15.5"
        stroke={`url(#${brassId})`}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
      <path
        d="M47.8 21.6 Q43.6 16.8 38.6 15.5"
        stroke={`url(#${brassId})`}
        strokeWidth="1.35"
        strokeLinecap="round"
      />

      {/* Zenith 4-Point Compass Star */}
      <path
        d="M32 10.2 C32.42 13.15 33.25 13.98 36.2 14.4 C33.25 14.82 32.42 15.65 32 18.6 C31.58 15.65 30.75 14.82 27.8 14.4 C30.75 13.98 31.58 13.15 32 10.2 Z"
        fill={`url(#${brassId})`}
      />

      {/* Sculptural Architectural M Monogram with Subtle Two-Plane Contrast */}
      <path
        d="M18.5 45.5 V24.5 H22.2 L32 37.3 L32 43.1 L21.9 30.2 V45.5 Z"
        fill="#F7F5F0"
      />
      <path
        d="M45.5 45.5 V24.5 H41.8 L32 37.3 L32 43.1 L42.1 30.2 V45.5 Z"
        fill="#E7E1D5"
      />

      {/* Cartographic Milepost Datum Rule & Brass Center Tick */}
      <line
        x1="18.5"
        y1="51.2"
        x2="28.2"
        y2="51.2"
        stroke="#F7F5F0"
        strokeOpacity="0.34"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <line
        x1="35.8"
        y1="51.2"
        x2="45.5"
        y2="51.2"
        stroke="#F7F5F0"
        strokeOpacity="0.34"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <rect x="31.2" y="49.2" width="1.6" height="4" rx="0.8" fill={`url(#${brassId})`} />
    </svg>
  );
}

export function BrandLockup({
  size = "md",
  showTagline = true,
  tagline = "Global Miles & Travel Rewards",
}: {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  tagline?: string;
}) {
  const iconSize =
    size === "lg" ? "w-11 h-11" : size === "sm" ? "w-6 h-6" : "w-9 h-9";
  const wordSize =
    size === "lg"
      ? "text-[24px] tracking-[0.16em]"
      : size === "sm"
        ? "text-[14px] tracking-[0.15em]"
        : "text-[19px] tracking-[0.16em]";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <BrandMark
        className={`${iconSize} shrink-0 drop-shadow-[0_1px_2px_rgba(23,22,20,0.12)] transition-transform duration-300 group-hover:scale-[1.03]`}
        variant="badge"
      />
      <div className="text-left leading-none">
        <span
          className={`font-editorial font-medium text-[#171614] block ${wordSize}`}
        >
          MILEPOST
        </span>
        {showTagline && (
          <span className="hidden sm:block text-[8.5px] font-sans font-medium uppercase tracking-[0.2em] text-[#8B867C] mt-1">
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
