"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, Globe2, Info, Upload } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { errMessage, formatSize, timeAgo } from "@/lib/format";
import UploadModal from "@/components/UploadModal";
import EmptyState from "@/components/ui/EmptyState";
import FileIcon from "@/components/ui/FileIcon";
import { ListSkeleton, Skeleton, StatSkeleton } from "@/components/ui/Skeleton";
import { VerificationBadge, VisibilityBadge } from "@/components/ui/StatusBadge";

interface SummaryData {
  role: string;
  cards: Record<string, number>;
  documents_by_prodi?: { prodi: string; total: number }[];
}

interface RecentDocument {
  id: number;
  title: string;
  extension: string;
  size_kb: number;
  visibility: string;
  verification_status?: string | null;
  created_at: string;
  category?: { name: string };
  category_label?: string;
  prodi?: { code: string } | null;
}

interface TrendItem {
  month: string;
  total: number;
}

type Stat = { key: string; label: string; hint: string; unit?: string; href?: string; emphasis?: boolean };

const STATS: Record<string, Stat[]> = {
  super_admin: [
    { key: "total_documents", label: "Total berkas", hint: "Seluruh arsip fakultas", href: "/berkas" },
    { key: "pending_verifications", label: "Antrean verifikasi", hint: "Menunggu ditinjau", href: "/verifikasi", emphasis: true },
    { key: "total_users", label: "Pengguna aktif", hint: "Akun yang dapat masuk", href: "/admin/pengguna" },
    { key: "storage_used_mb", label: "Penyimpanan", hint: "Total ukuran berkas", unit: "MB", href: "/admin/log" },
  ],
  baak: [
    { key: "pending_verifications", label: "Perlu verifikasi", hint: "Pengajuan publik", href: "/verifikasi", emphasis: true },
    { key: "total_documents", label: "Berkas fakultas", hint: "Seluruh arsip", href: "/berkas" },
    { key: "uploads_today", label: "Unggahan hari ini", hint: "Sejak 00.00 UTC" },
    { key: "my_documents", label: "Unggahan saya", hint: "Diarsipkan oleh BAAK", href: "/berkas" },
  ],
  dekan: [
    { key: "total_faculty_documents", label: "Berkas fakultas", hint: "Seluruh arsip", href: "/berkas" },
    { key: "accreditation_documents", label: "Dokumen akreditasi", hint: "Kategori akreditasi" },
    { key: "my_documents", label: "Berkas saya", hint: "Milik Anda", href: "/berkas" },
  ],
  kaprodi: [
    { key: "prodi_documents", label: "Berkas prodi", hint: "Program studi Anda", href: "/berkas" },
    { key: "prodi_student_documents", label: "Berkas mahasiswa", hint: "Mahasiswa prodi Anda" },
    { key: "faculty_lecturer_documents", label: "Berkas dosen", hint: "Dosen se-fakultas" },
    { key: "my_documents", label: "Berkas saya", hint: "Milik Anda", href: "/berkas" },
  ],
  dosen: [
    { key: "my_documents", label: "Berkas saya", hint: "Milik Anda", href: "/berkas" },
    { key: "student_documents", label: "Berkas mahasiswa", hint: "Prodi Anda, sudah diverifikasi" },
    { key: "pending_or_rejected_documents", label: "Menunggu / ditolak", hint: "Pengajuan publik Anda", emphasis: true },
  ],
  mahasiswa: [
    { key: "my_documents", label: "Berkas saya", hint: "Total diunggah", href: "/berkas" },
    { key: "pending_documents", label: "Menunggu verifikasi", hint: "Ditinjau BAAK", emphasis: true },
    { key: "approved_documents", label: "Disetujui", hint: "Tampil di Explorer Publik", href: "/publik" },
    { key: "rejected_documents", label: "Ditolak", hint: "Perlu diperbaiki", href: "/notifikasi" },
  ],
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 19) return "Selamat sore";
  return "Selamat malam";
}

/** Grafik batang satu seri: unggahan per bulan (12 bulan terakhir). */
function TrendChart({ data }: { data: TrendItem[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.total));
  const total = data.reduce((a, b) => a + b.total, 0);
  const peak = data.reduce((best, d, i) => (d.total > (data[best]?.total ?? -1) ? i : best), 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h2 className="text-base font-semibold">Unggahan per bulan</h2>
        <span className="text-sm text-slate-500">
          <span className="font-mono text-navy">{total}</span> berkas · 12 bulan
        </span>
      </div>
      <div className="relative mt-10 flex h-40 items-end gap-[2px] border-b border-slate-200" role="img" aria-label="Grafik unggahan per bulan">
        {/* garis bantu tengah */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" aria-hidden />
        {data.map((d, i) => {
          const h = d.total === 0 ? 0 : Math.max(4, (d.total / max) * 100);
          const [y, m] = d.month.split("-");
          return (
            <div
              key={d.month}
              className="group relative flex h-full flex-1 items-end justify-center"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div
                className={`w-full max-w-[28px] rounded-t-[4px] transition-colors ${hover === i ? "bg-accent-700" : "bg-accent-600"}`}
                style={{ height: `${h}%` }}
              />
              {(hover === i || (hover === null && i === peak && d.total > 0)) && (
                <div className="pointer-events-none absolute bottom-full mb-1.5 whitespace-nowrap rounded-md bg-navy px-2 py-1 text-xs text-white shadow">
                  <span className="font-mono">{d.total}</span> · {MONTHS[Number(m) - 1]} {y}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[2px]">
        {data.map((d, i) => (
          <span key={d.month} className="flex-1 text-center font-mono text-[11.5px] text-slate-400">
            {i % 2 === 0 ? MONTHS[Number(d.month.split("-")[1]) - 1] : ""}
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Unggahan per bulan</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <th>{d.month}</th>
              <td>{d.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);
  const [trend, setTrend] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadOpen, setUploadOpen] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [sumRes, docsRes, trendRes] = await Promise.all([
        api.get<SummaryData>("/api/v1/dashboard/summary"),
        api.get<RecentDocument[]>("/api/v1/documents?per_page=6&page=1"),
        api.get<TrendItem[]>("/api/v1/dashboard/uploads-trend").catch(() => ({ data: [] as TrendItem[] })),
      ]);
      setSummary(sumRes.data);
      setRecentDocs(docsRes.data || []);
      setTrend(trendRes.data || []);
    } catch (err) {
      toast.error("Gagal memuat dashboard", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const stats = STATS[user?.role || ""] || [];
  const prodiMax = useMemo(
    () => Math.max(1, ...(summary?.documents_by_prodi || []).map((p) => p.total)),
    [summary],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">{greeting()},</p>
          <h1 className="text-2xl font-bold sm:text-[26px]">{user?.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.role_label}
            {user?.prodi && ` · ${user.prodi.name}`}
            {(user?.nim || user?.nip) && <span className="ml-2 font-mono text-xs">{user?.nim || user?.nip}</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/publik" className="btn-secondary">
            <Globe2 className="h-4 w-4" /> Explorer Publik
          </Link>
          <button onClick={() => setUploadOpen(true)} className="btn-primary">
            <Upload className="h-4 w-4" /> Unggah berkas
          </button>
        </div>
      </div>

      {user?.role === "mahasiswa" && (
        <div className="flex items-start gap-3 rounded-lg border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-accent-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-700" />
          <p>
            Berkas yang Anda unggah otomatis diajukan sebagai <strong>arsip publik</strong> dan ditinjau BAAK. Repositori
            fakultas bukan penyimpanan pribadi, jadi pastikan berkas layak dibagikan.
          </p>
        </div>
      )}

      {/* Statistik */}
      {loading ? (
        <StatSkeleton count={stats.length || 4} />
      ) : (
        <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 ${stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {stats.map((s) => {
            const value = summary?.cards?.[s.key] ?? 0;
            const body = (
              <>
                <p className="text-sm text-slate-500">{s.label}</p>
                <p className={`mt-2 font-heading text-3xl font-bold tabular-nums ${s.emphasis && value > 0 ? "text-accent-700" : "text-navy"}`}>
                  {value.toLocaleString("id-ID")}
                  {s.unit && <span className="ml-1 text-base font-medium text-slate-400">{s.unit}</span>}
                </p>
                <p className="mt-1 text-xs text-slate-400">{s.hint}</p>
              </>
            );
            return s.href ? (
              <Link key={s.key} href={s.href} className="group bg-white p-5 transition-colors hover:bg-slate-50">
                {body}
              </Link>
            ) : (
              <div key={s.key} className="bg-white p-5">
                {body}
              </div>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Berkas terbaru */}
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">Berkas terbaru</h2>
            <Link href="/berkas" className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:underline">
              Lihat semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="surface overflow-hidden">
            {loading ? (
              <ListSkeleton rows={5} />
            ) : recentDocs.length === 0 ? (
              <EmptyState
                variant="folder"
                title="Belum ada berkas"
                description="Mulai arsipkan dokumen akademik Anda."
                action={
                  <button className="btn-primary" onClick={() => setUploadOpen(true)}>
                    <Upload className="h-4 w-4" /> Unggah berkas
                  </button>
                }
              />
            ) : (
              <ul className="divide-y divide-slate-200">
                {recentDocs.map((d) => (
                  <li key={d.id}>
                    <Link href={`/berkas/${d.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50">
                      <FileIcon ext={d.extension} />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium text-slate-900 sm:truncate">{d.title}</p>
                        <p className="text-xs text-slate-500">
                          {d.category_label || d.category?.name}
                          <span className="mx-1.5" aria-hidden>·</span>
                          <span className="font-mono">{formatSize(d.size_kb)}</span>
                          <span className="mx-1.5" aria-hidden>·</span>
                          <span className="font-mono">{timeAgo(d.created_at)}</span>
                        </p>
                      </div>
                      {d.verification_status ? (
                        <VerificationBadge status={d.verification_status} />
                      ) : (
                        <VisibilityBadge visibility={d.visibility} />
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Kolom kanan: tren + per prodi */}
        <aside className="space-y-8">
          <div className="surface p-5">
            {loading ? (
              <div className="space-y-4">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-40 w-full" />
              </div>
            ) : trend.length > 0 ? (
              <TrendChart data={trend} />
            ) : (
              <p className="text-sm text-slate-500">Data tren belum tersedia.</p>
            )}
          </div>

          {!loading && summary?.documents_by_prodi && summary.documents_by_prodi.length > 0 && (
            <div className="surface p-5">
              <h2 className="text-base font-semibold">Berkas per program studi</h2>
              <ul className="mt-4 space-y-3">
                {summary.documents_by_prodi.map((p) => (
                  <li key={p.prodi} className="grid grid-cols-[36px_1fr_auto] items-center gap-3 text-sm" title={`${p.prodi}: ${p.total} berkas`}>
                    <span className="font-mono text-xs text-slate-500">{p.prodi}</span>
                    <span className="h-2 rounded-r bg-slate-100">
                      <span className="block h-2 rounded-r bg-navy-600" style={{ width: `${(p.total / prodiMax) * 100}%` }} />
                    </span>
                    <span className="font-mono text-xs text-slate-700">{p.total}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <UploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} onSuccess={() => fetchDashboardData()} />
    </div>
  );
}
