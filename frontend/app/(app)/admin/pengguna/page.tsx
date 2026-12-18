"use client";

import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Edit2, FileSpreadsheet, KeyRound, Plus, Search, Trash2, UserCheck, UserX, X } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDebounce } from "@/lib/hooks";
import { errMessage, ROLE_LABEL } from "@/lib/format";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { TableSkeleton } from "@/components/ui/Skeleton";
import ImportUsersModal from "@/components/ImportUsersModal";

interface UserItem {
  id: number;
  name: string;
  email: string;
  role: string;
  role_label: string;
  nim?: string | null;
  nip?: string | null;
  phone?: string | null;
  prodi?: { id: number; name: string; code: string } | null;
  is_active: boolean;
  must_change_password: boolean;
}

interface RoleItem {
  key: string;
  label: string;
  users_count: number;
}

interface ProdiItem {
  id: number;
  name: string;
  code: string;
}

const ROLE_KEYS = ["mahasiswa", "dosen", "kaprodi", "baak", "dekan", "super_admin"];

export default function UserManagementPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [prodis, setProdis] = useState<ProdiItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q.trim(), 300);
  const [roleFilter, setRoleFilter] = useState("");
  const [prodiFilter, setProdiFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);

  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<UserItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserItem | null>(null);

  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formRole, setFormRole] = useState("mahasiswa");
  const [formProdiId, setFormProdiId] = useState<number | "">("");
  const [formNim, setFormNim] = useState("");
  const [formNip, setFormNip] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => setPage(1), [debouncedQ]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedQ) params.append("q", debouncedQ);
      if (roleFilter) params.append("role", roleFilter);
      if (prodiFilter) params.append("prodi", prodiFilter);
      if (activeFilter !== "") params.append("is_active", activeFilter);
      params.append("page", String(page));
      params.append("per_page", "15");
      const res = await api.get<UserItem[]>(`/api/v1/users?${params.toString()}`);
      setUsers(res.data || []);
      setTotal(res.meta?.total ?? 0);
      setTotalPages(res.meta?.total_pages ?? res.meta?.last_page ?? 1);
    } catch (err) {
      toast.error("Gagal memuat pengguna", { description: errMessage(err) });
    } finally {
      setLoading(false);
    }
  }, [debouncedQ, roleFilter, prodiFilter, activeFilter, page]);

  const fetchRoles = useCallback(() => {
    api
      .get<RoleItem[]>("/api/v1/users/roles")
      .then((res) => setRoles(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchRoles();
    api
      .get<ProdiItem[]>("/api/v1/users/prodi")
      .then((res) => setProdis(res.data || []))
      .catch(() => {});
  }, [fetchRoles]);

  const openCreate = () => {
    setFormName("");
    setFormEmail("");
    setFormPassword("");
    setFormRole("mahasiswa");
    setFormProdiId("");
    setFormNim("");
    setFormNip("");
    setFormPhone("");
    setFormError(null);
    setCreateOpen(true);
  };

  const openEdit = (u: UserItem) => {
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

  const closeForm = () => {
    setCreateOpen(false);
    setEditTarget(null);
  };

  const submitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);
    try {
      const body: Record<string, unknown> = { name: formName.trim(), email: formEmail.trim() };
      if (formProdiId) body.prodi_id = Number(formProdiId);
      if (formNim.trim()) body.nim = formNim.trim();
      if (formNip.trim()) body.nip = formNip.trim();
      if (formPhone.trim()) body.phone = formPhone.trim();

      if (createOpen) {
        await api.post("/api/v1/users", { ...body, password: formPassword, role: formRole });
        toast.success("Pengguna dibuat", { description: `${formName.trim()} wajib mengganti sandi saat login pertama.` });
      } else if (editTarget) {
        await api.put(`/api/v1/users/${editTarget.id}`, body);
        if (formRole !== editTarget.role) {
          await api.patch(`/api/v1/users/${editTarget.id}/role`, {
            role: formRole,
            prodi_id: formProdiId ? Number(formProdiId) : null,
          });
        }
        toast.success("Data pengguna diperbarui");
      }
      closeForm();
      fetchUsers();
      fetchRoles();
    } catch (err) {
      setFormError(errMessage(err, "Gagal menyimpan pengguna."));
    } finally {
      setFormLoading(false);
    }
  };

  const toggleStatus = async (u: UserItem) => {
    try {
      await api.patch(`/api/v1/users/${u.id}/status`, { is_active: !u.is_active });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_active: !u.is_active } : x)));
      toast.success(u.is_active ? "Akun dinonaktifkan" : "Akun diaktifkan", { description: u.name });
    } catch (err) {
      toast.error("Gagal memperbarui status", { description: errMessage(err) });
    }
  };

  const submitReset = async (e: React.FormEvent) => {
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
      toast.success("Kata sandi direset", { description: "Pengguna wajib mengganti sandi pada login berikutnya." });
      setResetTarget(null);
      setResetPassword("");
      setResetConfirm("");
    } catch (err) {
      setFormError(errMessage(err, "Gagal mereset kata sandi."));
    } finally {
      setFormLoading(false);
    }
  };

  const submitDelete = async () => {
    if (!deleteTarget) return;
    setFormLoading(true);
    try {
      await api.delete(`/api/v1/users/${deleteTarget.id}`);
      toast.success("Pengguna dihapus", { description: deleteTarget.name });
      setDeleteTarget(null);
      fetchUsers();
      fetchRoles();
    } catch (err) {
      toast.error("Gagal menghapus pengguna", { description: errMessage(err) });
    } finally {
      setFormLoading(false);
    }
  };

  const hasFilter = !!(debouncedQ || roleFilter || prodiFilter || activeFilter);
  const needsProdi = ["mahasiswa", "dosen", "kaprodi"].includes(formRole);

  const renderStatus = (u: UserItem) => (
    <div className="flex flex-wrap gap-1">
      {u.is_active ? (
        <span className="badge bg-emerald-50 text-emerald-700">Aktif</span>
      ) : (
        <span className="badge bg-slate-100 text-slate-500">Nonaktif</span>
      )}
      {u.must_change_password && (
        <span className="badge bg-amber-50 text-amber-700" title="Belum mengganti sandi awal">
          Sandi awal
        </span>
      )}
    </div>
  );

  const renderActions = (u: UserItem) => (
    <div className="flex justify-end gap-0.5 lg:opacity-60 lg:group-hover:opacity-100">
      <button className="btn-icon" onClick={() => openEdit(u)} title="Ubah" aria-label={`Ubah ${u.name}`}>
        <Edit2 className="h-4 w-4" />
      </button>
      <button
        className="btn-icon"
        onClick={() => {
          setResetTarget(u);
          setResetPassword("");
          setResetConfirm("");
          setFormError(null);
        }}
        title="Reset sandi"
        aria-label={`Reset sandi ${u.name}`}
      >
        <KeyRound className="h-4 w-4" />
      </button>
      {u.id !== me?.id && (
        <>
          <button
            className="btn-icon"
            onClick={() => toggleStatus(u)}
            title={u.is_active ? "Nonaktifkan" : "Aktifkan"}
            aria-label={u.is_active ? "Nonaktifkan" : "Aktifkan"}
          >
            {u.is_active ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
          </button>
          <button
            className="btn-icon hover:bg-red-50 hover:text-red-600"
            onClick={() => setDeleteTarget(u)}
            title="Hapus"
            aria-label={`Hapus ${u.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Admin"
        title="Pengguna"
        description="Kelola akun sivitas FITE. Sistem berjalan mandiri tanpa integrasi CIS Del."
        actions={
          <>
            <button onClick={() => setImportOpen(true)} className="btn-secondary">
              <FileSpreadsheet className="h-4 w-4" /> Import CSV Pengguna
            </button>
            <button onClick={openCreate} className="btn-primary">
              <Plus className="h-4 w-4" /> Tambah pengguna
            </button>
          </>
        }
      />

      {/* Ringkasan peran */}
      {roles.length > 0 && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {roles.map((r) => (
            <button
              key={r.key}
              onClick={() => {
                setRoleFilter(roleFilter === r.key ? "" : r.key);
                setPage(1);
              }}
              className={`flex items-baseline gap-1.5 border-b-2 pb-1 transition-colors ${
                roleFilter === r.key ? "border-accent-600 text-navy" : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {r.label}
              <span className="font-mono text-xs">{r.users_count}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, email, NIM, atau NIP…"
            className="input pl-9"
            aria-label="Cari pengguna"
          />
        </div>
        <select
          value={prodiFilter}
          onChange={(e) => {
            setProdiFilter(e.target.value);
            setPage(1);
          }}
          className="select md:w-48"
          aria-label="Program studi"
        >
          <option value="">Semua prodi</option>
          {prodis.map((p) => (
            <option key={p.id} value={p.code}>
              {p.code} — {p.name}
            </option>
          ))}
        </select>
        <select
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(1);
          }}
          className="select md:w-40"
          aria-label="Status"
        >
          <option value="">Semua status</option>
          <option value="true">Aktif</option>
          <option value="false">Nonaktif</option>
        </select>
      </div>

      <section className="surface overflow-hidden">
        {loading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : users.length === 0 ? (
          hasFilter ? (
            <EmptyState
              variant="search"
              title="Tidak ada pengguna yang cocok"
              description="Ubah kata kunci atau filter untuk menemukan pengguna."
              action={
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setQ("");
                    setRoleFilter("");
                    setProdiFilter("");
                    setActiveFilter("");
                  }}
                >
                  <X className="h-4 w-4" /> Hapus filter
                </button>
              }
            />
          ) : (
            <EmptyState
              variant="users"
              title="Belum ada pengguna"
              description="Impor daftar mahasiswa dan dosen dari CSV untuk membuat akun sekaligus."
              action={
                <button className="btn-primary" onClick={() => setImportOpen(true)}>
                  <FileSpreadsheet className="h-4 w-4" /> Import CSV Pengguna
                </button>
              }
            />
          )
        ) : (
          <>
            <ul className="divide-y divide-slate-200 md:hidden">
              {users.map((u) => (
                <li key={u.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="truncate text-sm text-slate-500">{u.email}</p>
                    </div>
                    {renderStatus(u)}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-sm text-slate-600">
                      {u.role_label || ROLE_LABEL[u.role]}
                      {u.prodi?.code && <span className="font-mono text-slate-500"> · {u.prodi.code}</span>}
                      <span className="data-mono block">{u.nim || u.nip || "—"}</span>
                    </p>
                    {renderActions(u)}
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Pengguna</th>
                    <th className="px-4 py-2.5 font-medium">NIM / NIP</th>
                    <th className="px-4 py-2.5 font-medium">Peran</th>
                    <th className="px-4 py-2.5 font-medium">Prodi</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {users.map((u) => (
                    <tr key={u.id} className="group hover:bg-slate-50">
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{u.name}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.nim || u.nip || "—"}</td>
                      <td className="px-4 py-3 text-slate-700">{u.role_label || ROLE_LABEL[u.role]}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{u.prodi?.code || "—"}</td>
                      <td className="px-4 py-3">{renderStatus(u)}</td>
                      <td className="px-4 py-3">{renderActions(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {!loading && (
          <Pagination page={page} totalPages={totalPages} total={total} shown={users.length} onChange={setPage} noun="pengguna" />
        )}
      </section>

      <ImportUsersModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          fetchUsers();
          fetchRoles();
        }}
      />

      {/* Tambah / ubah */}
      <Modal
        open={createOpen || !!editTarget}
        onClose={() => !formLoading && closeForm()}
        title={createOpen ? "Tambah pengguna" : "Ubah pengguna"}
        description={createOpen ? "Pengguna baru wajib mengganti sandi saat login pertama." : editTarget?.email}
        dismissible={!formLoading}
        footer={
          <>
            <button className="btn-secondary" onClick={closeForm} disabled={formLoading}>
              Batal
            </button>
            <button type="submit" form="user-form" className="btn-primary" disabled={formLoading}>
              {formLoading ? "Menyimpan…" : "Simpan"}
            </button>
          </>
        }
      >
        <form id="user-form" onSubmit={submitForm} className="space-y-4">
          {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="u-name">
                Nama lengkap
              </label>
              <input id="u-name" className="input" value={formName} onChange={(e) => setFormName(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <label className="field-label" htmlFor="u-email">
                Email
              </label>
              <input
                id="u-email"
                type="email"
                className="input"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                required
              />
            </div>
            {createOpen && (
              <div className="sm:col-span-2">
                <label className="field-label" htmlFor="u-pass">
                  Sandi awal
                </label>
                <input
                  id="u-pass"
                  type="text"
                  className="input font-mono"
                  value={formPassword}
                  onChange={(e) => setFormPassword(e.target.value)}
                  placeholder="Min. 8 karakter, huruf besar, kecil, dan angka"
                  required
                />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="u-role">
                Peran
              </label>
              <select id="u-role" className="select" value={formRole} onChange={(e) => setFormRole(e.target.value)}>
                {ROLE_KEYS.map((k) => (
                  <option key={k} value={k}>
                    {ROLE_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="u-prodi">
                Program studi {!needsProdi && <span className="font-normal text-slate-400">(opsional)</span>}
              </label>
              <select
                id="u-prodi"
                className="select"
                value={formProdiId}
                onChange={(e) => setFormProdiId(e.target.value ? Number(e.target.value) : "")}
                required={needsProdi}
              >
                <option value="">Tidak ada</option>
                {prodis.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            {formRole === "mahasiswa" ? (
              <div>
                <label className="field-label" htmlFor="u-nim">
                  NIM
                </label>
                <input id="u-nim" className="input font-mono" value={formNim} onChange={(e) => setFormNim(e.target.value)} required />
              </div>
            ) : (
              <div>
                <label className="field-label" htmlFor="u-nip">
                  NIP
                </label>
                <input
                  id="u-nip"
                  className="input font-mono"
                  value={formNip}
                  onChange={(e) => setFormNip(e.target.value)}
                  required={["dosen", "kaprodi", "baak"].includes(formRole)}
                />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="u-phone">
                Telepon <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input id="u-phone" className="input font-mono" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} />
            </div>
          </div>
        </form>
      </Modal>

      {/* Reset sandi */}
      <Modal
        open={!!resetTarget}
        onClose={() => !formLoading && setResetTarget(null)}
        title="Reset kata sandi"
        description={resetTarget?.name}
        size="sm"
        dismissible={!formLoading}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setResetTarget(null)} disabled={formLoading}>
              Batal
            </button>
            <button type="submit" form="reset-form" className="btn-primary" disabled={formLoading}>
              {formLoading ? "Menyimpan…" : "Reset sandi"}
            </button>
          </>
        }
      >
        <form id="reset-form" onSubmit={submitReset} className="space-y-4">
          {formError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{formError}</p>}
          <div>
            <label className="field-label" htmlFor="r-pass">
              Sandi baru
            </label>
            <input
              id="r-pass"
              type="password"
              className="input"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="field-label" htmlFor="r-confirm">
              Ulangi sandi baru
            </label>
            <input
              id="r-confirm"
              type="password"
              className="input"
              value={resetConfirm}
              onChange={(e) => setResetConfirm(e.target.value)}
              required
            />
          </div>
          <p className="text-xs text-slate-500">Semua sesi pengguna akan dicabut dan ia wajib mengganti sandi saat login berikutnya.</p>
        </form>
      </Modal>

      {/* Hapus */}
      <Modal
        open={!!deleteTarget}
        onClose={() => !formLoading && setDeleteTarget(null)}
        title="Hapus pengguna?"
        description={deleteTarget?.email}
        size="sm"
        dismissible={!formLoading}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setDeleteTarget(null)} disabled={formLoading}>
              Batal
            </button>
            <button className="btn-danger" onClick={submitDelete} disabled={formLoading}>
              {formLoading ? "Menghapus…" : "Hapus"}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Akun <span className="font-medium text-slate-900">{deleteTarget?.name}</span> akan dihapus dan seluruh sesinya dicabut.
        </p>
      </Modal>
    </div>
  );
}
