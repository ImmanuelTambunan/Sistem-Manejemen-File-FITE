"use client";

import React, { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, UploadCloud, X } from "lucide-react";
import { api, uploadWithProgress } from "@/lib/api";
import { errMessage, formatBytes, saveBlob } from "@/lib/format";
import Modal from "@/components/ui/Modal";

interface ImportSkipped {
  row: number;
  nim_nip: string;
  email: string;
  reason: string;
}

interface ImportResult {
  total_rows: number;
  imported: number;
  failed: number;
  skipped: ImportSkipped[];
}

const TEMPLATE_FALLBACK =
  "nim_nip,name,email,role_key,prodi_code\n" +
  "11S22001,Contoh Mahasiswa,contoh.mahasiswa@del.ac.id,mahasiswa,IF\n" +
  "198701012015041001,Contoh Dosen,contoh.dosen@del.ac.id,dosen,SI\n";

export default function ImportUsersModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFile(null);
      setResult(null);
      setError(null);
      setProgress(0);
    }
  }, [open]);

  const pick = (f: File) => {
    if (!f.name.toLowerCase().endsWith(".csv")) {
      setError("Berkas harus berformat .csv. Dari Excel, pilih Simpan Sebagai → CSV.");
      return;
    }
    if (f.size > 900 * 1024) {
      setError("Ukuran CSV maksimal ±900 KB (sekitar 1.000 baris).");
      return;
    }
    setError(null);
    setFile(f);
  };

  const downloadTemplate = async () => {
    try {
      const blob = await api.downloadBlob("/api/v1/admin/users/import/template");
      saveBlob(blob, "template-import-pengguna.csv");
    } catch {
      saveBlob(new Blob([TEMPLATE_FALLBACK], { type: "text/csv" }), "template-import-pengguna.csv");
    }
    toast.success("Template CSV diunduh");
  };

  const submit = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setSubmitting(true);
    setError(null);
    try {
      const res = await uploadWithProgress<ImportResult>("/api/v1/admin/users/import", fd, (p) => setProgress(p));
      setResult(res.data);
      if (res.data.imported > 0) onImported();
      if (res.data.failed === 0) toast.success(`${res.data.imported} akun berhasil dibuat`);
      else
        toast.warning(`Impor selesai: ${res.data.imported} berhasil, ${res.data.failed} dilewati`, {
          description: "Lihat rincian baris yang dilewati.",
        });
    } catch (err) {
      const msg = errMessage(err, "Impor gagal.");
      setError(msg);
      toast.error("Impor CSV gagal", { description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Impor pengguna dari CSV"
      description="Buat banyak akun sekaligus. Setiap akun wajib mengganti sandi saat login pertama."
      size="lg"
      dismissible={!submitting}
      footer={
        result ? (
          <>
            <button className="btn-secondary" onClick={() => { setResult(null); setFile(null); }}>
              Impor berkas lain
            </button>
            <button className="btn-primary" onClick={onClose}>
              Selesai
            </button>
          </>
        ) : (
          <>
            <button className="btn-secondary" onClick={onClose} disabled={submitting}>
              Batal
            </button>
            <button className="btn-primary" onClick={submit} disabled={!file || submitting}>
              <UploadCloud className="h-4 w-4" />
              {submitting ? (progress < 100 ? `Mengunggah ${progress}%` : "Membuat akun…") : "Impor pengguna"}
            </button>
          </>
        )
      }
    >
      {result ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200">
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500">Total baris</p>
              <p className="mt-1 font-mono text-xl font-medium text-navy">{result.total_rows}</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500">Berhasil</p>
              <p className="mt-1 font-mono text-xl font-medium text-emerald-600">{result.imported}</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-slate-500">Gagal / dilewati</p>
              <p className={`mt-1 font-mono text-xl font-medium ${result.failed ? "text-red-600" : "text-slate-400"}`}>
                {result.failed}
              </p>
            </div>
          </div>

          {result.skipped.length > 0 ? (
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Baris yang dilewati
              </p>
              <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">Baris</th>
                      <th className="px-3 py-2 font-medium">NIM/NIP</th>
                      <th className="px-3 py-2 font-medium">Email</th>
                      <th className="px-3 py-2 font-medium">Alasan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.skipped.map((s) => (
                      <tr key={`${s.row}-${s.email}`}>
                        <td className="px-3 py-2 font-mono text-xs">{s.row}</td>
                        <td className="px-3 py-2 font-mono text-xs">{s.nim_nip || "-"}</td>
                        <td className="max-w-[160px] truncate px-3 py-2 text-xs">{s.email || "-"}</td>
                        <td className="px-3 py-2 text-xs text-red-700">{s.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Semua baris berhasil diimpor.
            </p>
          )}
          <p className="text-xs text-slate-500">
            Sandi awal setiap akun: <span className="font-mono text-slate-700">Del@&lt;nim_nip&gt;</span> (contoh{" "}
            <span className="font-mono text-slate-700">Del@11S22001</span>). Sampaikan ke pengguna; sistem akan memaksa
            penggantian sandi saat login pertama.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p className="font-medium text-slate-800">Format kolom</p>
              <p className="mt-0.5 font-mono text-xs text-slate-600">nim_nip, name, email, role_key, prodi_code</p>
              <p className="mt-1 text-xs text-slate-500">
                role_key: mahasiswa, dosen, kaprodi, baak, dekan · prodi_code: IF, SI, TE (wajib untuk mahasiswa/dosen/kaprodi)
              </p>
            </div>
            <button type="button" onClick={downloadTemplate} className="btn-secondary btn-sm shrink-0">
              <Download className="h-3.5 w-3.5" /> Unduh template CSV
            </button>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          {file ? (
            <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
              <FileSpreadsheet className="h-8 w-8 text-emerald-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{file.name}</p>
                <p className="data-mono">{formatBytes(file.size)}</p>
              </div>
              {!submitting && (
                <button className="btn-icon" onClick={() => setFile(null)} aria-label="Hapus berkas">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) pick(f);
              }}
              className={`flex w-full flex-col items-center rounded-lg border border-dashed px-4 py-8 transition-colors ${
                dragActive ? "border-accent-500 bg-accent-50" : "border-slate-300 hover:border-accent-400 hover:bg-slate-50"
              }`}
            >
              <FileSpreadsheet className="h-7 w-7 text-accent-600" />
              <span className="mt-2 text-sm font-medium text-slate-800">Pilih atau tarik berkas .csv</span>
              <span className="mt-1 text-xs text-slate-500">Pemisah koma atau titik koma (Excel) didukung · maks. 1.000 baris</span>
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) pick(f);
              e.target.value = "";
            }}
          />
          {submitting && (
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full bg-accent-600 transition-[width] ${progress >= 100 ? "animate-pulse" : ""}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
