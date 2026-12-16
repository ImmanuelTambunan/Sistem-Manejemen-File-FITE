"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  Plus,
  KeyRound,
  Shield,
  Edit2,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
  UserCheck,
  UserX,
} from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Pagination,
  SkeletonRows,
  cn,
  useDebounce,
} from "@/components/ui";

interface UserItem {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
  nim?: string;
  nip?: string;
  phone?: string;
  prodi?: { id: number; name: string; code: string };
  is_active: boolean;
  must_change_password: boolean;
}

interface RoleItem {
  id: number;
  key: string;
  name: string;
}

interface ProdiItem {
  id: number;
  name: string;
  code: string;
}

interface Meta {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export default function UserManagementPage() {
  const toast = useToast();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [prodis, setProdis] = useState<ProdiItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ page: 1, per_page: 15, total: 0, total_pages: 1 });
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q);
  const [roleFilter, setRoleFilter] = useState("");
  const [prodiFilter, setProdiFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserItem | null>(null);

  // Form State for Create/Edit
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState("mahasiswa");
  const [formProdiId, setFormProdiId] = useState<number | "">("");
  const [formNim, setFormNim] = useState("");
  const [formNip, setFormNip] = useState("");
  const [formPhone, setFormPhone] = useState("");

  // Reset Password State
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");

  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.append("q", debouncedQ.trim());
      if (roleFilter) params.append("role", roleFilter);
      if (prodiFilter) params.append("prodi", prodiFilter);
      if (activeFilter !== "") params.append("is_active", activeFilter);
      params.append("page", String(page));
      params.append("per_page", "15");

      const res = await api.get<UserItem[]>(
        `/api/v1/users?${params.toString()}`
      );
      setUsers(res.data || []);
      if (res.meta) setMeta({
        page: res.meta.page ?? res.meta.current_page ?? 1,
        per_page: res.meta.per_page ?? 15,
        total: res.meta.total ?? 0,
        total_pages: res.meta.total_pages ?? res.meta.last_page ?? 1,
      });
    } catch (err) {
      console.error("Gagal memuat pengguna:", err);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, roleFilter, prodiFilter, activeFilter, page]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    api.get<RoleItem[]>("/api/v1/users/roles")
      .then((res) => setRoles(res.data || []))
      .catch(() => {});
    api.get<ProdiItem[]>("/api/v1/users/prodi")
      .then((res) => setProdis(res.data || []))
      .catch(() => {});
  }, []);

  const openCreateModal = () => {
    setFormName("");
    setFormEmail("");
    setFormPassword("ArsipFITE2026!");
    setFormRole("mahasiswa");
    setFormProdiId("");
    setFormNim("");
    setFormNip("");
    setFormPhone("");
    setFormError(null);
    setCreateOpen(true);
  };

  const openEditModal = (u: UserItem) => {
    setEditTarget(u);
    setFormName(u.name);
    setFormEmail(u.email);
    setFormRole(u.role);
    setFormProdiId(u.prodi?.id || "");
    setFormNim(u.nim || "");
    setFormNip(u.nip || "");
    setFormPhone(u.phone || "");
    setFormError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);
    try {
      const body: any = {
        name: formName.trim(),
        email: formEmail.trim(),
        password: formPassword,
        role: formRole,
      };
      if (formProdiId) body.prodi_id = Number(formProdiId);
      if (formNim.trim()) body.nim = formNim.trim();
      if (formNip.trim()) body.nip = formNip.trim();
      if (formPhone.trim()) body.phone = formPhone.trim();

      await api.post("/api/v1/users", body);
      setCreateOpen(false);
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message || "Gagal membuat pengguna.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setFormLoading(true);
    setFormError(null);
    try {
      const body: any = {
        name: formName.trim(),
        email: formEmail.trim(),
      };
      if (formProdiId) body.prodi_id = Number(formProdiId);
      if (formNim.trim()) body.nim = formNim.trim();
      if (formNip.trim()) body.nip = formNip.trim();
      if (formPhone.trim()) body.phone = formPhone.trim();

      await api.put(`/api/v1/users/${editTarget.id}`, body);

      // If role changed
      if (formRole !== editTarget.role) {
        await api.patch(`/api/v1/users/${editTarget.id}/role`, {
          role: formRole,
          prodi_id: formProdiId ? Number(formProdiId) : null,
        });
      }

      setEditTarget(null);
      fetchUsers();
    } catch (err: any) {
      setFormError(err.message || "Gagal memperbarui pengguna.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (u: UserItem) => {
    try {
      await api.patch(`/api/v1/users/${u.id}/status`, { is_active: !u.is_active });
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, is_active: !u.is_active } : item))
      );
    } catch (err: any) {
      toast.error("Gagal memperbarui status", err.message || "Akses ditolak.");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetPassword !== resetConfirm) {
      setFormError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setFormLoading(true);
    setFormError(null);
    try {
      await api.patch(`/api/v1/users/${resetTarget.id}/password`, {
        password: resetPassword,
        password_confirmation: resetConfirm,
      });
      setResetTarget(null);
      setResetPassword("");
      setResetConfirm("");
      toast.success("Kata sandi berhasil direset", "Pengguna wajib mengganti sandi pada login berikutnya.");
    } catch (err: any) {
      setFormError(err.message || "Gagal mereset kata sandi.");
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setFormLoading(true);
    try {
      await api.delete(`/api/v1/users/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err: any) {
      toast.error("Gagal menghapus pengguna", err.message || "Akses ditolak.");
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Pengguna"
        description="Kelola akun, peran, status aktif, dan kata sandi sivitas akademika."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Tambah Pengguna
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 gap-2 border-b border-slate-100 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, email, NIM, atau NIP..."
              className="form-control py-2 pl-10"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="form-control py-2"
            aria-label="Peran"
          >
            <option value="">Semua peran</option>
            <option value="super_admin">Super Admin</option>
            <option value="dekan">Dekan</option>
            <option value="baak">BAAK</option>
            <option value="kaprodi">Kaprodi</option>
            <option value="dosen">Dosen</option>
            <option value="mahasiswa">Mahasiswa</option>
          </select>
          <select
            value={prodiFilter}
            onChange={(e) => {
              setProdiFilter(e.target.value);
              setPage(1);
            }}
            className="form-control py-2"
            aria-label="Program studi"
          >
            <option value="">Semua program studi</option>
            <option value="IF">Informatika (IF)</option>
            <option value="SI">Sistem Informasi (SI)</option>
            <option value="TE">Teknik Elektro (TE)</option>
          </select>
        </div>

        {loading && users.length === 0 ? (
          <SkeletonRows rows={6} />
        ) : users.length === 0 ? (
          <EmptyState
            icon={<Users className="h-6 w-6" />}
            title="Tidak ada pengguna ditemukan"
            description="Coba ubah kata kunci atau filter pencarian."
          />
        ) : (
          <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Pengguna</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Program Studi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {users.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-slate-50/60">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                            u.is_active ? "bg-primary-50 text-primary-700" : "bg-slate-100 text-slate-400"
                          )}
                        >
                          {u.name
                            .split(" ")
                            .filter((w) => /[A-Za-z]/.test(w[0] || ""))
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate font-semibold text-slate-900">
                            {u.name}
                            {u.must_change_password && (
                              <span title="Wajib ganti sandi saat login berikutnya">
                                <KeyRound className="h-3.5 w-3.5 text-amber-500" />
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {u.email}
                            <span className="mx-1.5 text-slate-300">•</span>
                            <span className="font-mono">{u.nim ? `NIM ${u.nim}` : u.nip ? `NIP ${u.nip}` : `#${u.id}`}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={u.role === "super_admin" ? "primary" : u.role === "mahasiswa" ? "slate" : "sky"}>
                        {u.role_label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-slate-600">
                      {u.prodi ? u.prodi.name : <span className="text-slate-400">Fakultas</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className="group inline-flex items-center gap-2"
                        title={u.is_active ? "Klik untuk menonaktifkan" : "Klik untuk mengaktifkan"}
                        role="switch"
                        aria-checked={u.is_active}
                      >
                        <span
                          className={cn(
                            "relative h-5 w-9 rounded-full transition-colors",
                            u.is_active ? "bg-emerald-500" : "bg-slate-300"
                          )}
                        >
                          <span
                            className={cn(
                              "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all",
                              u.is_active ? "left-[18px]" : "left-0.5"
                            )}
                          />
                        </span>
                        <span className={cn("text-xs font-medium", u.is_active ? "text-emerald-700" : "text-slate-500")}>
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <button
                          onClick={() => {
                            setResetTarget(u);
                            setResetPassword("ArsipFITE2026!");
                            setResetConfirm("ArsipFITE2026!");
                            setFormError(null);
                          }}
                          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-amber-50 hover:text-amber-600"
                          title="Reset kata sandi"
                          aria-label="Reset kata sandi"
                        >
                          <KeyRound className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(u)}
                          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-700"
                          title="Ubah data pengguna"
                          aria-label="Ubah data pengguna"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(u)}
                          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                          title="Hapus pengguna"
                          aria-label="Hapus pengguna"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={meta.page}
          totalPages={meta.total_pages}
          total={meta.total}
          shown={users.length}
          unit="pengguna"
          onPage={setPage}
        />
      </Card>

      {/* Create / Edit User Modal */}
      {(createOpen || editTarget) && (
        <div className="fixed inset-0 z-50 !mt-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-bold text-slate-900">
              {createOpen ? "Tambah Pengguna Baru" : "Ubah Data Pengguna"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Isi data akun pengguna sesuai ketentuan peran di FITE.
            </p>

            {formError && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={createOpen ? handleCreate : handleUpdate} className="mt-4 space-y-3.5">
              <div>
                <label className="form-label">
                  Nama Lengkap <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="form-control"
                  required
                />
              </div>

              <div>
                <label className="form-label">
                  Email Akun <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  className="form-control"
                  required
                />
              </div>

              {createOpen && (
                <div>
                  <label className="form-label">
                    Kata Sandi Awal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    className="form-control font-mono"
                    required
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Minimal 8 karakter (huruf besar, kecil, angka, simbol). Pengguna wajib ganti sandi saat login pertama.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">
                    Peran (Role) <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value)}
                    className="form-control"
                    required
                  >
                    <option value="mahasiswa">Mahasiswa</option>
                    <option value="dosen">Dosen</option>
                    <option value="kaprodi">Kaprodi</option>
                    <option value="baak">BAAK</option>
                    <option value="dekan">Dekan</option>
                    <option value="super_admin">Super Admin</option>
                  </select>
                </div>

                <div>
                  <label className="form-label">
                    Program Studi
                  </label>
                  <select
                    value={formProdiId}
                    onChange={(e) => setFormProdiId(e.target.value ? Number(e.target.value) : "")}
                    className="form-control"
                  >
                    <option value="">Tidak Terkait / Fakultas</option>
                    {prodis.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">
                    NIM (Mahasiswa)
                  </label>
                  <input
                    type="text"
                    value={formNim}
                    onChange={(e) => setFormNim(e.target.value)}
                    placeholder="11S..."
                    className="form-control"
                  />
                </div>

                <div>
                  <label className="form-label">
                    NIP (Dosen/Tendik)
                  </label>
                  <input
                    type="text"
                    value={formNip}
                    onChange={(e) => setFormNip(e.target.value)}
                    placeholder="198..."
                    className="form-control"
                  />
                </div>
              </div>

              <div>
                <label className="form-label">
                  Nomor Telepon
                </label>
                <input
                  type="text"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  placeholder="08123456789 atau +628123456789"
                  className="form-control"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setCreateOpen(false);
                    setEditTarget(null);
                  }}
                  disabled={formLoading}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold flex items-center gap-2"
                >
                  {formLoading ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 !mt-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <KeyRound className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Reset Kata Sandi Akun</h3>
            <p className="text-xs text-slate-500 mt-1">
              Reset sandi untuk <strong className="text-slate-800">{resetTarget.name}</strong> ({resetTarget.email}).
            </p>

            {formError && (
              <div className="mt-3 p-3 rounded-lg bg-red-50 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="mt-4 space-y-3">
              <div>
                <label className="form-label">
                  Kata Sandi Baru
                </label>
                <input
                  type="text"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className="form-control font-mono"
                  required
                />
              </div>

              <div>
                <label className="form-label">
                  Konfirmasi Sandi Baru
                </label>
                <input
                  type="text"
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  className="form-control font-mono"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  disabled={formLoading}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-2"
                >
                  {formLoading ? "Mereset..." : "Reset Sandi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 !mt-0 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Hapus Akun Pengguna?</h3>
            <p className="text-xs text-slate-500 mt-1">
              Akun <strong className="text-slate-800">{deleteTarget.name}</strong> ({deleteTarget.email}) akan dinonaktifkan / dihapus dari sistem.
            </p>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={formLoading}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                disabled={formLoading}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold flex items-center gap-2"
              >
                {formLoading ? "Menghapus..." : "Ya, Hapus Akun"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
