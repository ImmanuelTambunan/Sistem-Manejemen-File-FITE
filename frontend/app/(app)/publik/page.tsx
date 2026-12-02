"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, Link2, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useDebounce } from "@/lib/hooks";
import { errMessage, formatDate, formatSize, ROLE_LABEL, saveBlob } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import FileIcon from "@/components/ui/FileIcon";
import Pagination from "@/components/ui/Pagination";
import { ListSkeleton } from "@/components/ui/Skeleton";

interface Category {
  id: number;
  name: string;
}

interface PublicDocument {
  id: number;
  title: string;
  description?: string | null;
  original_name: string;
  extension: string;
  size_kb: number;
  category: { id: number; name: string };
  category_label?: string;
  prodi?: { id: number; name: string; code: string } | null;
  uploader: { name: string; role: string };
  owner?: { name: string; role: string; nim?: string | null; nip?: string | null };
  created_at: string;
  links: { self: string; download: string };
}

const PER_PAGE = 20;
const PRODI = [
  { code: "", label: "Semua" },
  { code: "IF", label: "Informatika" },
  { code: "SI", label: "Sistem Informasi" },
  { code: "TE", label: "Teknik Elektro" },
];

export default function PublicExplorerPage() {
  const [documents, setDocuments] = useState<PublicDocument[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);

  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q.trim(), 300);
  const [prodi, setProdi] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [extension, setExtension] = useState("");

  useEffect(() => {
    api
      .get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => setPage(1), [debouncedQ, prodi, categoryId, extension]);

  const fetchPublicDocs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ) params.append("q", debouncedQ);
      if (prodi) params.append("prodi", prodi);
      if (categoryId) params.append("category_id", categoryId);
      if (extension) params.append("extension", extension);
      params.append("page", String(page));
      params.append("per_page", String(PER_PAGE));
      const res = await api.get<PublicDocument[]>(`/api/v1/documents/public?${params.toString()}`);
      setDocuments(res.data || []);
      setTotal(res.meta?.total ?? res.data?.length ?? 0);
      setTotalPages(res.meta?.total_pages ?? res.meta?.last_page ?? 1);
    } catch (err) {
      toast.error("Gagal memuat explorer publik", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, prodi, categoryId, extension, page]);

  useEffect(() => {
    fetchPublicDocs();
  }, [fetchPublicDocs]);

  const handleDownload = async (doc: PublicDocument) => {
    const id = toast.loading(`Mengunduh ${doc.original_name}…`);
    try {
      const blob = await api.downloadBlob(doc.links.download);
      saveBlob(blob, doc.original_name || `${doc.title}.${doc.extension}`);
      toast.success("Unduhan dimulai", { id });
    } catch (err) {
      toast.error("Gagal mengunduh berkas", { id, description: errMessage(err) });
    }
  };

  const copyLink = async (doc: PublicDocument) => {
    const url = `${window.location.origin}/berkas/${doc.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Tautan disalin", { description: url });
    } catch {
      toast.error("Tidak dapat menyalin tautan dari peramban ini.");
    }
  };

  const hasFilter = !!(debouncedQ || prodi || categoryId || extension);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Katalog terverifikasi"
        title="Explorer Publik"
        description="Arsip fakultas yang telah diverifikasi BAAK dan terbuka bagi seluruh sivitas FITE."
      />

      <div className="space-y-3">
        <div className="flex flex-col gap-2 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari skripsi, laporan, panduan…"
              className="input pl-9"
              aria-label="Cari berkas publik"
            />
          </div>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="select md:w-56" aria-label="Kategori">
            <option value="">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select value={extension} onChange={(e) => setExtension(e.target.value)} className="select md:w-40" aria-label="Jenis berkas">
            <option value="">Semua jenis</option>
            {["pdf", "docx", "xlsx", "pptx", "zip", "png", "jpg"].map((x) => (
              <option key={x} value={x}>
                {x.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Program studi">
          {PRODI.map((p) => (
            <button
              key={p.code}
              role="tab"
              aria-selected={prodi === p.code}
              onClick={() => setProdi(p.code)}
              className={`rounded-full border px-3 py-1 text-sm transition-colors ${
                prodi === p.code
                  ? "border-navy bg-navy text-white"
                  : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <section className="surface overflow-hidden">
        {loading ? (
          <ListSkeleton rows={8} />
        ) : documents.length === 0 ? (
          hasFilter ? (
            <EmptyState
              variant="search"
              title="Tidak ditemukan"
              description="Tidak ada arsip publik yang cocok dengan pencarian Anda."
              action={
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setQ("");
                    setProdi("");
                    setCategoryId("");
                    setExtension("");
                  }}
                >
                  <X className="h-4 w-4" /> Hapus filter
                </button>
              }
            />
          ) : (
            <EmptyState
              variant="folder"
              title="Katalog publik masih kosong"
              description="Berkas akan muncul di sini setelah pengajuan publik disetujui BAAK."
              action={
                <Link href="/berkas" className="btn-primary">
                  Ajukan berkas publik
                </Link>
              }
            />
          )
        ) : (
          <ul className="divide-y divide-slate-200">
            {documents.map((doc) => (
              <li key={doc.id} className="group flex items-start gap-3 px-4 py-4 transition-colors hover:bg-slate-50 sm:px-5">
                <FileIcon ext={doc.extension} />
                <div className="min-w-0 flex-1">
                  <Link href={`/berkas/${doc.id}`} className="font-medium leading-snug text-slate-900 hover:text-accent-700">
                    {doc.title}
                  </Link>
                  {doc.description && <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{doc.description}</p>}
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    <span>{doc.category_label || doc.category?.name}</span>
                    {doc.prodi?.code && (
                      <>
                        <span className="mx-1.5" aria-hidden>·</span>
                        <span className="font-mono">{doc.prodi.code}</span>
                      </>
                    )}
                    <span className="mx-1.5" aria-hidden>·</span>
                    <span>
                      {doc.owner?.name || doc.uploader?.name}
                      <span className="text-slate-400"> ({ROLE_LABEL[doc.owner?.role || doc.uploader?.role] || "-"})</span>
                    </span>
                    <span className="mx-1.5" aria-hidden>·</span>
                    <span className="font-mono">{formatDate(doc.created_at)}</span>
                    <span className="mx-1.5" aria-hidden>·</span>
                    <span className="font-mono">{formatSize(doc.size_kb)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button onClick={() => copyLink(doc)} className="btn-icon" title="Salin tautan" aria-label="Salin tautan">
                    <Link2 className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDownload(doc)} className="btn-secondary btn-sm" aria-label="Unduh">
                    <Download className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> <span className="hidden sm:inline">Unduh</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {!loading && (
          <Pagination page={page} totalPages={totalPages} total={total} shown={documents.length} onChange={setPage} noun="arsip" />
        )}
      </section>
    </div>
  );
}
