import Image from "next/image";

type KkgLogoProps = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  subtitle?: string;
};

const sizeMap = {
  sm: { px: 36, frame: "h-9 w-9 rounded-[10px]" },
  md: { px: 44, frame: "h-11 w-11 rounded-[12px]" },
  lg: { px: 56, frame: "h-14 w-14 rounded-[15px]" },
};

export function KkgLogoMark({ size = "md", className = "" }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { px, frame } = sizeMap[size];

  return (
    <span
      className={`relative inline-flex shrink-0 overflow-hidden bg-[#070b14] ring-1 ring-cyan-400/35 shadow-[0_8px_22px_rgba(34,211,238,0.25)] ${frame} ${className}`}
    >
      <Image
        src="/kkg-logo.png"
        alt="KKG logo"
        width={px}
        height={px}
        priority
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function KkgLogo({
  size = "md",
  showWordmark = true,
  subtitle = "Command Center",
}: KkgLogoProps) {
  return (
    <span className="inline-flex items-center gap-3">
      <KkgLogoMark size={size} />
      {showWordmark && (
        <span className="min-w-0">
          <span className={`block font-extrabold tracking-tight leading-none text-white ${size === "sm" ? "text-[14px]" : "text-[16px]"}`}>
            KKG
          </span>
          <span className="mt-1 block font-mono text-[9px] font-semibold uppercase tracking-[0.2em] text-cyan-300/80">
            {subtitle}
          </span>
        </span>
      )}
    </span>
  );
}
