"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  Clock,
  Check,
  X,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  ModalIcon,
  PageHeader,
  Pagination,
  Segmented,
  SkeletonRows,
  StatusBadge,
  buttonClass,
  cn,
  formatDate,
} from "@/components/ui";
import { useToast } from "@/lib/toast";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface VerificationItem {
  id: number;
  document: { id: number; title: string; prodi?: string };
  status: string;
  reason?: string;
  requested_by: { id: number; name: string };
  verified_by?: { id: number; name: string };
  requested_at: string;
  verified_at?: string;
}

interface Meta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export default function VerificationPage() {
  const toast = useToast();
  const { user } = useAuth();
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, per_page: 15, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [status, setStatus] = useState<string>("pending");
  const [prodi, setProdi] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  // Action modals
  const [approveTarget, setApproveTarget] = useState<VerificationItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VerificationItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchVerifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (prodi) params.append("prodi", prodi);
      params.append("page", String(page));
      params.append("per_page", "15");

      const res = await api.get<VerificationItem[]>(
        `/api/v1/verifications?${params.toString()}`
      );
      setItems(res.data || []);
      if (res.meta) setMeta({
        page: res.meta.page ?? res.meta.current_page ?? 1,
        per_page: res.meta.per_page ?? 15,
        total: res.meta.total ?? 0,
        total_pages: res.meta.total_pages ?? res.meta.last_page ?? 1,
      });
    } catch (err) {
      console.error("Gagal memuat verifikasi:", err);
    } finally {
      setLoading(false);
    }
  }, [status, prodi, page]);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  const handleApprove = async () => {
    if (!approveTarget) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await api.patch(`/api/v1/verifications/${approveTarget.id}`, {
        status: "approved",
      });
      toast.success("Berkas disetujui", `"${approveTarget.document.title}" kini tampil di Explorer Publik.`);
      setApproveTarget(null);
      fetchVerifications();
    } catch (err: any) {
      setActionError(err.message || "Gagal menyetujui berkas.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 5 || rejectReason.trim().length > 500) {
      setActionError("Alasan penolakan wajib diisi antara 5 hingga 500 karakter.");
      return;
    }

    setActionLoading(true);
    setActionError(null);
    try {
      await api.patch(`/api/v1/verifications/${rejectTarget.id}`, {
        status: "rejected",
        reason: rejectReason.trim(),
      });
      toast.success("Permohonan ditolak", "Pengunggah akan menerima notifikasi beserta alasannya.");
      setRejectTarget(null);
      setRejectReason("");
      fetchVerifications();
    } catch (err: any) {
      setActionError(err.message || "Gagal menolak berkas.");
    } finally {
      setActionLoading(false);
    }
  };

  const STATUS_TABS: { value: string; label: string; icon?: React.ReactNode }[] = [
    { value: "pending", label: "Menunggu", icon: <Clock className="h-3.5 w-3.5" /> },
    { value: "approved", label: "Disetujui", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    { value: "rejected", label: "Ditolak", icon: <XCircle className="h-3.5 w-3.5" /> },
    { value: "", label: "Semua riwayat" },
  ];

  const openApprove = (item: VerificationItem) => {
    setActionError(null);
    setApproveTarget(item);
  };
  const openReject = (item: VerificationItem) => {
    setActionError(null);
    setRejectReason("");
    setRejectTarget(item);
  };

  const DecisionButtons = ({ item }: { item: VerificationItem }) => (
    <div className="flex items-center justify-end gap-1.5">
      <Button size="sm" variant="success" onClick={() => openApprove(item)}>
        <Check className="h-3.5 w-3.5" />
        Setujui
      </Button>
      <Button
        size="sm"
        variant="secondary"
        className="text-red-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
        onClick={() => openReject(item)}
      >
        <X className="h-3.5 w-3.5" />
        Tolak
      </Button>
    </div>
  );

  const StatusCell = ({ item }: { item: VerificationItem }) => (
    <div>
      <StatusBadge status={item.status} />
      {item.status === "approved" && item.verified_by && (
        <p className="mt-1 text-xs text-slate-400">oleh {item.verified_by.name}</p>
      )}
      {item.status === "rejected" && item.reason && (
        <p className="mt-1 line-clamp-2 max-w-xs text-xs text-red-600">“{item.reason}”</p>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Badge tone="amber" icon={<ShieldCheck className="h-3 w-3" />}>
            Khusus BAAK &amp; Super Admin
          </Badge>
        }
        title="Verifikasi Berkas"
        description="Tinjau dan putuskan permohonan publikasi dokumen fakultas dan program studi."
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 md:flex-row md:items-center md:justify-between">
          <Segmented
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={STATUS_TABS.map((t) => ({
              ...t,
              count: t.value === status && !loading ? meta.total : undefined,
            }))}
          />
          <select
            value={prodi}
            onChange={(e) => {
              setProdi(e.target.value);
              setPage(1);
            }}
            className="form-control w-full py-2 md:w-52"
            aria-label="Program studi"
          >
            <option value="">Semua program studi</option>
            <option value="IF">Informatika (IF)</option>
            <option value="SI">Sistem Informasi (SI)</option>
            <option value="TE">Teknik Elektro (TE)</option>
          </select>
        </div>

        {loading && items.length === 0 ? (
          <SkeletonRows rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6" />}
            title={status === "pending" ? "Antrean kosong" : "Tidak ada permohonan"}
            description={
              status === "pending"
                ? "Semua permohonan publikasi sudah diproses. Kerja bagus!"
                : "Tidak ada permohonan dengan status ini."
            }
          />
        ) : (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            {/* Tabel (tablet & desktop) */}
            <table className="hidden w-full table-fixed text-left text-sm md:table">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Dokumen</th>
                  <th className="w-[20%] px-4 py-3">Pemohon</th>
                  <th className="w-[18%] px-4 py-3">Status</th>
                  <th className="w-[190px] px-4 py-3 text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <Link
                        href={`/berkas/${item.document.id}`}
                        className="block truncate font-semibold text-slate-900 hover:text-primary-700"
                        title={item.document.title}
                      >
                        {item.document.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">#{item.document.id}</span>
                        <span className="mx-1.5 text-slate-300">•</span>
                        {item.document.prodi || "Fakultas"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="truncate text-[13px] font-medium text-slate-800">{item.requested_by.name}</p>
                      <p className="text-xs text-slate-400">{formatDate(item.requested_at, true)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusCell item={item} />
                    </td>
                    <td className="px-4 py-3.5">
                      {item.status === "pending" ? (
                        <DecisionButtons item={item} />
                      ) : (
                        <div className="flex justify-end">
                          <Link href={`/berkas/${item.document.id}`} className={buttonClass("ghost", "sm")}>
                            Lihat berkas
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Kartu (ponsel) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {items.map((item) => (
                <li key={item.id} className="space-y-3 px-4 py-4">
                  <div>
                    <Link href={`/berkas/${item.document.id}`} className="line-clamp-2 text-sm font-semibold text-slate-900">
                      {item.document.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.requested_by.name} · {item.document.prodi || "Fakultas"} · {formatDate(item.requested_at)}
                    </p>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <StatusCell item={item} />
                    {item.status === "pending" && <DecisionButtons item={item} />}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Pagination
          page={meta.page}
          totalPages={meta.total_pages}
          total={meta.total}
          shown={items.length}
          unit="permohonan"
          onPage={setPage}
        />
      </Card>

      {/* Modal: setujui */}
      <Modal
        open={!!approveTarget}
        onClose={() => !actionLoading && setApproveTarget(null)}
        icon={
          <ModalIcon tone="emerald">
            <CheckCircle2 className="h-5 w-5" />
          </ModalIcon>
        }
        title="Setujui publikasi berkas?"
        description={
          <>
            <strong className="text-slate-800">{approveTarget?.document.title}</strong> akan langsung dapat diakses di
            Explorer Publik.
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setApproveTarget(null)} disabled={actionLoading}>
              Batal
            </Button>
            <Button variant="success" onClick={handleApprove} loading={actionLoading}>
              {actionLoading ? "Memproses..." : "Ya, Setujui"}
            </Button>
          </>
        }
      >
        {actionError ? (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {actionError}
          </div>
        ) : null}
      </Modal>

      {/* Modal: tolak */}
      <Modal
        open={!!rejectTarget}
        onClose={() => !actionLoading && setRejectTarget(null)}
        size="lg"
        icon={
          <ModalIcon tone="red">
            <XCircle className="h-5 w-5" />
          </ModalIcon>
        }
        title="Tolak permohonan publikasi"
        description={
          <>
            <strong className="text-slate-800">{rejectTarget?.document.title}</strong>. Pengunggah akan menerima
            notifikasi beserta alasan penolakan.
          </>
        }
      >
        <form onSubmit={handleReject} className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="reject-reason" className="text-xs font-semibold text-slate-700">
                Alasan penolakan <span className="text-red-500">*</span>
              </label>
              <span
                className={cn(
                  "text-[11px] tabular-nums",
                  rejectReason.trim().length > 0 && rejectReason.trim().length < 5 ? "text-red-500" : "text-slate-400"
                )}
              >
                {rejectReason.length}/500
              </span>
            </div>
            <textarea
              id="reject-reason"
              rows={4}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: lembar pengesahan belum ditandatangani Kaprodi."
              className="form-control"
              required
              minLength={5}
              maxLength={500}
            />
            <p className="mt-1 text-[11px] text-slate-400">Minimal 5 karakter. Tulis alasan yang jelas agar mudah diperbaiki.</p>
          </div>

          {actionError && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {actionError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)} disabled={actionLoading}>
              Batal
            </Button>
            <Button type="submit" variant="danger" loading={actionLoading} disabled={rejectReason.trim().length < 5}>
              {actionLoading ? "Memproses..." : "Tolak Berkas"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
