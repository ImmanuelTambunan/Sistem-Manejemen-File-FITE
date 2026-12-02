"use client";

import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertCircle, Globe2, Info, Lock, UploadCloud, X } from "lucide-react";
import { api, uploadWithProgress } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { errMessage, formatBytes } from "@/lib/format";
import Modal from "@/components/ui/Modal";
import FileIcon from "@/components/ui/FileIcon";

interface Category {
  id: number;
  name: string;
  allowed_roles?: string[];
  allows_custom?: boolean;
}

// Saran cepat untuk kategori "Lainnya"; pengguna tetap bebas mengetik jenis berkas sendiri.
const CUSTOM_SUGGESTIONS = ["Sertifikat", "Surat Tugas", "Laporan Kegiatan", "Notulen Rapat", "Surat Pernyataan"];

interface Prodi {
  id: number;
  name: string;
  code: string;
  is_active?: boolean;
}

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const ALLOWED_EXTS = ["pdf", "docx", "xlsx", "pptx", "zip", "png", "jpg", "jpeg"];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export default function UploadModal({ isOpen, onClose, onSuccess }: UploadModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [prodis, setProdis] = useState<Prodi[]>([]);

  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [customCategory, setCustomCategory] = useState("");
  const customInputRef = useRef<HTMLInputElement>(null);
  const [prodiId, setProdiId] = useState<number | "">("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [description, setDescription] = useState("");
  const [archivedAt, setArchivedAt] = useState("");
  const [subjectUserId, setSubjectUserId] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isPrivileged = user?.role === "super_admin" || user?.role === "baak";
  // Aturan bisnis: arsip mahasiswa wajib publik dan diverifikasi BAAK.
  const isStudent = user?.role === "mahasiswa";

  useEffect(() => {
    if (!isOpen) return;
    setFile(null);
    setTitle("");
    setDescription("");
    setArchivedAt("");
    setSubjectUserId("");
    setCustomCategory("");
    setVisibility(isStudent ? "public" : "private");
    setProdiId(user?.prodi?.id || "");
    setError(null);
    setFieldErrors({});
    setProgress(0);
    setLoaded(0);

    Promise.all([api.get<Category[]>("/api/v1/documents/categories"), api.get<Prodi[]>("/api/v1/users/prodi")])
      .then(([catRes, prodiRes]) => {
        const role = user?.role || "";
        const allowed = (catRes.data || []).filter(
          (c) => !c.allowed_roles || c.allowed_roles.length === 0 || c.allowed_roles.includes(role),
        );
        // Kategori "Lainnya" selalu di urutan terakhir.
        allowed.sort((a, b) => Number(!!a.allows_custom) - Number(!!b.allows_custom));
        setCategories(allowed);
        setCategoryId(allowed[0]?.id ?? "");
        setProdis((prodiRes.data || []).filter((p) => p.is_active !== false));
      })
      .catch(() => toast.error("Gagal memuat kategori dan program studi."));
  }, [isOpen, user, isStudent]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const needsCustom = !!selectedCategory?.allows_custom;

  const pickFile = (f: File) => {
    const ext = f.name.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_EXTS.includes(ext)) {
      setError(`Format .${ext} tidak didukung. Gunakan PDF, DOCX, XLSX, PPTX, ZIP, PNG, atau JPG.`);
      return;
    }
    if (f.size > MAX_FILE_SIZE) {
      setError(`Ukuran berkas ${formatBytes(f.size)} melebihi batas 10 MB.`);
      return;
    }
    setError(null);
    setFile(f);
    if (!title) setTitle(f.name.replace(/\.[^/.]+$/, ""));
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0];
    if (f) pickFile(f);
  };

  const handleClose = () => {
    if (submitting) {
      abortRef.current?.abort();
    }
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const fe: Record<string, string> = {};
    if (!file) fe.file = "Pilih berkas yang akan diunggah.";
    if (!title.trim()) fe.title = "Judul berkas wajib diisi.";
    if (!categoryId) fe.category_id = "Kategori wajib dipilih.";
    if (needsCustom && !customCategory.trim()) fe.custom_category = "Tuliskan jenis berkasnya.";
    if (isPrivileged && !subjectUserId && !prodiId) fe.prodi_id = "Program studi wajib dipilih.";
    setFieldErrors(fe);
    if (Object.keys(fe).length > 0 || !file) return;

    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title.trim());
    fd.append("category_id", String(categoryId));
    if (needsCustom) fd.append("custom_category", customCategory.trim());
    fd.append("visibility", isStudent ? "public" : visibility);
    if (description.trim()) fd.append("description", description.trim());
    if (prodiId) fd.append("prodi_id", String(prodiId));
    if (isPrivileged) {
      if (subjectUserId.trim()) fd.append("subject_user_id", subjectUserId.trim());
      if (archivedAt) fd.append("archived_at", archivedAt);
    }

    setSubmitting(true);
    setProgress(0);
    abortRef.current = new AbortController();
    try {
      const res = await uploadWithProgress("/api/v1/documents", fd, (pct, l) => {
        setProgress(pct);
        setLoaded(l);
      }, abortRef.current.signal);
      toast.success(res.message || "Berkas berhasil diunggah", {
        description: res.data?.verification_status === "pending" ? "Menunggu verifikasi BAAK sebelum tampil publik." : title.trim(),
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      if (err?.aborted) {
        toast.message("Unggahan dibatalkan.");
        return;
      }
      if (err?.errors) {
        const mapped: Record<string, string> = {};
        Object.entries(err.errors as Record<string, string[] | string>).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : v;
        });
        setFieldErrors(mapped);
      }
      const msg = errMessage(err, "Gagal mengunggah berkas.");
      setError(msg);
      toast.error("Unggahan gagal", { description: msg });
    } finally {
      setSubmitting(false);
      abortRef.current = null;
    }
  };

  const fieldError = (k: string) =>
    fieldErrors[k] ? <p className="mt-1 text-xs text-red-600">{fieldErrors[k]}</p> : null;

  return (
    <Modal
      open={isOpen}
      onClose={handleClose}
      title="Unggah berkas"
      description="Simpan dokumen ke arsip digital FITE. Maksimal 10 MB per berkas."
      size="lg"
      dismissible={!submitting}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={handleClose}>
            {submitting ? "Batalkan unggahan" : "Batal"}
          </button>
          <button type="submit" form="upload-form" className="btn-primary" disabled={submitting}>
            <UploadCloud className="h-4 w-4" />
            {submitting ? `Mengunggah ${progress}%` : "Unggah"}
          </button>
        </>
      }
    >
      <form id="upload-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Zona berkas */}
        {file ? (
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-center gap-3">
              <FileIcon ext={file.name.split(".").pop() || ""} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
                <p className="data-mono">
                  {submitting ? `${formatBytes(loaded)} / ${formatBytes(file.size)}` : formatBytes(file.size)}
                </p>
              </div>
              {!submitting && (
                <button type="button" className="btn-icon" onClick={() => setFile(null)} aria-label="Ganti berkas">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {submitting && (
              <div className="mt-3">
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-accent-600 transition-[width] duration-150 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="mt-1.5 flex justify-between text-xs text-slate-500">
                  <span>{progress < 100 ? "Mengirim ke server…" : "Memproses dan memindai berkas…"}</span>
                  <span className="font-mono">{progress}%</span>
                </p>
              </div>
            )}
          </div>
        ) : (
          <div>
            <button
              type="button"
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={() => setDragActive(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex w-full flex-col items-center rounded-lg border border-dashed px-4 py-8 text-center transition-colors ${
                dragActive
                  ? "border-accent-500 bg-accent-50"
                  : fieldErrors.file
                    ? "border-red-300 bg-red-50/40"
                    : "border-slate-300 hover:border-accent-400 hover:bg-slate-50"
              }`}
            >
              <UploadCloud className="h-7 w-7 text-accent-600" />
              <span className="mt-2 text-sm font-medium text-slate-800">Tarik berkas ke sini atau klik untuk memilih</span>
              <span className="mt-1 font-mono text-xs text-slate-500">PDF · DOCX · XLSX · PPTX · ZIP · PNG · JPG — maks. 10 MB</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept={ALLOWED_EXTS.map((e) => "." + e).join(",")}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) pickFile(f);
                e.target.value = "";
              }}
            />
            {fieldError("file")}
          </div>
        )}

        <fieldset disabled={submitting} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="up-title">
              Judul berkas
            </label>
            <input id="up-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />
            {fieldError("title")}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="up-cat">
                Kategori
              </label>
              <select
                id="up-cat"
                className="select"
                value={categoryId}
                onChange={(e) => {
                  const id = e.target.value ? Number(e.target.value) : "";
                  setCategoryId(id);
                  if (categories.find((c) => c.id === id)?.allows_custom) {
                    setTimeout(() => customInputRef.current?.focus(), 50);
                  }
                }}
              >
                {categories.length === 0 && <option value="">Tidak ada kategori untuk peran Anda</option>}
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.allows_custom ? `${c.name} (ketik sendiri)` : c.name}
                  </option>
                ))}
              </select>
              {fieldError("category_id")}
            </div>

            {(!user?.prodi?.id || isPrivileged) && (
              <div>
                <label className="field-label" htmlFor="up-prodi">
                  Program studi
                </label>
                <select
                  id="up-prodi"
                  className="select"
                  value={prodiId}
                  onChange={(e) => setProdiId(e.target.value ? Number(e.target.value) : "")}
                >
                  <option value="">{subjectUserId ? "Ikuti prodi pemilik" : "Pilih program studi"}</option>
                  {prodis.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
                {fieldError("prodi_id")}
              </div>
            )}
          </div>

          {needsCustom && (
            <div className="animate-fade-in rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="field-label" htmlFor="up-custom">
                Jenis berkas
              </label>
              <input
                id="up-custom"
                ref={customInputRef}
                className="input"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                maxLength={100}
                placeholder="mis. Sertifikat Lomba, Surat Tugas"
              />
              {fieldError("custom_category") || (
                <p className="mt-1 text-xs text-slate-500">Ketik sendiri atau pilih salah satu saran di bawah.</p>
              )}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {CUSTOM_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setCustomCategory(sug)}
                    className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                      customCategory.trim() === sug
                        ? "border-accent-500 bg-accent-50 font-medium text-accent-800"
                        : "border-slate-300 bg-white text-slate-600 hover:border-accent-400 hover:text-accent-700"
                    }`}
                  >
                    {sug}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Visibilitas */}
          <div>
            <span className="field-label">Visibilitas</span>
            {isStudent ? (
              <div className="flex items-start gap-3 rounded-lg border border-accent-200 bg-accent-50 px-3.5 py-3">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-700" />
                <div className="text-sm">
                  <p className="font-medium text-accent-900">Publik (Menunggu Verifikasi BAAK)</p>
                  <p className="mt-0.5 text-accent-800/80">
                    Berkas mahasiswa otomatis diajukan sebagai arsip publik. Selama menunggu verifikasi, berkas hanya
                    terlihat oleh Anda, BAAK, dan Super Admin.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
                {(
                  [
                    { v: "private", icon: Lock, label: "Privat", hint: "Hanya sesuai hak akses peran." },
                    { v: "public", icon: Globe2, label: "Publik", hint: "Tampil di Explorer Publik setelah disetujui BAAK." },
                  ] as const
                ).map((o) => (
                  <label
                    key={o.v}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-3 transition-colors ${
                      visibility === o.v ? "border-accent-500 bg-accent-50/60" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      className="mt-1 accent-accent-600"
                      checked={visibility === o.v}
                      onChange={() => setVisibility(o.v)}
                    />
                    <span className="text-sm">
                      <span className="flex items-center gap-1.5 font-medium text-slate-900">
                        <o.icon className="h-3.5 w-3.5" /> {o.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">{o.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="field-label" htmlFor="up-desc">
              Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="up-desc"
              className="input min-h-[72px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </div>

          {isPrivileged && (
            <div className="grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="up-subject">
                  ID pengguna subjek <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="up-subject"
                  inputMode="numeric"
                  className="input font-mono"
                  value={subjectUserId}
                  onChange={(e) => setSubjectUserId(e.target.value.replace(/\D/g, ""))}
                  placeholder="mis. 12"
                />
                {fieldError("subject_user_id") || (
                  <p className="mt-1 text-xs text-slate-500">Arsipkan atas nama mahasiswa, dosen, atau kaprodi.</p>
                )}
              </div>
              <div>
                <label className="field-label" htmlFor="up-archived">
                  Tanggal arsip <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="up-archived"
                  type="date"
                  className="input font-mono"
                  value={archivedAt}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setArchivedAt(e.target.value)}
                />
                {fieldError("archived_at")}
              </div>
            </div>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
