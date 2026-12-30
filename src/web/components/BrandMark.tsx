interface BrandMarkProps {
  className?: string;
  variant?: "badge" | "outline";
}

/**
 * Official MilesPost App Icon Mark (Midnight Navy · Emerald · Solar Gold · Sunset Plane).
 * Shared identically across WebApp, Apple, Android, and HarmonyOS NEXT.
 */
export function BrandMark({
  className = "w-9 h-9",
}: BrandMarkProps) {
  return (
    <img
      src="/milespost-icon.png"
      alt="MilesPost"
      decoding="async"
      className={`${className} rounded-[22%] object-cover shadow-[0_6px_18px_rgba(4,8,24,0.45)] ring-1 ring-[#354E9B]/60 select-none`}
    />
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
    size === "lg" ? "w-12 h-12" : size === "sm" ? "w-7 h-7" : "w-10 h-10";
  const wordSize =
    size === "lg"
      ? "text-[25px] tracking-[0.06em]"
      : size === "sm"
        ? "text-[15px] tracking-[0.06em]"
        : "text-[20px] tracking-[0.06em]";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <BrandMark
        className={`${iconSize} shrink-0 transition-transform duration-300 group-hover:scale-[1.04]`}
        variant="badge"
      />
      <div className="text-left leading-none">
        <span
          className={`font-editorial font-bold text-[#F7F4EA] block ${wordSize}`}
        >
          MilesPost
        </span>
        {showTagline && (
          <span className="hidden sm:block text-[10px] font-sans font-bold uppercase tracking-[0.14em] text-[#9BB4E0] mt-1">
            {tagline}
          </span>
        )}
      </div>
    </div>
  );
}
