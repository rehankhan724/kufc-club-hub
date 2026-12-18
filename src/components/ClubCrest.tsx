import React from "react";

export function KufcCrest({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <img
      src="/logos/kufc-logo.png"
      alt="Khajrana United FC Crest"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-full object-contain shadow-md ${className}`}
    />
  );
}

export function KufcBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border border-[#F2B705]/35 bg-[#161D2B] px-2 py-0.5 text-[11px] font-bold tracking-wider text-[#F2B705] ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#F2B705]" />
      KUFC
    </span>
  );
}
