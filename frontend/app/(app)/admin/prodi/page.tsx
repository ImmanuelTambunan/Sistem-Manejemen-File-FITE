"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2 } from "lucide-react";
import { api } from "@/lib/api";
import { errMessage } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { TableSkeleton } from "@/components/ui/Skeleton";

interface Prodi {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
}

export default function ProdiManagementPage() {
  const [prodis, setProdis] = useState<Prodi[]>([]);
  const [loading, setLoading] = useState(true);

  const [editTarget, setEditTarget] = useState<Prodi | null>(null);
  const [name, setName] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchProdis = async () => {
    setLoading(true);
    try {
      const res = await api.get<Prodi[]>("/api/v1/users/prodi");
      setProdis(res.data || []);
    } catch (err) {
      toast.error("Gagal memuat program studi", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProdis();
  }, []);

  const openEdit = (p: Prodi) => {
    setEditTarget(p);
    setName(p.name);
    setIsActive(p.is_active);
    setFormError(null);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setFormLoading(true);
    setFormError(null);
    try {
      // API hanya menerima name dan is_active; kode prodi bersifat tetap.
      await api.put(`/api/v1/users/prodi/${editTarget.id}`, { name: name.trim(), is_active: isActive });
      toast.success("Program studi diperbarui", { description: `${editTarget.code} — ${name.trim()}` });
      setEditTarget(null);
      fetchProdis();
    } catch (err) {
      setFormError(errMessage(err, "Gagal memperbarui program studi."));
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Program studi"
        description="Program studi di Fakultas Informatika dan Teknik Elektro. Prodi nonaktif tidak dapat dipilih saat unggah atau impor."
      />

      <section className="surface overflow-hidden">
        {loading ? (
          <TableSkeleton rows={3} cols={3} />
        ) : prodis.length === 0 ? (
          <EmptyState variant="folder" title="Belum ada program studi" description="Data prodi diisi melalui migrasi awal basis data." />
        ) : (
          <ul className="divide-y divide-slate-200">
            {prodis.map((p) => (
              <li key={p.id} className="group flex items-center gap-4 px-5 py-4">
                <span className="flex h-10 w-12 items-center justify-center rounded-md bg-navy-50 font-mono text-sm font-medium text-navy">
                  {p.code}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">Kode {p.code}</p>
                </div>
                {p.is_active ? (
                  <span className="badge bg-emerald-50 text-emerald-700">Aktif</span>
                ) : (
                  <span className="badge bg-slate-100 text-slate-500">Nonaktif</span>
                )}
                <button className="btn-icon" onClick={() => openEdit(p)} aria-label={`Ubah ${p.name}`} title="Ubah">
                  <Edit2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={!!editTarget}
        onClose={() => !formLoading && setEditTarget(null)}
        title="Ubah program studi"
        description={editTarget ? `Kode ${editTarget.code}` : undefined}
        size="sm"
        dismissible={!formLoading}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setEditTarget(null)} disabled={formLoading}>
              Batal
            </button>
            <button type="submit" form="prodi-form" className="btn-primary" disabled={formLoading}>
              {formLoading ? "Menyimpan…" : "Simpan"}
            </button>
          </>
        }
      >
        <form id="prodi-form" onSubmit={handleUpdate} className="space-y-4">
          {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <div>
            <label className="field-label" htmlFor="pr-name">
              Nama program studi
            </label>
            <input id="pr-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 accent-accent-600" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            <span>
              <span className="font-medium text-slate-900">Aktif</span>
              <span className="block text-xs text-slate-500">Prodi nonaktif tidak muncul pada pilihan unggah dan ditolak saat impor CSV.</span>
            </span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
