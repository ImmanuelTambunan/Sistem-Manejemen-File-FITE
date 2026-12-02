"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, RefreshCw, Search, SlidersHorizontal, Trash2, Upload, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDebounce } from "@/lib/hooks";
import { errMessage, formatDate, formatSize, ROLE_LABEL, saveBlob } from "@/lib/format";
import UploadModal from "@/components/UploadModal";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import FileIcon from "@/components/ui/FileIcon";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { ListSkeleton } from "@/components/ui/Skeleton";
import { VerificationBadge, VisibilityBadge } from "@/components/ui/StatusBadge";

interface Category {
  id: number;
  name: string;
}

interface UserRef {
  id: number;
  name: string;
  role: string;
  nim?: string | null;
  nip?: string | null;
}

interface DocumentItem {
  id: number;
  title: string;
  description?: string | null;
  original_name: string;
  extension: string;
  mime_type: string;
  size_kb: number;
  category: { id: number; name: string };
  category_label?: string;
  prodi?: { id: number; name: string; code: string } | null;
  uploader: UserRef;
  owner: UserRef;
  visibility: string;
  verification_status?: string | null;
  created_at: string;
  links: { self: string; download: string };
}

interface Meta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

const PER_PAGE = 15;

export default function FileExplorerPage() {
  const { user } = useAuth();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, per_page: PER_PAGE, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q.trim(), 300);
  const [prodi, setProdi] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [extension, setExtension] = useState("");
  const [visibility, setVisibility] = useState("");
  const [sort, setSort] = useState("-created_at");
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [forceDelete, setForceDelete] = useState(false);

  useEffect(() => {
    api
      .get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  // reset halaman saat kata kunci (setelah debounce) berubah
  useEffect(() => setPage(1), [debouncedQ]);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ) params.append("q", debouncedQ);
      if (prodi) params.append("prodi", prodi);
      if (categoryId) params.append("category_id", categoryId);
      if (extension) params.append("extension", extension);
      if (visibility) params.append("visibility", visibility);
      if (sort) params.append("sort", sort);
      params.append("page", String(page));
      params.append("per_page", String(PER_PAGE));

      const res = await api.get<DocumentItem[]>(`/api/v1/documents?${params.toString()}`);
      setDocuments(res.data || []);
      if (res.meta) {
        setMeta({
          page: res.meta.page ?? res.meta.current_page ?? 1,
          per_page: res.meta.per_page ?? PER_PAGE,
          total: res.meta.total ?? 0,
          total_pages: res.meta.total_pages ?? res.meta.last_page ?? 1,
        });
      }
    } catch (err) {
      toast.error("Gagal memuat berkas", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, prodi, categoryId, extension, visibility, sort, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDownload = async (doc: DocumentItem) => {
    const id = toast.loading(`Mengunduh ${doc.original_name}…`);
    try {
      const blob = await api.downloadBlob(doc.links.download);
      saveBlob(blob, doc.original_name || `${doc.title}.${doc.extension}`);
      toast.success("Unduhan dimulai", { id });
    } catch (err) {
      toast.error("Gagal mengunduh berkas", { id, description: errMessage(err) });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/v1/documents/${deleteTarget.id}${forceDelete ? "?force=true" : ""}`);
      toast.success(forceDelete ? "Berkas dihapus permanen" : "Berkas dipindahkan ke tempat sampah", {
        description: deleteTarget.title,
      });
      setDeleteTarget(null);
      setForceDelete(false);
      fetchDocuments();
    } catch (err) {
      toast.error("Gagal menghapus berkas", { description: errMessage(err) });
    } finally {
      setDeleting(false);
    }
  };

  const hasFilter = !!(debouncedQ || prodi || categoryId || extension || visibility);
  const resetFilters = () => {
    setQ("");
    setProdi("");
    setCategoryId("");
    setExtension("");
    setVisibility("");
    setPage(1);
  };
  const activeFilterCount = [prodi, categoryId, extension, visibility].filter(Boolean).length;

  const canDelete = (doc: DocumentItem) => user?.id === doc.uploader.id || user?.role === "super_admin";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Arsip"
        title="Berkas"
        description="Jelajahi, cari, dan kelola arsip dokumen yang dapat Anda akses."
        actions={
          <>
            <button onClick={() => fetchDocuments()} className="btn-secondary" title="Muat ulang">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              <span className="sr-only sm:not-sr-only">Muat ulang</span>
            </button>
            <button onClick={() => setUploadOpen(true)} className="btn-primary">
              <Upload className="h-4 w-4" /> Unggah berkas
            </button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul atau nama berkas…"
              className="input pl-9"
              aria-label="Cari berkas"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilters((v) => !v)}
              className={showFilters || activeFilterCount ? "btn-secondary border-accent-400 text-accent-700" : "btn-secondary"}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal className="h-4 w-4" /> Filter
              {activeFilterCount > 0 && (
                <span className="rounded bg-accent-600 px-1.5 font-mono text-[12.5px] text-white">{activeFilterCount}</span>
              )}
            </button>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="select w-auto"
              aria-label="Urutkan"
            >
              <option value="-created_at">Terbaru</option>
              <option value="created_at">Terlama</option>
              <option value="title">Judul A–Z</option>
              <option value="-title">Judul Z–A</option>
              <option value="-size_kb">Terbesar</option>
              <option value="size_kb">Terkecil</option>
            </select>
          </div>
        </div>

        {showFilters && (
          <div className="grid animate-fade-in gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <select value={prodi} onChange={(e) => { setProdi(e.target.value); setPage(1); }} className="select" aria-label="Program studi">
              <option value="">Semua program studi</option>
              <option value="IF">Informatika (IF)</option>
              <option value="SI">Sistem Informasi (SI)</option>
              <option value="TE">Teknik Elektro (TE)</option>
            </select>
            <select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }} className="select" aria-label="Kategori">
              <option value="">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select value={visibility} onChange={(e) => { setVisibility(e.target.value); setPage(1); }} className="select" aria-label="Visibilitas">
              <option value="">Semua visibilitas</option>
              <option value="private">Privat</option>
              <option value="public_approved">Publik (disetujui)</option>
            </select>
            <select value={extension} onChange={(e) => { setExtension(e.target.value); setPage(1); }} className="select" aria-label="Jenis berkas">
              <option value="">Semua jenis berkas</option>
              {["pdf", "docx", "xlsx", "pptx", "zip", "png", "jpg"].map((x) => (
                <option key={x} value={x}>
                  {x.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Daftar berkas */}
      <section className="surface overflow-hidden">
        <div className="hidden grid-cols-[minmax(0,1fr)_140px_110px_90px_120px_96px] items-center gap-4 border-b border-slate-200 bg-slate-50/70 px-5 py-2.5 text-xs font-medium text-slate-500 lg:grid">
          <span>Nama</span>
          <span>Pemilik</span>
          <span>Diunggah</span>
          <span className="text-right">Ukuran</span>
          <span>Status</span>
          <span className="sr-only">Aksi</span>
        </div>

        {loading ? (
          <ListSkeleton rows={8} />
        ) : documents.length === 0 ? (
          hasFilter ? (
            <EmptyState
              variant="search"
              title="Tidak ada berkas yang cocok"
              description="Coba kata kunci lain atau longgarkan filter yang aktif."
              action={
                <button className="btn-secondary" onClick={resetFilters}>
                  <X className="h-4 w-4" /> Hapus semua filter
                </button>
              }
            />
          ) : (
            <EmptyState
              variant="folder"
              title="Belum ada berkas"
              description="Arsip Anda masih kosong. Unggah dokumen pertama untuk mulai mengarsipkan."
              action={
                <button className="btn-primary" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-4 w-4" /> Unggah berkas pertama
                </button>
              }
            />
          )
        ) : (
          <ul className="divide-y divide-slate-200">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-slate-50 sm:px-5 lg:grid-cols-[minmax(0,1fr)_140px_110px_90px_120px_96px]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <FileIcon ext={doc.extension} />
                  <div className="min-w-0">
                    <Link
                      href={`/berkas/${doc.id}`}
                      className="line-clamp-2 text-sm sm:block sm:truncate font-medium text-slate-900 hover:text-accent-700"
                    >
                      {doc.title}
                    </Link>
                    <p className="flex items-center gap-1.5 truncate text-xs text-slate-500">
                      <span className="truncate">{doc.category_label || doc.category?.name || "Umum"}</span>
                      {doc.prodi?.code && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="font-mono">{doc.prodi.code}</span>
                        </>
                      )}
                      <span className="lg:hidden" aria-hidden>·</span>
                      <span className="font-mono lg:hidden">{formatSize(doc.size_kb)}</span>
                    </p>
                  </div>
                </div>

                <div className="hidden min-w-0 lg:block">
                  <p className="truncate text-sm text-slate-700">{doc.owner?.name}</p>
                  <p className="data-mono truncate text-[12.5px]">
                    {doc.owner?.nim || doc.owner?.nip || ROLE_LABEL[doc.owner?.role] || "-"}
                  </p>
                </div>
                <span className="data-mono hidden lg:block">{formatDate(doc.created_at)}</span>
                <span className="data-mono hidden text-right lg:block">{formatSize(doc.size_kb)}</span>
                <div className="col-start-1 row-start-2 flex flex-wrap gap-1.5 pl-12 lg:col-start-auto lg:row-start-auto lg:pl-0">
                  {doc.verification_status ? (
                    <VerificationBadge status={doc.verification_status} />
                  ) : (
                    <VisibilityBadge visibility={doc.visibility} />
                  )}
                </div>

                <div className="col-start-2 row-span-2 row-start-1 flex items-center justify-end gap-0.5 lg:col-start-auto lg:row-span-1 lg:row-start-auto lg:opacity-60 lg:group-hover:opacity-100">
                  <button onClick={() => handleDownload(doc)} className="btn-icon" title="Unduh" aria-label={`Unduh ${doc.title}`}>
                    <Download className="h-4 w-4" />
                  </button>
                  {canDelete(doc) && (
                    <button
                      onClick={() => {
                        setDeleteTarget(doc);
                        setForceDelete(false);
                      }}
                      className="btn-icon hover:bg-red-50 hover:text-red-600"
                      title="Hapus"
                      aria-label={`Hapus ${doc.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && (
          <Pagination
            page={meta.page}
            totalPages={meta.total_pages}
            total={meta.total}
            shown={documents.length}
            onChange={setPage}
            noun="berkas"
          />
        )}
      </section>

      <Modal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus berkas?"
        description={deleteTarget?.title}
        size="sm"
        dismissible={!deleting}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </button>
            <button className="btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Menghapus…" : forceDelete ? "Hapus permanen" : "Hapus"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Berkas akan dipindahkan ke tempat sampah dan dihapus permanen setelah masa tenggang 90 hari.
        </p>
        {user?.role === "super_admin" && (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={forceDelete}
              onChange={(e) => setForceDelete(e.target.checked)}
              className="mt-0.5 accent-red-600"
            />
            <span>
              <span className="font-medium text-red-800">Hapus permanen sekarang</span>
              <span className="mt-0.5 block text-xs text-red-700/80">
                Objek di penyimpanan dan basis data langsung dihapus tanpa masa tenggang.
              </span>
            </span>
          </label>
        )}
      </Modal>

      <UploadModal isOpen={uploadOpen} onClose={() => setUploadOpen(false)} onSuccess={() => fetchDocuments()} />
    </div>
  );
}
