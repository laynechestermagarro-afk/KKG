import Image from "next/image";

type KkgLogoProps = {
  size?: "sm" | "md" | "lg";
  showWordmark?: boolean;
  tone?: "dark" | "light";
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
      className={`relative inline-flex shrink-0 overflow-hidden bg-[#0b1120] ring-1 ring-sky-400/35 shadow-[0_6px_18px_rgba(14,165,233,0.28)] ${frame} ${className}`}
    >
      <Image
        src="/kkg-logo.png"
        alt="KKG Computer Shop logo"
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
  tone = "dark",
  subtitle = "Computer Shop",
}: KkgLogoProps) {
  const titleColor = tone === "dark" ? "text-white" : "text-slate-900";
  const subColor = tone === "dark" ? "text-sky-300/85" : "text-sky-700";

  return (
    <span className="inline-flex items-center gap-3">
      <KkgLogoMark size={size} />
      {showWordmark && (
        <span className="min-w-0">
          <span className={`block font-extrabold tracking-tight leading-none ${size === "sm" ? "text-[14px]" : "text-[16px]"} ${titleColor}`}>
            KKG
          </span>
          <span className={`mt-1 block text-[9px] font-bold uppercase tracking-[0.2em] ${subColor}`}>
            {subtitle}
          </span>
        </span>
      )}
    </span>
  );
}
