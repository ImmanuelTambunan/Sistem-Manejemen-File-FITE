"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Check, ExternalLink, X } from "lucide-react";
import { api } from "@/lib/api";
import { errMessage, formatDate, timeAgo } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { VerificationBadge } from "@/components/ui/StatusBadge";

interface VerificationItem {
  id: number;
  document: { id: number; title: string; prodi?: string | null };
  status: string;
  reason?: string | null;
  requested_by: { id: number; name: string };
  verified_by?: { id: number; name: string } | null;
  requested_at: string;
  verified_at?: string | null;
}

const TABS = [
  { v: "pending", label: "Menunggu" },
  { v: "approved", label: "Disetujui" },
  { v: "rejected", label: "Ditolak" },
  { v: "", label: "Semua" },
];

export default function VerificationPage() {
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState("pending");
  const [prodi, setProdi] = useState("");
  const [page, setPage] = useState(1);

  const [approveTarget, setApproveTarget] = useState<VerificationItem | null>(null);
  const [rejectTarget, setRejectTarget] = useState<VerificationItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [acting, setActing] = useState(false);

  const fetchVerifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (status) params.append("status", status);
      if (prodi) params.append("prodi", prodi);
      params.append("page", String(page));
      params.append("per_page", "15");
      const res = await api.get<VerificationItem[]>(`/api/v1/verifications?${params.toString()}`);
      setItems(res.data || []);
      setTotal(res.meta?.total ?? 0);
      setTotalPages(res.meta?.total_pages ?? res.meta?.last_page ?? 1);
    } catch (err) {
      toast.error("Gagal memuat antrean verifikasi", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [status, prodi, page]);

  useEffect(() => {
    fetchVerifications();
  }, [fetchVerifications]);

  const decide = async (target: VerificationItem, decision: "approved" | "rejected") => {
    setActing(true);
    try {
      await api.patch(`/api/v1/verifications/${target.id}`, {
        status: decision,
        ...(decision === "rejected" ? { reason: rejectReason.trim() } : {}),
      });
      toast.success(decision === "approved" ? "Berkas disetujui dan tampil di Explorer Publik" : "Berkas ditolak", {
        description: target.document.title,
      });
      setApproveTarget(null);
      setRejectTarget(null);
      setRejectReason("");
      fetchVerifications();
    } catch (err) {
      toast.error(decision === "approved" ? "Gagal menyetujui berkas" : "Gagal menolak berkas", {
        description: errMessage(err),
      });
    } finally {
      setActing(false);
    }
  };

  const submitReject = (e: React.FormEvent) => {
    e.preventDefault();
    const len = rejectReason.trim().length;
    if (len < 5 || len > 500) {
      setReasonError("Alasan penolakan wajib 5–500 karakter.");
      return;
    }
    setReasonError(null);
    if (rejectTarget) decide(rejectTarget, "rejected");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="BAAK & Super Admin"
        title="Verifikasi berkas publik"
        description="Tinjau pengajuan arsip publik. Berkas yang disetujui langsung tampil di Explorer Publik."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 border-b border-slate-200 sm:border-0" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.v}
              role="tab"
              aria-selected={status === t.v}
              onClick={() => {
                setStatus(t.v);
                setPage(1);
              }}
              className={`-mb-px border-b-2 px-3 py-2 text-sm transition-colors sm:mb-0 sm:rounded-md sm:border-0 ${
                status === t.v
                  ? "border-accent-600 font-medium text-navy sm:bg-white sm:shadow-sm sm:ring-1 sm:ring-slate-200"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
              {t.v === "pending" && status === "pending" && !loading && (
                <span className="ml-1.5 font-mono text-xs text-accent-700">{total}</span>
              )}
            </button>
          ))}
        </div>
        <select
          value={prodi}
          onChange={(e) => {
            setProdi(e.target.value);
            setPage(1);
          }}
          className="select sm:w-56"
          aria-label="Program studi"
        >
          <option value="">Semua program studi</option>
          <option value="IF">Informatika (IF)</option>
          <option value="SI">Sistem Informasi (SI)</option>
          <option value="TE">Teknik Elektro (TE)</option>
        </select>
      </div>

      <section className="surface overflow-hidden">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : items.length === 0 ? (
          <EmptyState
            variant="inbox"
            title={status === "pending" ? "Antrean verifikasi kosong" : "Tidak ada data"}
            description={
              status === "pending"
                ? "Semua pengajuan sudah ditinjau. Pengajuan baru akan muncul di sini dan dikirim ke notifikasi Anda."
                : "Belum ada riwayat verifikasi untuk filter ini."
            }
            action={
              status === "pending" ? (
                <button className="btn-secondary" onClick={() => setStatus("")}>
                  Lihat riwayat verifikasi
                </button>
              ) : (
                <button className="btn-secondary" onClick={() => setStatus("pending")}>
                  Kembali ke antrean
                </button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-slate-200">
            {items.map((v) => (
              <li key={v.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/berkas/${v.document.id}`}
                      className="truncate font-medium text-slate-900 hover:text-accent-700"
                    >
                      {v.document.title}
                    </Link>
                    {v.document.prodi && <span className="badge bg-slate-100 font-mono text-slate-600">{v.document.prodi}</span>}
                    {status === "" && <VerificationBadge status={v.status} />}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Diajukan {v.requested_by?.name} ·{" "}
                    <span className="font-mono" title={formatDate(v.requested_at, true)}>
                      {timeAgo(v.requested_at)}
                    </span>
                    {v.verified_by && (
                      <>
                        {" "}
                        · ditinjau {v.verified_by.name}{" "}
                        <span className="font-mono">{formatDate(v.verified_at, true)}</span>
                      </>
                    )}
                  </p>
                  {v.reason && (
                    <p className="mt-1.5 border-l-2 border-red-300 pl-2 text-xs text-red-700">Alasan: {v.reason}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/berkas/${v.document.id}`} className="btn-ghost btn-sm">
                    <ExternalLink className="h-3.5 w-3.5" /> Tinjau
                  </Link>
                  {v.status === "pending" && (
                    <>
                      <button
                        onClick={() => {
                          setRejectTarget(v);
                          setRejectReason("");
                          setReasonError(null);
                        }}
                        className="btn-secondary btn-sm hover:border-red-300 hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" /> Tolak
                      </button>
                      <button onClick={() => setApproveTarget(v)} className="btn-primary btn-sm">
                        <Check className="h-3.5 w-3.5" /> Setujui
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!loading && (
          <Pagination page={page} totalPages={totalPages} total={total} shown={items.length} onChange={setPage} noun="pengajuan" />
        )}
      </section>

      <Modal
        open={!!approveTarget}
        onClose={() => !acting && setApproveTarget(null)}
        title="Setujui berkas ini?"
        description={approveTarget?.document.title}
        size="sm"
        dismissible={!acting}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setApproveTarget(null)} disabled={acting}>
              Batal
            </button>
            <button className="btn-primary" onClick={() => approveTarget && decide(approveTarget, "approved")} disabled={acting}>
              {acting ? "Memproses…" : "Setujui"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Berkas akan tampil di Explorer Publik dan pengaju menerima notifikasi persetujuan.
        </p>
      </Modal>

      <Modal
        open={!!rejectTarget}
        onClose={() => !acting && setRejectTarget(null)}
        title="Tolak pengajuan"
        description={rejectTarget?.document.title}
        dismissible={!acting}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setRejectTarget(null)} disabled={acting}>
              Batal
            </button>
            <button type="submit" form="reject-form" className="btn-danger" disabled={acting}>
              {acting ? "Memproses…" : "Tolak berkas"}
            </button>
          </>
        }
      >
        <form id="reject-form" onSubmit={submitReject}>
          <label className="field-label" htmlFor="reject-reason">
            Alasan penolakan
          </label>
          <textarea
            id="reject-reason"
            className="input min-h-[110px]"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Contoh: Format sampul tidak sesuai pedoman penulisan FITE."
            maxLength={500}
            autoFocus
          />
          <div className="mt-1 flex justify-between text-xs">
            <span className="text-red-600">{reasonError}</span>
            <span className="font-mono text-slate-400">{rejectReason.trim().length}/500</span>
          </div>
          <p className="mt-2 text-xs text-slate-500">Alasan dikirim ke pengaju agar dapat memperbaiki dan mengajukan ulang.</p>
        </form>
      </Modal>
    </div>
  );
}
