/** Original mark: a gauge arc with a needle on a charcoal tile, rendered as inline SVG. */
export function BrandMark({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="40" height="40" rx="10" fill="#16181a" />
      <rect x="0.5" y="0.5" width="39" height="39" rx="9.5" fill="none" stroke="#e27a4e" strokeOpacity="0.35" />
      <path d="M11.5 27.5a10 10 0 1 1 17 0" fill="none" stroke="#f4f3ef" strokeOpacity="0.28" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M11.5 27.5a10 10 0 0 1 9.2-15.48" fill="none" stroke="#e27a4e" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M20 21.5 26 15" stroke="#f4f3ef" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="21.5" r="2.4" fill="#e27a4e" />
    </svg>
  );
}

/** Mark plus wordmark. `tone="light"` is for dark backgrounds such as the login brand panel. */
export function BrandLockup({ tone = "auto", subtitle = "Management System" }: { tone?: "auto" | "light"; subtitle?: string }) {
  const title = tone === "light" ? "text-[#f4f3ef]" : "text-slate-900";
  const sub = tone === "light" ? "text-[#a5a9ac]" : "text-slate-500";
  return (
    <span className="flex items-center gap-3">
      <BrandMark />
      <span className="leading-tight">
        <span className={`block font-[family-name:var(--font-display)] text-[15px] font-bold tracking-tight ${title}`}>Car Workshop</span>
        <span className={`block text-[11px] ${sub}`}>{subtitle}</span>
      </span>
    </span>
  );
}
