"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Bell, CheckCheck, CheckCircle2, Clock3, Trash2, XCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errMessage, formatDate, timeAgo } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Pagination from "@/components/ui/Pagination";
import { ListSkeleton } from "@/components/ui/Skeleton";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, any> | null;
  is_read: boolean;
  created_at: string;
}

function TypeIcon({ type }: { type: string }) {
  if (type.includes("approved"))
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CheckCircle2 className="h-4 w-4" />
      </span>
    );
  if (type.includes("rejected"))
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
        <XCircle className="h-4 w-4" />
      </span>
    );
  if (type.includes("pending"))
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        <Clock3 className="h-4 w-4" />
      </span>
    );
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-50 text-accent-700">
      <Bell className="h-4 w-4" />
    </span>
  );
}

export default function NotificationPage() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter === "unread") params.append("is_read", "false");
      params.append("page", String(page));
      params.append("per_page", "20");
      const res = await api.get<NotificationItem[]>(`/api/v1/notifications?${params.toString()}`);
      setNotifications(res.data || []);
      setTotal(res.meta?.total ?? 0);
      setTotalPages(res.meta?.total_pages ?? res.meta?.last_page ?? 1);
    } catch (err) {
      toast.error("Gagal memuat notifikasi", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markRead = async (id: string) => {
    try {
      await api.patch(`/api/v1/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      toast.error("Gagal menandai dibaca", { description: errMessage(err) });
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/api/v1/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("Semua notifikasi ditandai sudah dibaca");
      if (filter === "unread") fetchNotifications();
    } catch (err) {
      toast.error("Gagal menandai semua dibaca", { description: errMessage(err) });
    } finally {
      setMarkingAll(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api.delete(`/api/v1/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      setTotal((t) => Math.max(0, t - 1));
      toast.success("Notifikasi dihapus");
    } catch (err) {
      toast.error("Gagal menghapus notifikasi", { description: errMessage(err) });
    }
  };

  const linkFor = (n: NotificationItem) => {
    if (n.type === "verification_pending" && (user?.role === "baak" || user?.role === "super_admin")) return "/verifikasi";
    if (n.data?.document_id) return `/berkas/${n.data.document_id}`;
    return null;
  };

  const hasUnread = notifications.some((n) => !n.is_read);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifikasi"
        description="Kabar terbaru tentang verifikasi dan aktivitas berkas Anda."
        actions={
          <button onClick={markAllRead} disabled={markingAll || !hasUnread} className="btn-secondary">
            <CheckCheck className="h-4 w-4" /> Tandai semua dibaca
          </button>
        }
      />

      <div className="flex gap-1" role="tablist">
        {(
          [
            { v: "all", label: "Semua" },
            { v: "unread", label: "Belum dibaca" },
          ] as const
        ).map((t) => (
          <button
            key={t.v}
            role="tab"
            aria-selected={filter === t.v}
            onClick={() => {
              setFilter(t.v);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-sm transition-colors ${
              filter === t.v ? "bg-white font-medium text-navy shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <section className="surface overflow-hidden">
        {loading ? (
          <ListSkeleton rows={6} />
        ) : notifications.length === 0 ? (
          <EmptyState
            variant="bell"
            title={filter === "unread" ? "Semua sudah dibaca" : "Belum ada notifikasi"}
            description={
              filter === "unread"
                ? "Tidak ada notifikasi baru yang perlu Anda perhatikan."
                : "Notifikasi verifikasi dan aktivitas berkas akan muncul di sini."
            }
            action={
              filter === "unread" ? (
                <button className="btn-secondary" onClick={() => setFilter("all")}>
                  Lihat semua notifikasi
                </button>
              ) : (
                <Link href="/berkas" className="btn-primary">
                  Buka berkas saya
                </Link>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-slate-200">
            {notifications.map((n) => {
              const href = linkFor(n);
              return (
                <li key={n.id} className={`group flex gap-3 px-4 py-3.5 sm:px-5 ${n.is_read ? "" : "bg-accent-50/40"}`}>
                  <TypeIcon type={n.type} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className={`text-sm ${n.is_read ? "text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</p>
                      <span className="data-mono shrink-0 text-[12.5px]" title={formatDate(n.created_at, true)}>
                        {timeAgo(n.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      {href && (
                        <Link
                          href={href}
                          onClick={() => !n.is_read && markRead(n.id)}
                          className="font-medium text-accent-700 hover:underline"
                        >
                          {href === "/verifikasi" ? "Buka antrean verifikasi" : "Lihat berkas"}
                        </Link>
                      )}
                      {!n.is_read && (
                        <button onClick={() => markRead(n.id)} className="text-slate-500 hover:text-slate-800">
                          Tandai dibaca
                        </button>
                      )}
                      <button
                        onClick={() => remove(n.id)}
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {!loading && (
          <Pagination page={page} totalPages={totalPages} total={total} shown={notifications.length} onChange={setPage} noun="notifikasi" />
        )}
      </section>
    </div>
  );
}
