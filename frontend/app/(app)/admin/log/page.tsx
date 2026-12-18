"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useDebounce } from "@/lib/hooks";
import { errMessage, formatDate, ROLE_LABEL } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import { StatSkeleton, TableSkeleton } from "@/components/ui/Skeleton";

interface StorageMetrics {
  total_documents: number;
  total_size_mb: number;
  expiring_within_90_days: number;
  soft_deleted_in_grace_period: number;
}

interface StorageLogItem {
  id: number;
  action: string;
  document_id?: number | null;
  user?: { id: number; name: string; role: string } | null;
  meta?: Record<string, any> | null;
  created_at: string;
}

const ACTIONS: Record<string, { label: string; tone: string }> = {
  upload: { label: "Unggah", tone: "bg-emerald-50 text-emerald-700" },
  download: { label: "Unduh", tone: "bg-accent-50 text-accent-700" },
  update: { label: "Ubah data", tone: "bg-slate-100 text-slate-700" },
  visibility_change: { label: "Ubah visibilitas", tone: "bg-navy-50 text-navy-600" },
  verify_approved: { label: "Disetujui", tone: "bg-emerald-50 text-emerald-700" },
  verify_rejected: { label: "Ditolak", tone: "bg-red-50 text-red-700" },
  soft_delete: { label: "Hapus (tenggang)", tone: "bg-amber-50 text-amber-700" },
  hard_delete: { label: "Hapus permanen", tone: "bg-red-50 text-red-700" },
  expired_soft_delete: { label: "Retensi berakhir", tone: "bg-violet-50 text-violet-700" },
  user_import: { label: "Impor pengguna", tone: "bg-navy-50 text-navy-600" },
};

function describeMeta(action: string, meta?: Record<string, any> | null): string {
  if (!meta) return "";
  if (action === "user_import") return `${meta.imported ?? 0} berhasil · ${meta.failed ?? 0} gagal dari ${meta.total_rows ?? 0} baris`;
  if (action === "visibility_change" && meta.to) return `→ ${meta.to === "public" ? "publik" : "privat"}`;
  if (action === "upload" && meta.size_kb) return `${meta.size_kb} KB · ${meta.visibility}`;
  if (action.startsWith("verify_") && meta.reason) return `Alasan: ${meta.reason}`;
  if (action === "update" && Array.isArray(meta.fields)) return `Kolom: ${meta.fields.join(", ")}`;
  if (meta.title) return String(meta.title);
  return "";
}

export default function StorageAuditLogPage() {
  const [metrics, setMetrics] = useState<StorageMetrics | null>(null);
  const [logs, setLogs] = useState<StorageLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [action, setAction] = useState("");
  const [documentId, setDocumentId] = useState("");
  const debouncedDocId = useDebounce(documentId, 300);
  const [page, setPage] = useState(1);

  useEffect(() => setPage(1), [debouncedDocId, action]);

  const fetchStorageData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (action) qs.set("action", action);
      if (debouncedDocId) qs.set("document_id", debouncedDocId);
      const [storageRes, logsRes] = await Promise.all([
        api.get<StorageMetrics>("/api/v1/dashboard/storage"),
        api.get<StorageLogItem[]>(`/api/v1/dashboard/storage-logs?${qs.toString()}`),
      ]);
      setMetrics(storageRes.data);
      setLogs(logsRes.data || []);
      setTotal(logsRes.meta?.total ?? 0);
      setTotalPages(logsRes.meta?.total_pages ?? logsRes.meta?.last_page ?? 1);
    } catch (err) {
      toast.error("Gagal memuat log penyimpanan", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [action, debouncedDocId, page]);

  useEffect(() => {
    fetchStorageData();
  }, [fetchStorageData]);

  const stats = metrics
    ? [
        { label: "Total berkas", value: metrics.total_documents.toLocaleString("id-ID") },
        { label: "Ukuran tersimpan", value: `${metrics.total_size_mb} MB` },
        { label: "Retensi < 90 hari", value: metrics.expiring_within_90_days.toLocaleString("id-ID") },
        { label: "Dalam masa tenggang", value: metrics.soft_deleted_in_grace_period.toLocaleString("id-ID") },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Log penyimpanan"
        description="Konsumsi penyimpanan, siklus retensi 8 tahun, dan jejak audit setiap aktivitas berkas."
      />

      {!metrics && loading ? (
        <StatSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-5">
              <p className="text-sm text-slate-500">{s.label}</p>
              <p className="mt-2 break-words font-mono text-xl text-navy sm:text-2xl">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={action} onChange={(e) => setAction(e.target.value)} className="select sm:w-56" aria-label="Jenis aktivitas">
          <option value="">Semua aktivitas</option>
          {Object.entries(ACTIONS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <input
          inputMode="numeric"
          value={documentId}
          onChange={(e) => setDocumentId(e.target.value.replace(/\D/g, ""))}
          placeholder="ID berkas"
          className="input font-mono sm:w-40"
          aria-label="Filter ID berkas"
        />
      </div>

      <section className="surface overflow-hidden">
        {loading ? (
          <TableSkeleton rows={10} cols={4} />
        ) : logs.length === 0 ? (
          <EmptyState
            variant="search"
            title="Tidak ada catatan"
            description="Belum ada aktivitas yang cocok dengan filter ini."
            action={
              (action || documentId) && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setAction("");
                    setDocumentId("");
                  }}
                >
                  Hapus filter
                </button>
              )
            }
          />
        ) : (
          <>
            <ul className="divide-y divide-slate-200 md:hidden">
              {logs.map((l) => {
                const a = ACTIONS[l.action] || { label: l.action, tone: "bg-slate-100 text-slate-700" };
                const desc = describeMeta(l.action, l.meta);
                return (
                  <li key={l.id} className="px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className={`badge ${a.tone}`}>{a.label}</span>
                      <span className="data-mono">{formatDate(l.created_at, true)}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-900">
                      {l.user ? l.user.name : "Sistem"}
                      {l.user && <span className="text-slate-500"> · {ROLE_LABEL[l.user.role] || l.user.role}</span>}
                      {l.document_id && (
                        <>
                          {" · "}
                          <Link href={`/berkas/${l.document_id}`} className="font-mono text-accent-700 hover:underline">
                            #{l.document_id}
                          </Link>
                        </>
                      )}
                    </p>
                    {desc && <p className="mt-0.5 text-sm text-slate-600">{desc}</p>}
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Waktu</th>
                    <th className="px-4 py-2.5 font-medium">Aktivitas</th>
                    <th className="px-4 py-2.5 font-medium">Pelaku</th>
                    <th className="px-4 py-2.5 font-medium">Berkas</th>
                    <th className="px-4 py-2.5 font-medium">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {logs.map((l) => {
                    const a = ACTIONS[l.action] || { label: l.action, tone: "bg-slate-100 text-slate-700" };
                    return (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-slate-500">{formatDate(l.created_at, true)}</td>
                        <td className="px-4 py-3">
                          <span className={`badge ${a.tone}`}>{a.label}</span>
                        </td>
                        <td className="px-4 py-3">
                          {l.user ? (
                            <>
                              <span className="text-slate-900">{l.user.name}</span>
                              <span className="block text-xs text-slate-500">{ROLE_LABEL[l.user.role] || l.user.role}</span>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">Sistem</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs">
                          {l.document_id ? (
                            <Link href={`/berkas/${l.document_id}`} className="text-accent-700 hover:underline">
                              #{l.document_id}
                            </Link>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-600">{describeMeta(l.action, l.meta)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!loading && <Pagination page={page} totalPages={totalPages} total={total} shown={logs.length} onChange={setPage} noun="catatan" />}
      </section>
    </div>
  );
}
