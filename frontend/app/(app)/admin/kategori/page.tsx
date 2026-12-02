"use client";

import React, { useState, useEffect } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { errMessage } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";

interface Category {
  id: number;
  name: string;
  allowed_roles: string[];
  is_operational: boolean;
  allows_custom?: boolean;
}

const ALL_ROLES = [
  { key: "super_admin", label: "Super Admin" },
  { key: "dekan", label: "Dekan" },
  { key: "baak", label: "BAAK" },
  { key: "kaprodi", label: "Kaprodi" },
  { key: "dosen", label: "Dosen" },
  { key: "mahasiswa", label: "Mahasiswa" },
];

export default function CategoryManagementPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [allowedRoles, setAllowedRoles] = useState<string[]>([]);
  const [isOperational, setIsOperational] = useState(false);
  const [allowsCustom, setAllowsCustom] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await api.get<Category[]>("/api/v1/documents/categories");
      setCategories(res.data || []);
    } catch (err) {
      toast.error("Gagal memuat kategori", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setName("");
    setAllowedRoles(["mahasiswa", "dosen", "kaprodi", "baak", "dekan", "super_admin"]);
    setIsOperational(false);
    setAllowsCustom(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (c: Category) => {
    setEditingId(c.id);
    setName(c.name);
    setAllowedRoles(c.allowed_roles || []);
    setIsOperational(c.is_operational || false);
    setAllowsCustom(c.allows_custom || false);
    setFormError(null);
    setModalOpen(true);
  };

  const toggleRole = (roleKey: string) => {
    setAllowedRoles((prev) =>
      prev.includes(roleKey) ? prev.filter((r) => r !== roleKey) : [...prev, roleKey]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Nama kategori wajib diisi.");
      return;
    }
    if (allowedRoles.length === 0) {
      setFormError("Pilih minimal satu peran yang diizinkan mengunggah kategori ini.");
      return;
    }

    setFormLoading(true);
    setFormError(null);
    try {
      const body = {
        name: name.trim(),
        allowed_roles: allowedRoles,
        is_operational: isOperational,
        allows_custom: allowsCustom,
      };

      if (editingId) {
        await api.put(`/api/v1/documents/categories/${editingId}`, body);
      } else {
        await api.post("/api/v1/documents/categories", body);
      }

      toast.success(editingId ? "Kategori diperbarui" : "Kategori ditambahkan");
      setModalOpen(false);
      fetchCategories();
    } catch (err: any) {
      setFormError(err.message || "Gagal menyimpan kategori.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/v1/documents/categories/${deleteTarget.id}`);
      toast.success("Kategori dihapus", { description: deleteTarget.name });
      setDeleteTarget(null);
      fetchCategories();
    } catch (err: any) {
      toast.error("Gagal menghapus kategori", { description: errMessage(err, "Kategori masih digunakan berkas.") });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Kategori berkas"
        description="Jenis arsip dan peran yang diizinkan mengunggah setiap kategori."
        actions={
          <button onClick={openCreateModal} className="btn-primary">
            <Plus className="h-4 w-4" /> Tambah kategori
          </button>
        }
      />

      <section className="surface overflow-hidden">
        {loading ? (
          <TableSkeleton rows={8} cols={3} />
        ) : categories.length === 0 ? (
          <EmptyState
            variant="folder"
            title="Belum ada kategori"
            description="Buat kategori agar pengguna dapat mengunggah berkas."
            action={
              <button className="btn-primary" onClick={openCreateModal}>
                <Plus className="h-4 w-4" /> Tambah kategori
              </button>
            }
          />
        ) : (
          <ul className="divide-y divide-slate-200">
            {categories.map((c) => (
              <li key={c.id} className="group flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    {c.name}
                    {c.is_operational && <span className="badge bg-amber-50 text-amber-700">Operasional BAAK</span>}
                    {c.allows_custom && <span className="badge bg-accent-50 text-accent-700">Jenis diketik sendiri</span>}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(c.allowed_roles || []).map((r) => (
                      <span key={r} className="badge bg-slate-100 text-slate-600">
                        {ALL_ROLES.find((x) => x.key === r)?.label || r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-0.5 lg:opacity-60 lg:group-hover:opacity-100">
                  <button className="btn-icon" onClick={() => openEditModal(c)} aria-label={`Ubah ${c.name}`} title="Ubah">
                    <Edit2 className="h-4 w-4" />
                  </button>
                  <button
                    className="btn-icon hover:bg-red-50 hover:text-red-600"
                    onClick={() => setDeleteTarget(c)}
                    aria-label={`Hapus ${c.name}`}
                    title="Hapus"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => !formLoading && setModalOpen(false)}
        title={editingId ? "Ubah kategori" : "Tambah kategori"}
        dismissible={!formLoading}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModalOpen(false)} disabled={formLoading}>
              Batal
            </button>
            <button type="submit" form="cat-form" className="btn-primary" disabled={formLoading}>
              {formLoading ? "Menyimpan…" : "Simpan"}
            </button>
          </>
        }
      >
        <form id="cat-form" onSubmit={handleSubmit} className="space-y-4">
          {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <div>
            <label className="field-label" htmlFor="c-name">Nama kategori</label>
            <input id="c-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <fieldset>
            <legend className="field-label">Peran yang boleh mengunggah</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ALL_ROLES.map((r) => (
                <label
                  key={r.key}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                    allowedRoles.includes(r.key) ? "border-accent-500 bg-accent-50/60" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input type="checkbox" className="accent-accent-600" checked={allowedRoles.includes(r.key)} onChange={() => toggleRole(r.key)} />
                  {r.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 accent-accent-600" checked={isOperational} onChange={(e) => setIsOperational(e.target.checked)} />
            <span>
              <span className="font-medium text-slate-900">Kategori operasional</span>
              <span className="block text-xs text-slate-500">BAAK dapat menghapus berkas pada kategori ini.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 accent-accent-600" checked={allowsCustom} onChange={(e) => setAllowsCustom(e.target.checked)} />
            <span>
              <span className="font-medium text-slate-900">Jenis berkas diketik sendiri</span>
              <span className="block text-xs text-slate-500">Seperti kategori Lainnya: pengunggah wajib menuliskan jenis berkasnya.</span>
            </span>
          </label>
        </form>
      </Modal>

      <Modal
        open={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus kategori?"
        description={deleteTarget?.name}
        size="sm"
        dismissible={!deleting}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Batal
            </button>
            <button className="btn-danger" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Menghapus…" : "Hapus"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">Kategori yang masih dipakai berkas tidak dapat dihapus.</p>
      </Modal>
    </div>
  );
}
