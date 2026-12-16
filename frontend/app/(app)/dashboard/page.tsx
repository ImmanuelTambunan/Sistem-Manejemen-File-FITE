"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Clock,
  CheckCircle2,
  XCircle,
  HardDrive,
  Users,
  TrendingUp,
  Upload,
  ArrowRight,
  BarChart3,
  FolderOpen,
  ShieldCheck,
  GraduationCap,
  Award,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import UploadModal from "@/components/UploadModal";
import {
  Button,
  Card,
  CardHeader,
  DocumentStateBadges,
  EmptyState,
  FileTypeIcon,
  SkeletonRows,
  StatCard,
  buttonClass,
  formatDate,
  formatSizeKB,
} from "@/components/ui";

interface SummaryData {
  role: string;
  cards: Record<string, number>;
  documents_by_prodi?: { prodi: string; total: number }[];
}

interface RecentDocument {
  id: number;
  title: string;
  file_name?: string;
  original_name?: string;
  extension?: string;
  file_size_bytes?: number;
  size_kb?: number;
  mime_type: string;
  visibility: string;
  verification_status: string;
  created_at: string;
  category?: { name: string; code: string };
  prodi?: { name: string; code: string };
}

type CardDef = React.ComponentProps<typeof StatCard>;

function getRoleCards(role: string | undefined, c: Record<string, number>, prodiName?: string): CardDef[] {
  const n = (k: string) => (c[k] ?? 0).toLocaleString("id-ID");
  switch (role) {
    case "super_admin":
      return [
        { label: "Total Berkas", value: n("total_documents"), hint: "Seluruh berkas terdaftar", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Antrean Verifikasi", value: n("pending_verifications"), hint: "Perlu ditinjau BAAK", icon: <Clock className="h-[18px] w-[18px]" />, tone: "amber" },
        { label: "Pengguna Aktif", value: n("total_users"), hint: "Akun dosen & mahasiswa", icon: <Users className="h-[18px] w-[18px]" />, tone: "emerald" },
        { label: "Penyimpanan Terpakai", value: (c.storage_used_mb ?? 0).toLocaleString("id-ID"), unit: "MB", hint: "Google Cloud Storage", icon: <HardDrive className="h-[18px] w-[18px]" />, tone: "sky" },
      ];
    case "baak":
      return [
        { label: "Perlu Verifikasi", value: n("pending_verifications"), hint: "Menunggu persetujuan", icon: <Clock className="h-[18px] w-[18px]" />, tone: "amber", highlight: (c.pending_verifications ?? 0) > 0 },
        { label: "Total Berkas Fakultas", value: n("total_documents"), hint: "Semua berkas operasional", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Unggahan Hari Ini", value: n("uploads_today"), hint: "Aktivitas 24 jam terakhir", icon: <TrendingUp className="h-[18px] w-[18px]" />, tone: "sky" },
        { label: "Unggahan Saya", value: n("my_documents"), hint: "Berkas terunggah via BAAK", icon: <CheckCircle2 className="h-[18px] w-[18px]" />, tone: "emerald" },
      ];
    case "dekan":
      return [
        { label: "Total Berkas Fakultas", value: n("total_faculty_documents"), hint: "Semua prodi FITE", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Dokumen Akreditasi", value: n("accreditation_documents"), hint: "Kategori akreditasi FITE", icon: <Award className="h-[18px] w-[18px]" />, tone: "emerald" },
        { label: "Dokumen Saya", value: n("my_documents"), hint: "SK / arsip dekanat", icon: <FolderOpen className="h-[18px] w-[18px]" />, tone: "sky" },
      ];
    case "kaprodi":
      return [
        { label: "Berkas Prodi", value: n("prodi_documents"), hint: prodiName || "Program Studi", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Berkas Mahasiswa", value: n("prodi_student_documents"), hint: "Skripsi, KP, KRS prodi", icon: <GraduationCap className="h-[18px] w-[18px]" />, tone: "sky" },
        { label: "Berkas Dosen FITE", value: n("faculty_lecturer_documents"), hint: "RPS, silabus, penelitian", icon: <Users className="h-[18px] w-[18px]" />, tone: "emerald" },
        { label: "Berkas Saya", value: n("my_documents"), hint: "Dokumen pribadi kaprodi", icon: <FolderOpen className="h-[18px] w-[18px]" />, tone: "slate" },
      ];
    case "dosen":
      return [
        { label: "Berkas Saya", value: n("my_documents"), hint: "RPS, modul, berkas dosen", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Berkas Mahasiswa Prodi", value: n("student_documents"), hint: prodiName || "Program Studi", icon: <GraduationCap className="h-[18px] w-[18px]" />, tone: "sky" },
        { label: "Menunggu / Ditolak", value: n("pending_or_rejected_documents"), hint: "Perlu tindak lanjut", icon: <Clock className="h-[18px] w-[18px]" />, tone: "amber" },
      ];
    default:
      return [
        { label: "Total Berkas Saya", value: n("my_documents"), hint: "Dokumen tersimpan", icon: <FileText className="h-[18px] w-[18px]" />, tone: "primary" },
        { label: "Menunggu Verifikasi", value: n("pending_documents"), hint: "Sedang ditinjau BAAK", icon: <Clock className="h-[18px] w-[18px]" />, tone: "amber" },
        { label: "Disetujui", value: n("approved_documents"), hint: "Terverifikasi resmi", icon: <CheckCircle2 className="h-[18px] w-[18px]" />, tone: "emerald" },
        { label: "Ditolak", value: n("rejected_documents"), hint: "Lihat alasan penolakan", icon: <XCircle className="h-[18px] w-[18px]" />, tone: "red" },
      ];
  }
}

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 19) return "Selamat sore";
  return "Selamat malam";
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, docsRes] = await Promise.all([
        api.get<SummaryData>("/api/v1/dashboard/summary"),
        api.get<RecentDocument[]>("/api/v1/documents?per_page=6&page=1"),
      ]);

      setSummary(sumRes.data);
      setRecentDocs(docsRes.data || []);
    } catch (err) {
      console.error("Gagal memuat data dasbor:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const cards = summary?.cards ? getRoleCards(user?.role, summary.cards, user?.prodi?.name) : [];
  const isVerifier = user?.role === "baak" || user?.role === "super_admin";
  const prodiTotal = summary?.documents_by_prodi?.reduce((s, p) => s + p.total, 0) || 0;
  const firstName = user?.name?.split(" ")[0] || "Pengguna";

  return (
    <div className="space-y-6">
      {/* Sambutan */}
      <section className="relative overflow-hidden rounded-2xl bg-primary-950 px-6 py-7 text-white sm:px-8 sm:py-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary-500/30 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary-200">
              {greeting()}, {firstName}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-[28px]">Arsip Digital FITE</h1>
            <p className="mt-2 text-sm leading-relaxed text-primary-100/80">
              Masuk sebagai <span className="font-semibold text-white">{user?.role_label || user?.role}</span>
              {user?.prodi ? ` · Prodi ${user.prodi.name}` : " · Fakultas Informatika & Teknik Elektro"}. Berkas
              disimpan aman dengan siklus retensi 8 tahun.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              onClick={() => setUploadOpen(true)}
              className={buttonClass("secondary", "md", "border-transparent bg-white text-primary-900 hover:bg-primary-50")}
            >
              <Upload className="h-4 w-4" />
              Unggah Berkas
            </button>
            {isVerifier ? (
              <Link
                href="/verifikasi"
                className={buttonClass("ghost", "md", "bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/15 hover:text-white")}
              >
                <ShieldCheck className="h-4 w-4" />
                Panel Verifikasi
                {(summary?.cards?.pending_verifications ?? 0) > 0 && (
                  <span className="rounded-full bg-amber-400 px-1.5 py-px text-[10px] font-bold text-amber-950">
                    {summary?.cards?.pending_verifications}
                  </span>
                )}
              </Link>
            ) : (
              <Link
                href="/berkas"
                className={buttonClass("ghost", "md", "bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/15 hover:text-white")}
              >
                Jelajahi Berkas
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* KPI */}
      {loading && !summary ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-[118px] animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        </div>
      ) : (
        cards.length > 0 && (
          <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${cards.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
            {cards.map((c, i) => (
              <div key={c.label} className={cards.length === 3 && i === 2 ? "col-span-2 lg:col-span-1" : ""}>
                <StatCard {...c} />
              </div>
            ))}
          </div>
        )
      )}

      <div className={`grid gap-6 ${summary?.documents_by_prodi?.length ? "xl:grid-cols-3" : ""}`}>
        {/* Unggahan terakhir */}
        <Card className={`overflow-hidden ${summary?.documents_by_prodi?.length ? "xl:col-span-2" : ""}`}>
          <CardHeader
            title="Unggahan Terakhir"
            description="Berkas terbaru yang dapat Anda akses"
            action={
              <Link href="/berkas" className="inline-flex items-center gap-1 text-xs font-semibold text-primary-700 hover:text-primary-800">
                Semua berkas
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          {loading && recentDocs.length === 0 ? (
            <SkeletonRows rows={4} />
          ) : recentDocs.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="Belum ada berkas"
              description="Unggah dokumen pertama Anda untuk mulai mengarsipkan."
              action={
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Unggah Berkas
                </Button>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentDocs.map((doc) => {
                const name = doc.file_name || doc.original_name || "";
                const ext = doc.extension || name.split(".").pop();
                const sizeKb = doc.size_kb || (doc.file_size_bytes ? Math.round(doc.file_size_bytes / 1024) : 0);
                return (
                  <li key={doc.id}>
                    <Link
                      href={`/berkas/${doc.id}`}
                      className="group flex items-center gap-3.5 px-5 py-3.5 transition-colors hover:bg-slate-50/80 sm:px-6"
                    >
                      <FileTypeIcon ext={ext} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-primary-700">
                          {doc.title}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {doc.category?.name || "Umum"}
                          <span className="mx-1.5 text-slate-300">•</span>
                          {formatSizeKB(sizeKb)}
                          <span className="mx-1.5 text-slate-300">•</span>
                          {formatDate(doc.created_at)}
                        </p>
                      </div>
                      <div className="hidden shrink-0 sm:block">
                        <DocumentStateBadges visibility={doc.visibility} status={doc.verification_status} />
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary-500" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Distribusi per prodi */}
        {summary?.documents_by_prodi && summary.documents_by_prodi.length > 0 && (
          <Card className="h-fit">
            <CardHeader
              title="Sebaran per Prodi"
              description={`${prodiTotal.toLocaleString("id-ID")} berkas di ${summary.documents_by_prodi.length} program studi`}
              icon={<BarChart3 className="h-4 w-4" />}
            />
            <div className="space-y-5 px-5 py-5 sm:px-6">
              {summary.documents_by_prodi.map((p) => {
                const pct = prodiTotal ? Math.round((p.total / prodiTotal) * 100) : 0;
                return (
                  <div key={p.prodi}>
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-slate-700">{p.prodi}</span>
                      <span className="shrink-0 text-sm tabular-nums">
                        <strong className="font-bold text-slate-900">{p.total.toLocaleString("id-ID")}</strong>
                        <span className="ml-1.5 text-xs text-slate-400">{pct}%</span>
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* Upload Modal */}
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => {
          fetchDashboardData();
        }}
      />
    </div>
  );
}
