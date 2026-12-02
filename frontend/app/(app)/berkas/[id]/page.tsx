"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ArrowLeft,
  Download,
  Edit3,
  Eye,
  FileWarning,
  Globe2,
  Link2,
  Lock,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errMessage, formatDate, formatSize, ROLE_LABEL, saveBlob } from "@/lib/format";
import FileIcon from "@/components/ui/FileIcon";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { DetailSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { VerificationBadge, VisibilityBadge } from "@/components/ui/StatusBadge";

interface UserRef {
  id: number;
  name: string;
  role: string;
  nim?: string | null;
  nip?: string | null;
}

interface DocumentDetail {
  id: number;
  title: string;
  description?: string | null;
  original_name: string;
  extension: string;
  mime_type: string;
  size_kb: number;
  category: { id: number; name: string; allows_custom?: boolean };
  custom_category?: string | null;
  category_label?: string;
  prodi?: { id: number; name: string; code: string } | null;
  uploader: UserRef;
  owner: UserRef;
  visibility: string;
  verification_status?: string | null;
  archived_at?: string | null;
  created_at: string;
  links: { self: string; download: string };
}

interface Category {
  id: number;
  name: string;
  allows_custom?: boolean;
}

const PREVIEWABLE = ["pdf", "png", "jpg", "jpeg"];

export default function DocumentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const docId = params.id as string;

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  const [editOpen, setEditOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number | "">("");
  const [editCustom, setEditCustom] = useState("");
  const [updating, setUpdating] = useState(false);

  const [visTarget, setVisTarget] = useState<"public" | "private" | null>(null);
  const [visChanging, setVisChanging] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [forceDelete, setForceDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchDocument = useCallback(async () => {
    try {
      const res = await api.get<DocumentDetail>(`/api/v1/documents/${docId}`);
      setDoc(res.data);
      setEditTitle(res.data.title);
      setEditDesc(res.data.description || "");
      setEditCategoryId(res.data.category.id);
      setEditCustom(res.data.custom_category || "");
    } catch (err) {
      setError(errMessage(err, "Berkas tidak ditemukan atau Anda tidak memiliki hak akses."));
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    fetchDocument();
    api
      .get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, [fetchDocument]);

  // Pratinjau inline (PDF/PNG/JPG) diambil sebagai blob karena API memakai Bearer token.
  const docIdForPreview = doc?.id;
  const docExt = doc?.extension?.toLowerCase();
  const downloadLink = doc?.links.download;
  useEffect(() => {
    if (!docIdForPreview || !docExt || !downloadLink || !PREVIEWABLE.includes(docExt)) return;
    let revoked = false;
    let url: string | null = null;
    setPreviewState("loading");
    api
      .downloadBlob(`${downloadLink}?mode=preview`)
      .then((blob) => {
        if (revoked) return;
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPreviewState("ready");
      })
      .catch(() => !revoked && setPreviewState("error"));
    return () => {
      revoked = true;
      if (url) URL.revokeObjectURL(url);
      setPreviewUrl(null);
    };
  }, [docIdForPreview, docExt, downloadLink]);

  const handleDownload = async () => {
    if (!doc) return;
    const id = toast.loading(`Mengunduh ${doc.original_name}…`);
    try {
      const blob = await api.downloadBlob(doc.links.download);
      saveBlob(blob, doc.original_name || `${doc.title}.${doc.extension}`);
      toast.success("Unduhan dimulai", { id });
    } catch (err) {
      toast.error("Gagal mengunduh berkas", { id, description: errMessage(err) });
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Tautan berkas disalin");
    } catch {
      toast.error("Tidak dapat menyalin tautan dari peramban ini.");
    }
  };

  const changeVisibility = async () => {
    if (!doc || !visTarget) return;
    setVisChanging(true);
    try {
      const res = await api.patch(`/api/v1/documents/${doc.id}/visibility`, { visibility: visTarget });
      toast.success(res.message || "Visibilitas diperbarui");
      setVisTarget(null);
      fetchDocument();
    } catch (err) {
      toast.error("Gagal mengubah visibilitas", { description: errMessage(err) });
    } finally {
      setVisChanging(false);
    }
  };

  const editNeedsCustom = !!categories.find((c) => c.id === editCategoryId)?.allows_custom;

  const handleUpdateMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc || !editTitle.trim() || !editCategoryId) return;
    if (editNeedsCustom && !editCustom.trim()) {
      toast.error("Tuliskan jenis berkas untuk kategori Lainnya.");
      return;
    }
    setUpdating(true);
    try {
      await api.patch(`/api/v1/documents/${doc.id}`, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        category_id: Number(editCategoryId),
        ...(editNeedsCustom ? { custom_category: editCustom.trim() } : {}),
      });
      toast.success("Data berkas diperbarui");
      setEditOpen(false);
      fetchDocument();
    } catch (err) {
      toast.error("Gagal memperbarui data berkas", { description: errMessage(err) });
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    setDeleting(true);
    try {
      await api.delete(`/api/v1/documents/${doc.id}${forceDelete ? "?force=true" : ""}`);
      toast.success(forceDelete ? "Berkas dihapus permanen" : "Berkas dipindahkan ke tempat sampah", {
        description: doc.title,
      });
      router.push("/berkas");
    } catch (err) {
      toast.error("Gagal menghapus berkas", { description: errMessage(err) });
      setDeleting(false);
    }
  };

  if (loading) return <DetailSkeleton />;

  if (error || !doc) {
    return (
      <div className="surface">
        <EmptyState
          variant="search"
          title="Berkas tidak dapat dibuka"
          description={error || "Berkas tidak ditemukan."}
          action={
            <Link href="/berkas" className="btn-primary">
              <ArrowLeft className="h-4 w-4" /> Kembali ke daftar berkas
            </Link>
          }
        />
      </div>
    );
  }

  const isUploader = user?.id === doc.uploader.id;
  const isStudent = user?.role === "mahasiswa";
  const canEdit = isUploader || user?.role === "super_admin" || (user?.role === "baak" && !!doc.prodi);
  const canChangeVisibility = isUploader || user?.role === "super_admin";
  const canDelete = isUploader || user?.role === "super_admin";
  const ext = doc.extension.toLowerCase();

  // Tombol visibilitas sesuai aturan bisnis: mahasiswa tidak dapat menjadikan berkas privat.
  let visAction: { target: "public" | "private"; label: string; icon: React.ReactNode } | null = null;
  if (canChangeVisibility) {
    if (doc.visibility === "private") {
      visAction = { target: "public", label: "Ajukan publik", icon: <Globe2 className="h-4 w-4" /> };
    } else if (doc.verification_status === "rejected") {
      visAction = { target: "public", label: "Ajukan ulang verifikasi", icon: <RotateCcw className="h-4 w-4" /> };
    } else if (!isStudent) {
      visAction = { target: "private", label: "Jadikan privat", icon: <Lock className="h-4 w-4" /> };
    }
  }

  const person = (u: UserRef) => (
    <>
      <span className="text-slate-900">{u.name}</span>
      <span className="mt-0.5 block text-xs text-slate-500">
        {ROLE_LABEL[u.role] || u.role}
        {(u.nim || u.nip) && <span className="ml-1.5 font-mono">{u.nim || u.nip}</span>}
      </span>
    </>
  );

  return (
    <div className="space-y-6">
      <Link href="/berkas" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Berkas
      </Link>

      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex min-w-0 gap-4">
          <FileIcon ext={doc.extension} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold">{doc.title}</h1>
            <p className="data-mono mt-1 truncate">{doc.original_name}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <VisibilityBadge visibility={doc.visibility} />
              <VerificationBadge status={doc.verification_status} long />
              <span className="badge bg-slate-100 text-slate-600" title={doc.custom_category ? `Kategori: ${doc.category.name}` : undefined}>
                {doc.category_label || doc.category.name}
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleDownload} className="btn-primary w-full sm:w-auto">
            <Download className="h-4 w-4" /> Unduh
          </button>
          <button onClick={copyLink} className="btn-secondary flex-1 sm:flex-none" title="Salin tautan">
            <Link2 className="h-4 w-4" /> Salin tautan
          </button>
          {canEdit && (
            <button onClick={() => setEditOpen(true)} className="btn-secondary flex-1 sm:flex-none">
              <Edit3 className="h-4 w-4" /> Ubah
            </button>
          )}
          {visAction && (
            <button onClick={() => setVisTarget(visAction!.target)} className="btn-secondary flex-1 sm:flex-none">
              {visAction.icon} {visAction.label}
            </button>
          )}
          {canDelete && (
            <button
              onClick={() => setDeleteOpen(true)}
              className="btn-icon h-[42px] w-[42px] shrink-0 border border-slate-300 hover:border-red-300 hover:bg-red-50 hover:text-red-600"
              title="Hapus"
              aria-label="Hapus berkas"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {doc.verification_status === "rejected" && isUploader && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Berkas ini ditolak BAAK. Lihat alasannya di <Link href="/notifikasi" className="font-medium underline">Notifikasi</Link>,
          perbaiki bila perlu, lalu ajukan ulang verifikasi.
        </div>
      )}
      {doc.verification_status === "pending" && isUploader && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Berkas sedang menunggu verifikasi BAAK. Selama itu hanya Anda, BAAK, dan Super Admin yang dapat melihatnya.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Pratinjau */}
        <section className="surface overflow-hidden" aria-label="Pratinjau berkas">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <Eye className="h-4 w-4 text-slate-400" /> Pratinjau
            </span>
            {previewUrl && (
              <a href={previewUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-accent-700 hover:underline">
                Buka di tab baru
              </a>
            )}
          </div>
          <div className="bg-slate-100/70">
            {!PREVIEWABLE.includes(ext) ? (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <FileWarning className="h-8 w-8 text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-700">Pratinjau tidak tersedia untuk berkas .{ext}</p>
                <p className="mt-1 text-sm text-slate-500">Pratinjau langsung tersedia untuk PDF, PNG, dan JPG.</p>
                <button onClick={handleDownload} className="btn-secondary mt-4">
                  <Download className="h-4 w-4" /> Unduh untuk membuka
                </button>
              </div>
            ) : previewState === "loading" || previewState === "idle" ? (
              <div className="p-4">
                <Skeleton className="h-[520px] w-full rounded-lg" />
              </div>
            ) : previewState === "error" || !previewUrl ? (
              <div className="px-6 py-16 text-center text-sm text-slate-500">Pratinjau gagal dimuat. Silakan unduh berkas.</div>
            ) : ext === "pdf" ? (
              <iframe src={previewUrl} title={`Pratinjau ${doc.title}`} className="h-[70vh] min-h-[520px] w-full bg-white" />
            ) : (
              <div className="flex justify-center p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt={doc.title} className="max-h-[70vh] rounded-md object-contain shadow-sm" />
              </div>
            )}
          </div>
        </section>

        {/* Metadata */}
        <aside className="surface h-fit">
          <dl className="divide-y divide-slate-200 text-sm">
            {doc.description && (
              <div className="px-4 py-3">
                <dt className="text-xs text-slate-500">Deskripsi</dt>
                <dd className="mt-1 whitespace-pre-line text-slate-700">{doc.description}</dd>
              </div>
            )}
            <div className="px-4 py-3">
              <dt className="text-xs text-slate-500">Pemilik</dt>
              <dd className="mt-1">{person(doc.owner)}</dd>
            </div>
            {doc.uploader.id !== doc.owner.id && (
              <div className="px-4 py-3">
                <dt className="text-xs text-slate-500">Diunggah oleh</dt>
                <dd className="mt-1">{person(doc.uploader)}</dd>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 px-4 py-3">
              <div>
                <dt className="text-xs text-slate-500">Program studi</dt>
                <dd className="mt-1 text-slate-900">{doc.prodi ? doc.prodi.name : "Fakultas"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Ukuran</dt>
                <dd className="mt-1 font-mono text-[14px] text-slate-900">{formatSize(doc.size_kb)}</dd>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 px-4 py-3">
              <div>
                <dt className="text-xs text-slate-500">Diunggah</dt>
                <dd className="mt-1 font-mono text-[14px] text-slate-900">{formatDate(doc.created_at, true)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Tanggal arsip</dt>
                <dd className="mt-1 font-mono text-[14px] text-slate-900">{formatDate(doc.archived_at)}</dd>
              </div>
            </div>
            <div className="px-4 py-3">
              <dt className="text-xs text-slate-500">Tipe MIME</dt>
              <dd className="mt-1 break-all font-mono text-[14px] text-slate-600">{doc.mime_type}</dd>
            </div>
          </dl>
        </aside>
      </div>

      {/* Ubah metadata */}
      <Modal
        open={editOpen}
        onClose={() => !updating && setEditOpen(false)}
        title="Ubah data berkas"
        dismissible={!updating}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setEditOpen(false)} disabled={updating}>
              Batal
            </button>
            <button type="submit" form="edit-form" className="btn-primary" disabled={updating}>
              {updating ? "Menyimpan…" : "Simpan"}
            </button>
          </>
        }
      >
        <form id="edit-form" onSubmit={handleUpdateMetadata} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="ed-title">
              Judul
            </label>
            <input id="ed-title" className="input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
          </div>
          <div>
            <label className="field-label" htmlFor="ed-cat">
              Kategori
            </label>
            <select
              id="ed-cat"
              className="select"
              value={editCategoryId}
              onChange={(e) => setEditCategoryId(Number(e.target.value))}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.allows_custom ? `${c.name} (ketik sendiri)` : c.name}
                </option>
              ))}
            </select>
            {editNeedsCustom && (
              <input
                aria-label="Jenis berkas"
                className="input mt-2 animate-fade-in"
                value={editCustom}
                onChange={(e) => setEditCustom(e.target.value)}
                maxLength={100}
                placeholder="Tulis jenis berkas, mis. Sertifikat Lomba"
              />
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="ed-desc">
              Deskripsi
            </label>
            <textarea id="ed-desc" className="input min-h-[96px]" value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
          </div>
        </form>
      </Modal>

      {/* Konfirmasi visibilitas */}
      <Modal
        open={!!visTarget}
        onClose={() => !visChanging && setVisTarget(null)}
        title={visTarget === "public" ? "Ajukan sebagai arsip publik?" : "Jadikan berkas privat?"}
        size="sm"
        dismissible={!visChanging}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setVisTarget(null)} disabled={visChanging}>
              Batal
            </button>
            <button className="btn-primary" onClick={changeVisibility} disabled={visChanging}>
              {visChanging ? "Memproses…" : "Lanjutkan"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {visTarget === "public"
            ? "Berkas akan masuk antrean verifikasi BAAK dan baru tampil di Explorer Publik setelah disetujui."
            : "Berkas akan keluar dari Explorer Publik dan antrean verifikasi yang berjalan dibatalkan."}
        </p>
      </Modal>

      {/* Hapus */}
      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        title="Hapus berkas?"
        description={doc.title}
        size="sm"
        dismissible={!deleting}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Batal
            </button>
            <button className="btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Menghapus…" : forceDelete ? "Hapus permanen" : "Hapus"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Berkas dipindahkan ke tempat sampah dan dihapus permanen setelah masa tenggang 90 hari.
        </p>
        {user?.role === "super_admin" && (
          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={forceDelete}
              onChange={(e) => setForceDelete(e.target.checked)}
              className="mt-0.5 accent-red-600"
            />
            <span className="font-medium text-red-800">Hapus permanen sekarang (tanpa masa tenggang)</span>
          </label>
        )}
      </Modal>
    </div>
  );
}
