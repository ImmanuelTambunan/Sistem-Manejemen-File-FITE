"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  HardDrive,
  Clock,
  Database,
  Trash2,
  UploadCloud,
  AlertTriangle,
  Pencil,
  Eye,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Bot,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  PageHeader,
  Pagination,
  SkeletonRows,
  StatCard,
  cn,
  formatDate,
  formatSizeKB,
} from "@/components/ui";
import { api } from "@/lib/api";

interface StorageMetrics {
  total_documents: number;
  total_size_mb: number;
  expiring_within_90_days: number;
  soft_deleted_in_grace_period: number;
}

interface StorageLogItem {
  id: number;
  action: string;
  document_id?: number;
  user?: { id: number; name: string; role: string };
  meta?: Record<string, any>;
  created_at: string;
}

interface Meta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

const ACTIONS: Record<string, { label: string; tone: "primary" | "amber" | "emerald" | "red" | "slate" | "sky"; icon: React.ReactNode }> = {
  upload: { label: "Unggah", tone: "emerald", icon: <UploadCloud className="h-3 w-3" /> },
  update: { label: "Ubah data", tone: "primary", icon: <Pencil className="h-3 w-3" /> },
  visibility_change: { label: "Ubah visibilitas", tone: "sky", icon: <Eye className="h-3 w-3" /> },
  verify_approved: { label: "Disetujui", tone: "emerald", icon: <CheckCircle2 className="h-3 w-3" /> },
  verify_rejected: { label: "Ditolak", tone: "red", icon: <XCircle className="h-3 w-3" /> },
  soft_delete: { label: "Hapus (tenggang)", tone: "amber", icon: <Trash2 className="h-3 w-3" /> },
  hard_delete: { label: "Hapus permanen", tone: "red", icon: <Trash2 className="h-3 w-3" /> },
  deleted_hard_delete: { label: "Dibersihkan", tone: "red", icon: <Trash2 className="h-3 w-3" /> },
  expired_soft_delete: { label: "Retensi habis", tone: "amber", icon: <Clock className="h-3 w-3" /> },
  expired_hard_delete: { label: "Retensi dibersihkan", tone: "red", icon: <Clock className="h-3 w-3" /> },
};

const META_LABEL: Record<string, string> = {
  title: "Judul",
  size_kb: "Ukuran",
  visibility: "Visibilitas",
  to: "Menjadi",
  fields: "Kolom",
  reason: "Alasan",
};

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  dekan: "Dekan",
  baak: "BAAK",
  kaprodi: "Kaprodi",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
};

export default function StorageAuditLogPage() {
  const [metrics, setMetrics] = useState<StorageMetrics | null>(null);
  const [logs, setLogs] = useState<StorageLogItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, per_page: 15, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [action, setAction] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [page, setPage] = useState(1);

  const fetchStorageData = useCallback(async () => {
    setLoading(true);
    try {
      const [storageRes, logsRes] = await Promise.all([
        api.get<StorageMetrics>("/api/v1/dashboard/storage"),
        api.get<StorageLogItem[]>(
          `/api/v1/dashboard/storage-logs?${new URLSearchParams({
            ...(action ? { action } : {}),
            ...(documentId ? { document_id: documentId } : {}),
            page: String(page),
            per_page: "15",
          }).toString()}`
        ),
      ]);

      setMetrics(storageRes.data);
      setLogs(logsRes.data || []);
      if (logsRes.meta) setMeta({
        page: logsRes.meta.page ?? logsRes.meta.current_page ?? 1,
        per_page: logsRes.meta.per_page ?? 15,
        total: logsRes.meta.total ?? 0,
        total_pages: logsRes.meta.total_pages ?? logsRes.meta.last_page ?? 1,
      });
    } catch (err) {
      console.error("Gagal memuat log penyimpanan:", err);
    } finally {
      setLoading(false);
    }
  }, [action, documentId, page]);

  useEffect(() => {
    fetchStorageData();
  }, [fetchStorageData]);

  const getActionBadge = (act: string) => {
    const a = ACTIONS[act.toLowerCase()];
    if (!a) return <Badge tone="slate">{act}</Badge>;
    return (
      <Badge tone={a.tone} icon={a.icon}>
        {a.label}
      </Badge>
    );
  };

  const formatMeta = (m?: Record<string, any>) => {
    if (!m || Object.keys(m).length === 0) return null;
    return Object.entries(m).map(([k, v]) => {
      let val: string;
      if (k === "size_kb" && typeof v === "number") val = formatSizeKB(v);
      else if (k === "to" || k === "visibility") val = v === "public" ? "Publik" : v === "private" ? "Privat" : String(v);
      else if (Array.isArray(v)) val = v.join(", ");
      else val = typeof v === "object" ? JSON.stringify(v) : String(v);
      return { k: META_LABEL[k] || k, val };
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Penyimpanan"
        description="Pantau penggunaan Cloud Storage, siklus retensi 8 tahun, dan jejak aktivitas berkas."
        actions={
          <Button variant="secondary" size="icon" onClick={() => fetchStorageData()} title="Muat ulang" aria-label="Muat ulang">
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
          </Button>
        }
      />

      {metrics ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard label="Dokumen Aktif" value={metrics.total_documents.toLocaleString("id-ID")} hint="Tersimpan di sistem" icon={<Database className="h-[18px] w-[18px]" />} tone="primary" />
          <StatCard label="Kapasitas Terpakai" value={metrics.total_size_mb.toLocaleString("id-ID")} unit="MB" hint="Google Cloud Storage" icon={<HardDrive className="h-[18px] w-[18px]" />} tone="sky" />
          <StatCard label="Masa Tenggang" value={metrics.soft_deleted_in_grace_period.toLocaleString("id-ID")} hint="Menunggu hapus permanen (90 hari)" icon={<Clock className="h-[18px] w-[18px]" />} tone="amber" />
          <StatCard label="Retensi Segera Habis" value={metrics.expiring_within_90_days.toLocaleString("id-ID")} hint="Kedaluwarsa ≤ 90 hari" icon={<AlertTriangle className="h-[18px] w-[18px]" />} tone="red" />
        </div>
      ) : (
        loading && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[118px] animate-pulse rounded-2xl bg-white shadow-card" />
            ))}
          </div>
        )
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="Jejak Aktivitas"
          description="Setiap unggahan, perubahan, verifikasi, dan penghapusan berkas tercatat di sini"
          action={
            <div className="hidden items-center gap-2 sm:flex">
              <select
                value={action}
                onChange={(e) => {
                  setAction(e.target.value);
                  setPage(1);
                }}
                className="form-control w-52 py-2"
                aria-label="Jenis aksi"
              >
                <option value="">Semua aksi</option>
                {Object.entries(ACTIONS).map(([key, a]) => (
                  <option key={key} value={key}>
                    {a.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={documentId}
                onChange={(e) => {
                  setDocumentId(e.target.value);
                  setPage(1);
                }}
                placeholder="ID dokumen"
                className="form-control w-32 py-2"
              />
            </div>
          }
        />
        {/* Filter versi ponsel */}
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 p-4 sm:hidden">
          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="form-control py-2"
            aria-label="Jenis aksi"
          >
            <option value="">Semua aksi</option>
            {Object.entries(ACTIONS).map(([key, a]) => (
              <option key={key} value={key}>
                {a.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={documentId}
            onChange={(e) => {
              setDocumentId(e.target.value);
              setPage(1);
            }}
            placeholder="ID dokumen"
            className="form-control py-2"
          />
        </div>

        {loading && logs.length === 0 ? (
          <SkeletonRows rows={6} />
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<Database className="h-6 w-6" />}
            title="Belum ada catatan log"
            description={action || documentId ? "Tidak ada log yang cocok dengan filter." : undefined}
          />
        ) : (
          <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Waktu</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Dokumen</th>
                  <th className="px-4 py-3">Pelaku</th>
                  <th className="px-4 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {logs.map((log) => {
                  const metaRows = formatMeta(log.meta);
                  return (
                    <tr key={log.id} className="align-top transition-colors hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-6 py-3.5">
                        <p className="text-[13px] text-slate-700">{formatDate(log.created_at)}</p>
                        <p className="text-xs tabular-nums text-slate-400">
                          {new Date(log.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">{getActionBadge(log.action)}</td>
                      <td className="px-4 py-3.5">
                        {log.document_id ? (
                          <Link
                            href={`/berkas/${log.document_id}`}
                            className="font-mono text-xs font-semibold text-primary-700 hover:underline"
                          >
                            #{log.document_id}
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {log.user ? (
                          <div>
                            <p className="text-[13px] font-medium text-slate-800">{log.user.name}</p>
                            <p className="text-xs text-slate-400">{ROLE_LABEL[log.user.role] || log.user.role}</p>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <Bot className="h-3.5 w-3.5" /> Sistem (worker)
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        {metaRows ? (
                          <dl className="space-y-0.5 text-xs">
                            {metaRows.map(({ k, val }) => (
                              <div key={k} className="flex gap-1.5">
                                <dt className="shrink-0 text-slate-400">{k}:</dt>
                                <dd className="truncate text-slate-700" title={val}>
                                  {val}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={meta.page}
          totalPages={meta.total_pages}
          total={meta.total}
          shown={logs.length}
          unit="log"
          onPage={setPage}
        />
      </Card>
    </div>
  );
}
