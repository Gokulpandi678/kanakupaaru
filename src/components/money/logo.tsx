// The "glass stack" mark. The rupee is drawn as paths, so the icon routes need no font.
export function Logo({ size, rounded = true, className }: { size: number; rounded?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6d3bff" />
          <stop offset="1" stopColor="#ff5fa2" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx={rounded ? 23 : 0} fill="url(#logo-bg)" />
      <rect x="31" y="16" width="47" height="56" rx="11" transform="rotate(14 54 44)" fill="#ffffff" fillOpacity="0.28" />
      <rect x="22" y="26" width="50" height="58" rx="12" transform="rotate(-7 47 55)" fill="#ffffff" fillOpacity="0.92" />
      <g transform="rotate(-7 47 55) translate(30.5 38) scale(1.4)" fill="none" stroke="#4b2fd0" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 3h12M6 8h12M6 13h3M9 13c6.667 0 6.667-10 0-10M6 13l8.5 8" />
      </g>
    </svg>
  )
}
