import React from "react";

type Variant = "folder" | "search" | "inbox" | "bell" | "users";

/** Ilustrasi garis sederhana, satu warna navy + aksen, tanpa gradien. */
function Illustration({ variant }: { variant: Variant }) {
  const stroke = "#1E3A8A";
  const accent = "#0284C7";
  const common = { fill: "none", stroke, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 96" className="h-24 w-28" aria-hidden>
      <ellipse cx="60" cy="86" rx="38" ry="4" fill="#E2E8F0" />
      {variant === "folder" && (
        <>
          <path {...common} d="M22 30h26l6 7h44v40a4 4 0 0 1-4 4H26a4 4 0 0 1-4-4z" fill="#F1F5F9" />
          <path d="M22 44h76" {...common} />
          <path d="M50 60h20" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {variant === "search" && (
        <>
          <rect {...common} x="24" y="18" width="50" height="60" rx="4" fill="#F1F5F9" />
          <path d="M33 32h30M33 42h22M33 52h26" {...common} />
          <circle {...common} cx="78" cy="58" r="13" fill="#fff" />
          <path d="M87.5 67.5 97 77" stroke={accent} strokeWidth="2.6" strokeLinecap="round" />
        </>
      )}
      {variant === "inbox" && (
        <>
          <path {...common} d="M20 52 30 26h60l10 26v22a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z" fill="#F1F5F9" />
          <path d="M20 52h22l5 8h26l5-8h22" {...common} />
          <path d="m52 38 6 6 12-12" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {variant === "bell" && (
        <>
          <path {...common} d="M42 66V46a18 18 0 0 1 36 0v20l6 6H36z" fill="#F1F5F9" />
          <path d="M54 78a6 6 0 0 0 12 0" {...common} />
          <circle cx="80" cy="30" r="5" fill={accent} />
        </>
      )}
      {variant === "users" && (
        <>
          <circle {...common} cx="50" cy="38" r="11" fill="#F1F5F9" />
          <path {...common} d="M30 76c0-12 9-20 20-20s20 8 20 20" fill="#F1F5F9" />
          <circle cx="78" cy="42" r="8" {...common} />
          <path d="M72 58c11 0 18 7 18 18" {...common} />
          <path d="M86 26v10M81 31h10" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export default function EmptyState({
  variant = "folder",
  title,
  description,
  action,
  className = "",
}: {
  variant?: Variant;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center px-6 py-14 text-center ${className}`}>
      <Illustration variant={variant} />
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
