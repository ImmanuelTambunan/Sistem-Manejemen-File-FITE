"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  CheckCircle2,
  Clock,
  XCircle,
  Globe,
  Lock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/* Utilitas                                                            */
/* ------------------------------------------------------------------ */

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Menunda perubahan nilai (dipakai untuk kolom pencarian agar API tidak dipanggil tiap ketikan). */
export function useDebounce<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function formatSizeKB(kb?: number | null): string {
  if (!kb) return "0 KB";
  if (kb < 1024) return `${kb} KB`;
  return `${(kb / 1024).toFixed(kb < 10240 ? 2 : 1)} MB`;
}

export function formatDate(iso?: string | null, withTime = false): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "baru saja";
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} hari lalu`;
  return formatDate(iso);
}

/* ------------------------------------------------------------------ */
/* Tombol                                                              */
/* ------------------------------------------------------------------ */

type ButtonVariant = "primary" | "secondary" | "danger" | "success" | "ghost" | "warning";
type ButtonSize = "sm" | "md" | "lg" | "icon";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-primary-600 text-white shadow-sm hover:bg-primary-700 disabled:bg-primary-300",
  secondary: "border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900",
  danger: "bg-red-600 text-white shadow-sm hover:bg-red-700 disabled:bg-red-300",
  success: "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700 disabled:bg-emerald-300",
  warning: "bg-amber-500 text-white shadow-sm hover:bg-amber-600 disabled:bg-amber-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 rounded-lg px-3 text-xs",
  md: "h-10 gap-2 rounded-xl px-4 text-sm",
  lg: "h-11 gap-2 rounded-xl px-5 text-sm",
  icon: "h-9 w-9 rounded-lg",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }: ButtonProps) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={disabled || loading} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Tata letak                                                          */
/* ------------------------------------------------------------------ */

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-2xl border border-slate-200/80 bg-white shadow-card", className)} {...rest}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6", className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 sm:text-base">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Statistik                                                           */
/* ------------------------------------------------------------------ */

type Tone = "primary" | "amber" | "emerald" | "red" | "slate" | "sky";

const TONE_ICON: Record<Tone, string> = {
  primary: "bg-primary-50 text-primary-600 ring-primary-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  red: "bg-red-50 text-red-600 ring-red-100",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  sky: "bg-sky-50 text-sky-600 ring-sky-100",
};

const TONE_VALUE: Record<Tone, string> = {
  primary: "text-slate-900",
  amber: "text-amber-600",
  emerald: "text-emerald-600",
  red: "text-red-600",
  slate: "text-slate-900",
  sky: "text-slate-900",
};

export function StatCard({
  label,
  value,
  unit,
  hint,
  icon,
  tone = "primary",
  highlight,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: string;
  icon: React.ReactNode;
  tone?: Tone;
  highlight?: boolean;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col gap-3 p-4 sm:p-5",
        highlight && "border-amber-200 bg-gradient-to-br from-amber-50/80 to-white"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset", TONE_ICON[tone])}>
          {icon}
        </span>
      </div>
      <div>
        <p className={cn("text-2xl font-bold tracking-tight tabular-nums sm:text-[28px]", TONE_VALUE[tone])}>
          {value}
          {unit && <span className="ml-1 text-sm font-medium text-slate-400">{unit}</span>}
        </p>
        {hint && <p className="mt-0.5 truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

const BADGE_TONES: Record<Tone, string> = {
  primary: "bg-primary-50 text-primary-700 ring-primary-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/15",
  slate: "bg-slate-100 text-slate-600 ring-slate-500/15",
  sky: "bg-sky-50 text-sky-700 ring-sky-600/15",
};

export function Badge({
  tone = "slate",
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
        BADGE_TONES[tone],
        className
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status?: string | null }) {
  switch (status) {
    case "approved":
      return (
        <Badge tone="emerald" icon={<CheckCircle2 className="h-3 w-3" />}>
          Disetujui
        </Badge>
      );
    case "pending":
      return (
        <Badge tone="amber" icon={<Clock className="h-3 w-3" />}>
          Menunggu
        </Badge>
      );
    case "rejected":
      return (
        <Badge tone="red" icon={<XCircle className="h-3 w-3" />}>
          Ditolak
        </Badge>
      );
    default:
      return null;
  }
}

export function VisibilityBadge({ visibility }: { visibility?: string }) {
  return visibility === "public" ? (
    <Badge tone="sky" icon={<Globe className="h-3 w-3" />}>
      Publik
    </Badge>
  ) : (
    <Badge tone="slate" icon={<Lock className="h-3 w-3" />}>
      Privat
    </Badge>
  );
}

/** Gabungan visibilitas + status verifikasi dalam satu tempat. */
export function DocumentStateBadges({ visibility, status }: { visibility?: string; status?: string | null }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <VisibilityBadge visibility={visibility} />
      <StatusBadge status={status} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ikon tipe berkas                                                    */
/* ------------------------------------------------------------------ */

const EXT_COLORS: Record<string, string> = {
  pdf: "bg-red-50 text-red-600 ring-red-100",
  doc: "bg-blue-50 text-blue-600 ring-blue-100",
  docx: "bg-blue-50 text-blue-600 ring-blue-100",
  xls: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  xlsx: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  ppt: "bg-orange-50 text-orange-600 ring-orange-100",
  pptx: "bg-orange-50 text-orange-600 ring-orange-100",
  zip: "bg-violet-50 text-violet-600 ring-violet-100",
  png: "bg-teal-50 text-teal-600 ring-teal-100",
  jpg: "bg-teal-50 text-teal-600 ring-teal-100",
  jpeg: "bg-teal-50 text-teal-600 ring-teal-100",
};

export function FileTypeIcon({ ext, size = "md" }: { ext?: string; size?: "sm" | "md" | "lg" }) {
  const e = (ext || "").toLowerCase().replace(".", "");
  const sizes = { sm: "h-8 w-8 text-[9px]", md: "h-10 w-10 text-[10px]", lg: "h-14 w-14 text-xs" };
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl font-bold uppercase tracking-wide ring-1 ring-inset",
        sizes[size],
        EXT_COLORS[e] || "bg-slate-100 text-slate-500 ring-slate-200"
      )}
    >
      {e.slice(0, 4) || "?"}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Keadaan kosong & memuat                                             */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">{icon}</span>
      <h4 className="text-sm font-semibold text-slate-800">{title}</h4>
      {description && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-primary-600" />
      <p className="text-xs font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <div className="h-10 w-10 animate-pulse rounded-xl bg-slate-100" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-2/5 animate-pulse rounded bg-slate-100" />
            <div className="h-2.5 w-1/4 animate-pulse rounded bg-slate-100" />
          </div>
          <div className="hidden h-5 w-16 animate-pulse rounded-full bg-slate-100 sm:block" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Paginasi                                                            */
/* ------------------------------------------------------------------ */

export function Pagination({
  page,
  totalPages,
  total,
  shown,
  unit = "data",
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  shown: number;
  unit?: string;
  onPage: (p: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-3.5 text-xs sm:flex-row sm:px-6">
      <span className="text-slate-500">
        Menampilkan <strong className="font-semibold text-slate-700">{shown}</strong> dari{" "}
        <strong className="font-semibold text-slate-700">{total}</strong> {unit}
      </span>
      <div className="flex items-center gap-1">
        <button
          disabled={page <= 1}
          onClick={() => onPage(Math.max(page - 1, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Halaman sebelumnya"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((p, idx) => (
          <React.Fragment key={p}>
            {idx > 0 && pages[idx - 1] !== p - 1 && <span className="px-1 text-slate-400">…</span>}
            <button
              onClick={() => onPage(p)}
              className={cn(
                "h-8 min-w-8 rounded-lg px-2 font-semibold transition-colors",
                p === page ? "bg-primary-600 text-white" : "text-slate-600 hover:bg-slate-100"
              )}
            >
              {p}
            </button>
          </React.Fragment>
        ))}
        <button
          disabled={page >= totalPages}
          onClick={() => onPage(Math.min(page + 1, totalPages))}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Halaman berikutnya"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  description,
  icon,
  children,
  footer,
  size = "md",
  dismissable = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  dismissable?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && dismissable) onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose, dismissable]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!open || !mounted) return null;
  const widths = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl" };

  // Dirender lewat portal ke <body> agar tidak terpengaruh margin/stacking dari parent (mis. space-y-*)
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] animate-in fade-in duration-150"
        onClick={() => dismissable && onClose()}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-200 sm:rounded-2xl sm:zoom-in-95 sm:slide-in-from-bottom-0",
          widths[size]
        )}
      >
        {(title || icon) && (
          <div className="flex items-start gap-3 px-6 pb-2 pt-6">
            {icon}
            <div className="min-w-0 flex-1">
              {title && <h3 className="text-base font-bold text-slate-900">{title}</h3>}
              {description && <p className="mt-1 text-sm leading-relaxed text-slate-500">{description}</p>}
            </div>
            {dismissable && (
              <button
                onClick={onClose}
                className="-mr-2 -mt-1 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {children && <div className="overflow-y-auto px-6 py-4">{children}</div>}
        {footer && (
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function ModalIcon({ tone = "primary", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset", TONE_ICON[tone])}>
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Tab / segmen                                                        */
/* ------------------------------------------------------------------ */

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode; count?: number }[];
}) {
  return (
    <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all",
            value === o.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
          )}
        >
          {o.icon}
          {o.label}
          {typeof o.count === "number" && (
            <span
              className={cn(
                "rounded-full px-1.5 py-px text-[10px]",
                value === o.value ? "bg-primary-100 text-primary-700" : "bg-slate-200 text-slate-600"
              )}
            >
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
