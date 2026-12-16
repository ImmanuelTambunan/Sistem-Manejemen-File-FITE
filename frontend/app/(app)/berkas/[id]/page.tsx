"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  Trash2,
  Pencil,
  Globe,
  Lock,
  Clock,
  XCircle,
  ShieldCheck,
  AlertTriangle,
  FileQuestion,
  Info,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/lib/toast";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DocumentStateBadges,
  EmptyState,
  FileTypeIcon,
  LoadingState,
  Modal,
  ModalIcon,
  buttonClass,
  formatDate,
  formatSizeKB,
} from "@/components/ui";

interface DocumentDetail {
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
  archived_at?: string;
  created_at: string;
  links: { self: string; download: string };
}

interface Category {
  id: number;
  name: string;
}

const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin",
  dekan: "Dekan",
  baak: "BAAK",
  kaprodi: "Kaprodi",
  dosen: "Dosen",
  mahasiswa: "Mahasiswa",
};

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 text-sm">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-slate-800">{children}</dd>
    </div>
  );
}

function Person({ p }: { p: DocumentDetail["uploader"] }) {
  const initials = p.name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700">
        {initials}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-800">{p.name}</p>
        <p className="truncate text-xs text-slate-500">
          {ROLE_LABEL[p.role] || p.role}
          {p.nim ? ` · ${p.nim}` : p.nip ? ` · NIP ${p.nip}` : ""}
        </p>
      </div>
    </div>
  );
}

export default function DocumentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const docId = params.id as string;

  const [doc, setDoc] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit Metadata State
  const [editOpen, setEditOpen] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategoryId, setEditCategoryId] = useState<number | "">("");
  const [updating, setUpdating] = useState(false);

  // Visibility Change State
  const [visChanging, setVisChanging] = useState(false);
  const [confirmPublicOpen, setConfirmPublicOpen] = useState(false);

  // Delete State
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [forceDelete, setForceDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchDocument = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<DocumentDetail>(`/api/v1/documents/${docId}`);
      setDoc(res.data);
      setEditTitle(res.data.title);
      setEditDesc(res.data.description || "");
      setEditCategoryId(res.data.category.id);
    } catch (err: any) {
      console.error("Gagal memuat dokumen:", err);
      setError(err.message || "Berkas tidak ditemukan atau Anda tidak memiliki hak akses.");
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => {
    fetchDocument();
    api.get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, [fetchDocument]);

  const handleDownload = async () => {
    if (!doc) return;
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

  const changeVisibility = async (nextVis: "public" | "private") => {
    if (!doc) return;
    setVisChanging(true);
    try {
      await api.patch(`/api/v1/documents/${doc.id}/visibility`, { visibility: nextVis });
      toast.success(
        nextVis === "public" ? "Diajukan untuk publikasi" : "Berkas dijadikan privat",
        nextVis === "public" ? "Berkas akan tampil di Explorer Publik setelah disetujui BAAK." : undefined
      );
      setConfirmPublicOpen(false);
      fetchDocument();
    } catch (err: any) {
      toast.error("Gagal mengubah visibilitas", err.message || "Akses ditolak.");
    } finally {
      setVisChanging(false);
    }
  };

  const handleToggleVisibility = () => {
    if (!doc) return;
    if (doc.visibility === "public") {
      changeVisibility("private");
    } else {
      // Publik memerlukan verifikasi ulang: minta konfirmasi lewat modal
      setConfirmPublicOpen(true);
    }
  };

  const handleUpdateMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc || !editTitle.trim() || !editCategoryId) return;

    setUpdating(true);
    try {
      await api.patch(`/api/v1/documents/${doc.id}`, {
        title: editTitle.trim(),
        description: editDesc.trim(),
        category_id: Number(editCategoryId),
      });
      toast.success("Data berkas diperbarui");
      setEditOpen(false);
      fetchDocument();
    } catch (err: any) {
      toast.error("Gagal memperbarui data", err.message || "Terjadi kesalahan.");
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!doc) return;
    setDeleting(true);
    try {
      const url = forceDelete
        ? `/api/v1/documents/${doc.id}?force=true`
        : `/api/v1/documents/${doc.id}`;
      await api.delete(url);
      toast.success("Berkas dihapus");
      router.push("/berkas");
    } catch (err: any) {
      toast.error("Gagal menghapus berkas", err.message || "Akses ditolak.");
      setDeleting(false);
    }
  };

  if (loading && !doc) {
    return <LoadingState label="Memuat rincian berkas..." />;
  }

  if (error || !doc) {
    return (
      <Card className="mx-auto mt-6 max-w-xl">
        <EmptyState
          icon={<FileQuestion className="h-6 w-6" />}
          title="Berkas tidak ditemukan"
          description={error || undefined}
          action={
            <Link href="/berkas" className={buttonClass("primary", "sm")}>
              <ArrowLeft className="h-4 w-4" />
              Kembali ke File Explorer
            </Link>
          }
        />
      </Card>
    );
  }

  const canEdit =
    user?.id === doc.uploader.id ||
    user?.role === "super_admin" ||
    user?.role === "baak";

  const canDelete =
    user?.id === doc.uploader.id ||
    user?.role === "super_admin";

  const actionsCard = (
    <Card className="space-y-2 p-4">
      <Button size="lg" className="w-full" onClick={handleDownload}>
        <Download className="h-4 w-4" />
        Unduh Berkas
        <span className="font-normal text-primary-200">· {formatSizeKB(doc.size_kb)}</span>
      </Button>
      {canEdit && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            <Pencil className="h-4 w-4" />
            Ubah Data
          </Button>
          <Button variant="secondary" onClick={handleToggleVisibility} loading={visChanging}>
            {!visChanging && (doc.visibility === "public" ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />)}
            {doc.visibility === "public" ? "Jadikan Privat" : "Ajukan Publik"}
          </Button>
        </div>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          className="w-full text-red-600 hover:bg-red-50 hover:text-red-700"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="h-4 w-4" />
          Hapus Berkas
        </Button>
      )}
    </Card>
  );

  return (
    <div className="space-y-6">
      <Link
        href="/berkas"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Kembali ke File Explorer
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Kolom utama */}
        <div className="min-w-0 space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <FileTypeIcon ext={doc.extension} size="lg" />
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone="primary">{doc.category.name}</Badge>
                  <DocumentStateBadges visibility={doc.visibility} status={doc.verification_status} />
                </div>
                <h1 className="text-xl font-bold leading-snug tracking-tight text-slate-900 sm:text-2xl">{doc.title}</h1>
                <p className="mt-1 break-all font-mono text-xs text-slate-400">{doc.original_name}</p>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-5">
              <h2 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">Deskripsi</h2>
              {doc.description ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{doc.description}</p>
              ) : (
                <p className="text-sm italic text-slate-400">Tidak ada deskripsi.</p>
              )}
            </div>
          </Card>

          <div className="lg:hidden">{actionsCard}</div>

          {/* Pemberitahuan status verifikasi */}
          {doc.visibility === "public" && doc.verification_status === "pending" && (
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <h4 className="text-sm font-semibold text-amber-900">Menunggu verifikasi BAAK</h4>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                  Berkas ini diajukan sebagai <strong>Publik</strong>. Sebelum disetujui, berkas hanya terlihat oleh pihak
                  internal yang berwenang.
                </p>
              </div>
            </div>
          )}
          {doc.verification_status === "rejected" && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <div>
                <h4 className="text-sm font-semibold text-red-900">Pengajuan publikasi ditolak</h4>
                <p className="mt-0.5 text-xs leading-relaxed text-red-800">
                  Lihat alasan penolakan di halaman Notifikasi, perbaiki berkas, lalu ajukan kembali.
                </p>
              </div>
            </div>
          )}

          <Card>
            <CardHeader title="Kepemilikan" description="Pihak yang mengunggah dan memiliki berkas ini" />
            <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-400">Pengunggah</p>
                <Person p={doc.uploader} />
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold text-slate-400">Pemilik berkas</p>
                <Person p={doc.owner} />
              </div>
            </div>
          </Card>

          <div className="flex items-start gap-3 rounded-2xl border border-primary-100 bg-primary-50/60 p-4 sm:p-5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
            <div>
              <h4 className="text-sm font-semibold text-primary-950">Kebijakan retensi 8 tahun</h4>
              <p className="mt-1 text-xs leading-relaxed text-primary-900/80">
                Berkas disimpan selama 8 tahun kalender. Setelah itu berkas ditandai kedaluwarsa dan dihapus permanen dari
                Cloud Storage setelah 90 hari masa tenggang pemulihan.
              </p>
            </div>
          </div>
        </div>

        {/* Kolom samping */}
        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="hidden lg:block">{actionsCard}</div>

          <Card>
            <CardHeader title="Informasi Berkas" />
            <dl className="divide-y divide-slate-100 px-5">
              <InfoRow label="ID Dokumen">
                <span className="font-mono">#{doc.id}</span>
              </InfoRow>
              <InfoRow label="Format">
                <span className="uppercase">{doc.extension}</span>
              </InfoRow>
              <InfoRow label="Ukuran">{formatSizeKB(doc.size_kb)}</InfoRow>
              <InfoRow label="Kategori">{doc.category.name}</InfoRow>
              <InfoRow label="Program Studi">
                {doc.prodi ? `${doc.prodi.name} (${doc.prodi.code})` : "Fakultas / Umum"}
              </InfoRow>
              <InfoRow label="Diunggah">{formatDate(doc.created_at, true)}</InfoRow>
              {doc.archived_at && <InfoRow label="Diarsipkan">{formatDate(doc.archived_at, true)}</InfoRow>}
              <InfoRow label="Tipe MIME">
                <span className="break-all font-mono text-xs text-slate-600">{doc.mime_type}</span>
              </InfoRow>
            </dl>
          </Card>
        </aside>
      </div>

      {/* Modal: ubah data */}
      <Modal
        open={editOpen}
        onClose={() => !updating && setEditOpen(false)}
        title="Ubah Data Berkas"
        description="Perbarui judul, kategori, dan deskripsi berkas."
        size="lg"
      >
        <form id="edit-doc-form" onSubmit={handleUpdateMetadata} className="space-y-4">
          <div>
            <label className="form-label">
              Judul berkas <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="form-control"
              required
            />
          </div>
          <div>
            <label className="form-label">
              Kategori <span className="text-red-500">*</span>
            </label>
            <select
              value={editCategoryId}
              onChange={(e) => setEditCategoryId(Number(e.target.value))}
              className="form-control"
              required
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Deskripsi</label>
            <textarea rows={4} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="form-control" />
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)} disabled={updating}>
              Batal
            </Button>
            <Button type="submit" loading={updating}>
              {updating ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: konfirmasi ajukan publik */}
      <Modal
        open={confirmPublicOpen}
        onClose={() => !visChanging && setConfirmPublicOpen(false)}
        icon={
          <ModalIcon tone="primary">
            <Globe className="h-5 w-5" />
          </ModalIcon>
        }
        title="Ajukan sebagai berkas publik?"
        description="Berkas publik perlu diverifikasi BAAK atau Super Admin sebelum tampil di Explorer Publik. Selama menunggu, berkas tetap hanya terlihat oleh pihak internal."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmPublicOpen(false)} disabled={visChanging}>
              Batal
            </Button>
            <Button onClick={() => changeVisibility("public")} loading={visChanging}>
              Ajukan Publikasi
            </Button>
          </>
        }
      />

      {/* Modal: hapus */}
      <Modal
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        icon={
          <ModalIcon tone="red">
            <AlertTriangle className="h-5 w-5" />
          </ModalIcon>
        }
        title="Hapus berkas?"
        description={
          <>
            Berkas <strong className="text-slate-800">{doc.title}</strong> akan dipindahkan ke masa tenggang 90 hari
            sebelum dihapus permanen.
          </>
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Batal
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              {deleting ? "Menghapus..." : forceDelete ? "Hapus Permanen" : "Hapus Berkas"}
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
                Berkas langsung dihapus dari Cloud Storage dan database. Tindakan ini tidak dapat dibatalkan.
              </span>
            </span>
          </label>
        ) : null}
      </Modal>
    </div>
  );
}
