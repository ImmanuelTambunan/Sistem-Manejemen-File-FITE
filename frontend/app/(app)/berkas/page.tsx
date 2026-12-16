"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Download,
  Trash2,
  Eye,
  Upload,
  AlertTriangle,
  RefreshCw,
  FolderOpen,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import UploadModal from "@/components/UploadModal";
import {
  Button,
  Card,
  DocumentStateBadges,
  EmptyState,
  FileTypeIcon,
  Modal,
  ModalIcon,
  PageHeader,
  Pagination,
  SkeletonRows,
  cn,
  formatDate,
  formatSizeKB,
  useDebounce,
} from "@/components/ui";

interface Category {
  id: number;
  name: string;
  code: string;
}

interface DocumentItem {
  id: number;
  title: string;
  description?: string;
  original_name: string;
  extension: string;
  mime_type: string;
  size_kb: number;
  category: { id: number; name: string };
  prodi?: { id: number; name: string; code: string };
  uploader: { id: number; name: string; role: string; nim?: string; nip?: string };
  owner: { id: number; name: string; role: string; nim?: string; nip?: string };
  visibility: string;
  verification_status?: string;
  created_at: string;
  links: { self: string; download: string };
}

interface Meta {
  page: number;
  current_page?: number;
  per_page: number;
  total: number;
  total_pages: number;
  last_page?: number;
}

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  dekan: "Dekan",
  baak: "BAAK",
  kaprodi: "Kaprodi",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
};

export default function FileExplorerPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, per_page: 20, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q);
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

  const activeFilterCount = [prodi, categoryId, extension, visibility].filter(Boolean).length;

  // Load categories
  useEffect(() => {
    api.get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch((err) => console.error("Gagal memuat kategori:", err));
  }, []);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.append("q", debouncedQ.trim());
      if (prodi) params.append("prodi", prodi);
      if (categoryId) params.append("category_id", categoryId);
      if (extension) params.append("extension", extension);
      if (visibility) params.append("visibility", visibility);
      if (sort) params.append("sort", sort);
      params.append("page", String(page));
      params.append("per_page", "15");

      const res = await api.get<DocumentItem[]>(
        `/api/v1/documents?${params.toString()}`
      );
      setDocuments(res.data || []);
      if (res.meta) {
        setMeta({
          page: res.meta.page ?? res.meta.current_page ?? 1,
          per_page: res.meta.per_page ?? 15,
          total: res.meta.total ?? 0,
          total_pages: res.meta.total_pages ?? res.meta.last_page ?? 1,
        });
      }
    } catch (err) {
      console.error("Gagal memuat dokumen:", err);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, prodi, categoryId, extension, visibility, sort, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const blob = await api.downloadBlob(doc.links.download);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.original_name || `${doc.title}.${doc.extension}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err: any) {
      toast.error("Gagal mengunduh berkas", err.message || "Kesalahan jaringan.");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const url = forceDelete
        ? `/api/v1/documents/${deleteTarget.id}?force=true`
        : `/api/v1/documents/${deleteTarget.id}`;
      await api.delete(url);
      toast.success("Berkas dihapus", forceDelete ? "Berkas dihapus permanen." : "Berkas dipindahkan ke masa tenggang 90 hari.");
      setDeleteTarget(null);
      setForceDelete(false);
      fetchDocuments();
    } catch (err: any) {
      toast.error("Gagal menghapus berkas", err.message || "Akses ditolak.");
    } finally {
      setDeleting(false);
    }
  };

  const resetFilters = () => {
    setProdi("");
    setCategoryId("");
    setExtension("");
    setVisibility("");
    setPage(1);
  };

  const canDelete = (doc: DocumentItem) => user?.id === doc.uploader.id || user?.role === "super_admin";

  const RowActions = ({ doc }: { doc: DocumentItem }) => (
    <div className="flex items-center justify-end gap-0.5">
      <button
        onClick={() => handleDownload(doc)}
        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-700"
        title="Unduh berkas"
        aria-label="Unduh berkas"
      >
        <Download className="h-4 w-4" />
      </button>
      <Link
        href={`/berkas/${doc.id}`}
        className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-700"
        title="Lihat detail"
        aria-label="Lihat detail"
      >
        <Eye className="h-4 w-4" />
      </Link>
      {canDelete(doc) && (
        <button
          onClick={() => {
            setDeleteTarget(doc);
            setForceDelete(false);
          }}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
          title="Hapus berkas"
          aria-label="Hapus berkas"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const selectCls = "form-control py-2";

  return (
    <div className="space-y-6">
      <PageHeader
        title="File Explorer"
        description="Jelajahi, cari, dan kelola arsip dokumen digital Fakultas FITE."
        actions={
          <>
            <Button variant="secondary" size="icon" onClick={() => fetchDocuments()} title="Muat ulang" aria-label="Muat ulang">
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4" />
              Unggah Berkas
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {/* Toolbar pencarian & filter */}
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari judul berkas, nama file, atau pemilik..."
                className="form-control py-2 pl-10"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowFilters((v) => !v)}
                className={cn(
                  "inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors sm:flex-none",
                  showFilters || activeFilterCount > 0
                    ? "border-primary-200 bg-primary-50 text-primary-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filter
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-primary-600 px-1.5 text-[10px] font-bold text-white">{activeFilterCount}</span>
                )}
              </button>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                className={cn(selectCls, "w-auto flex-1 sm:flex-none")}
                aria-label="Urutkan"
              >
                <option value="-created_at">Terbaru</option>
                <option value="created_at">Terlama</option>
                <option value="title">Judul (A-Z)</option>
                <option value="-title">Judul (Z-A)</option>
                <option value="-size_kb">Ukuran terbesar</option>
                <option value="size_kb">Ukuran terkecil</option>
              </select>
            </div>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 gap-2 animate-in fade-in slide-in-from-top-1 duration-150 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
              <select
                value={prodi}
                onChange={(e) => {
                  setProdi(e.target.value);
                  setPage(1);
                }}
                className={selectCls}
                aria-label="Program studi"
              >
                <option value="">Semua program studi</option>
                <option value="IF">Informatika (IF)</option>
                <option value="SI">Sistem Informasi (SI)</option>
                <option value="TE">Teknik Elektro (TE)</option>
              </select>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className={selectCls}
                aria-label="Kategori"
              >
                <option value="">Semua kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={visibility}
                onChange={(e) => {
                  setVisibility(e.target.value);
                  setPage(1);
                }}
                className={selectCls}
                aria-label="Visibilitas"
              >
                <option value="">Semua visibilitas</option>
                <option value="private">Privat</option>
                <option value="public_approved">Publik (disetujui)</option>
              </select>
              <select
                value={extension}
                onChange={(e) => {
                  setExtension(e.target.value);
                  setPage(1);
                }}
                className={selectCls}
                aria-label="Format berkas"
              >
                <option value="">Semua format</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX (Word)</option>
                <option value="xlsx">XLSX (Excel)</option>
                <option value="pptx">PPTX (PowerPoint)</option>
                <option value="zip">ZIP (Arsip)</option>
                <option value="png">PNG (Gambar)</option>
                <option value="jpg">JPG (Gambar)</option>
              </select>
              {activeFilterCount > 0 && (
                <Button variant="ghost" onClick={resetFilters} className="text-slate-500">
                  <X className="h-4 w-4" /> Reset
                </Button>
              )}
            </div>
          )}
        </div>

        {loading && documents.length === 0 ? (
          <SkeletonRows rows={6} />
        ) : documents.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title={debouncedQ || activeFilterCount ? "Tidak ada berkas yang cocok" : "Belum ada berkas"}
            description={
              debouncedQ || activeFilterCount
                ? "Coba ubah kata kunci pencarian atau atur ulang filter."
                : "Unggah dokumen pertama Anda untuk mulai mengarsipkan."
            }
            action={
              debouncedQ || activeFilterCount ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setQ("");
                    resetFilters();
                  }}
                >
                  Atur ulang pencarian
                </Button>
              ) : (
                <Button size="sm" onClick={() => setUploadOpen(true)}>
                  <Upload className="h-3.5 w-3.5" /> Unggah Berkas
                </Button>
              )
            }
          />
        ) : (
          <div className={cn("transition-opacity", loading && "opacity-60")}>
            {/* Tabel (tablet & desktop) */}
            <div className="hidden md:block">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Berkas</th>
                    <th className="hidden w-[18%] px-4 py-3 xl:table-cell">Pemilik</th>
                    <th className="w-[15%] px-4 py-3">Diunggah</th>
                    <th className="w-[19%] px-4 py-3">Status</th>
                    <th className="w-[120px] px-4 py-3 text-right">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="group transition-colors hover:bg-slate-50/70">
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3.5">
                          <FileTypeIcon ext={doc.extension} />
                          <div className="min-w-0">
                            <Link
                              href={`/berkas/${doc.id}`}
                              className="block truncate font-semibold text-slate-900 hover:text-primary-700"
                              title={doc.title}
                            >
                              {doc.title}
                            </Link>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {doc.category?.name || "Umum"}
                              {doc.prodi?.code && (
                                <>
                                  <span className="mx-1.5 text-slate-300">•</span>
                                  {doc.prodi.code}
                                </>
                              )}
                              <span className="mx-1.5 text-slate-300 xl:hidden">•</span>
                              <span className="xl:hidden">{doc.uploader?.name}</span>
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3.5 xl:table-cell">
                        <p className="truncate text-[13px] font-medium text-slate-800">{doc.uploader?.name}</p>
                        <p className="truncate text-xs text-slate-400">
                          {ROLE_LABEL[doc.uploader?.role] || doc.uploader?.role}
                          {doc.uploader?.nim ? ` · ${doc.uploader.nim}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-[13px] text-slate-700">{formatDate(doc.created_at)}</p>
                        <p className="text-xs text-slate-400">{formatSizeKB(doc.size_kb)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <DocumentStateBadges visibility={doc.visibility} status={doc.verification_status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <RowActions doc={doc} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Daftar kartu (ponsel) */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {documents.map((doc) => (
                <li key={doc.id} className="flex gap-3 px-4 py-4">
                  <FileTypeIcon ext={doc.extension} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/berkas/${doc.id}`} className="line-clamp-2 text-sm font-semibold text-slate-900">
                      {doc.title}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      {doc.category?.name || "Umum"} · {formatSizeKB(doc.size_kb)} · {formatDate(doc.created_at)}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <DocumentStateBadges visibility={doc.visibility} status={doc.verification_status} />
                      <div className="-mr-2">
                        <RowActions doc={doc} />
                      </div>
                    </div>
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
          shown={documents.length}
          unit="berkas"
          onPage={setPage}
        />
      </Card>

      {/* Konfirmasi hapus */}
      <Modal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        icon={
          <ModalIcon tone="red">
            <AlertTriangle className="h-5 w-5" />
          </ModalIcon>
        }
        title="Hapus berkas?"
        description={
          <>
            Berkas <strong className="text-slate-800">{deleteTarget?.title}</strong> akan dipindahkan ke masa tenggang
            90 hari sebelum dihapus permanen.
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              {deleting ? "Menghapus..." : forceDelete ? "Hapus Permanen" : "Hapus"}
            </Button>
          </>
        }
      >
        {user?.role === "super_admin" ? (
          <label className="flex cursor-pointer gap-3 rounded-xl border border-red-200 bg-red-50/60 p-3.5">
            <input
              type="checkbox"
              checked={forceDelete}
              onChange={(e) => setForceDelete(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-red-300 text-red-600 focus:ring-red-500"
            />
            <span>
              <span className="block text-sm font-semibold text-red-900">Hapus permanen (hard delete)</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-red-700">
                Berkas langsung dihapus dari Cloud Storage dan database tanpa masa tenggang 90 hari. Tindakan ini tidak
                dapat dibatalkan.
              </span>
            </span>
          </label>
        ) : null}
      </Modal>

      {/* Upload Modal */}
      <UploadModal
        isOpen={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onSuccess={() => fetchDocuments()}
      />
    </div>
  );
}
