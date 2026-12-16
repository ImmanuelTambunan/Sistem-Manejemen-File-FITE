"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Globe,
  Search,
  Download,
  Calendar,
  Building,
  FileText,
  Filter,
  ExternalLink,
  FolderOpen,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FileTypeIcon,
  PageHeader,
  buttonClass,
  cn,
  formatDate,
  formatSizeKB,
  useDebounce,
} from "@/components/ui";

interface Category {
  id: number;
  name: string;
}

interface PublicDocument {
  id: number;
  title: string;
  description?: string;
  original_name: string;
  extension: string;
  mime_type: string;
  size_kb: number;
  category: { id: number; name: string };
  prodi?: { id: number; name: string; code: string };
  uploader: { name: string; role: string };
  created_at: string;
  links: { self: string; download: string };
}

export default function PublicExplorerPage() {
  const toast = useToast();
  const [documents, setDocuments] = useState<PublicDocument[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q);
  const [prodi, setProdi] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [extension, setExtension] = useState("");

  const fetchPublicDocs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.append("q", debouncedQ.trim());
      if (prodi) params.append("prodi", prodi);
      if (categoryId) params.append("category_id", categoryId);
      if (extension) params.append("extension", extension);
      params.append("limit", "50");

      const res = await api.get<PublicDocument[]>(
        `/api/v1/documents/public?${params.toString()}`
      );
      setDocuments(res.data || []);
    } catch (err) {
      console.error("Gagal memuat berkas publik:", err);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, prodi, categoryId, extension]);

  useEffect(() => {
    fetchPublicDocs();
  }, [fetchPublicDocs]);

  // Kategori cukup dimuat sekali, tidak perlu setiap filter berubah
  useEffect(() => {
    api.get<Category[]>("/api/v1/documents/categories")
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  const handleDownload = async (doc: PublicDocument) => {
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

  const hasFilter = !!(debouncedQ || prodi || categoryId || extension);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          <Badge tone="sky" icon={<Globe className="h-3 w-3" />}>
            Katalog terverifikasi
          </Badge>
        }
        title="Explorer Publik"
        description="Dokumen resmi, pedoman akademik, dan modul perkuliahan yang telah disetujui untuk dibuka bagi seluruh sivitas akademika."
      />

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari berdasarkan judul atau kata kunci..."
              className="form-control py-2 pl-10"
            />
          </div>
          <select value={prodi} onChange={(e) => setProdi(e.target.value)} className="form-control py-2" aria-label="Program studi">
            <option value="">Semua program studi</option>
            <option value="IF">Informatika (IF)</option>
            <option value="SI">Sistem Informasi (SI)</option>
            <option value="TE">Teknik Elektro (TE)</option>
          </select>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="form-control py-2" aria-label="Kategori">
            <option value="">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading && documents.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl bg-white shadow-card" />
          ))}
        </div>
      ) : documents.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title={hasFilter ? "Tidak ada berkas yang cocok" : "Belum ada berkas publik"}
            description={
              hasFilter
                ? "Coba ubah kata kunci atau filter pencarian."
                : "Berkas akan muncul di sini setelah pengajuan publikasinya disetujui BAAK."
            }
          />
        </Card>
      ) : (
        <>
          <p className="text-xs text-slate-500">
            {documents.length.toLocaleString("id-ID")} berkas publik{hasFilter ? " sesuai pencarian" : ""}
          </p>
          <div className={cn("grid grid-cols-1 gap-4 transition-opacity md:grid-cols-2 xl:grid-cols-3", loading && "opacity-60")}>
            {documents.map((doc) => (
              <Card key={doc.id} className="group flex flex-col p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start gap-3.5">
                  <FileTypeIcon ext={doc.extension} />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/berkas/${doc.id}`}
                      className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 group-hover:text-primary-700"
                    >
                      {doc.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatSizeKB(doc.size_kb)} · {formatDate(doc.created_at)}
                    </p>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-xs leading-relaxed text-slate-500">
                  {doc.description || "Tidak ada deskripsi."}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge tone="slate">{doc.category?.name || "Umum"}</Badge>
                  {doc.prodi && <Badge tone="primary">{doc.prodi.code}</Badge>}
                </div>

                <div className="flex-1" />
                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                  <Button size="sm" className="flex-1" onClick={() => handleDownload(doc)}>
                    <Download className="h-3.5 w-3.5" />
                    Unduh
                  </Button>
                  <Link href={`/berkas/${doc.id}`} className={buttonClass("secondary", "sm")}>
                    Detail
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
