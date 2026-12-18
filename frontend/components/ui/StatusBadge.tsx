import { CheckCircle2, Clock3, Globe2, Lock, XCircle } from "lucide-react";

export function VerificationBadge({ status, long = false }: { status?: string | null; long?: boolean }) {
  switch (status) {
    case "approved":
      return (
        <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <CheckCircle2 className="h-3.5 w-3.5" /> {long ? "Disetujui BAAK" : "Disetujui"}
        </span>
      );
    case "pending":
      return (
        <span className="badge bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <Clock3 className="h-3.5 w-3.5" /> {long ? "Menunggu Verifikasi BAAK" : "Menunggu"}
        </span>
      );
    case "rejected":
      return (
        <span className="badge bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20">
          <XCircle className="h-3.5 w-3.5" /> {long ? "Ditolak BAAK" : "Ditolak"}
        </span>
      );
    default:
      return null;
  }
}

export function VisibilityBadge({ visibility }: { visibility: string }) {
  return visibility === "public" ? (
    <span className="badge bg-accent-50 text-accent-700">
      <Globe2 className="h-3.5 w-3.5" /> Publik
    </span>
  ) : (
    <span className="badge bg-slate-100 text-slate-600">
      <Lock className="h-3.5 w-3.5" /> Privat
    </span>
  );
}
