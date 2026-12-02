"use client";

import React, { useState, useEffect } from "react";
import { KeyRound, Save } from "lucide-react";
import { toast } from "sonner";
import PageHeader from "@/components/ui/PageHeader";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();

  // Profile Edit State
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setPhone(user.phone || "");
    }
  }, [user]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError(null);

    try {
      await api.put("/api/v1/auth/profile", {
        name: name.trim(),
        phone: phone.trim() ? phone.trim() : null,
      });
      toast.success("Profil diperbarui");
      await refreshUser();
    } catch (err: any) {
      setProfileError(err.message || "Gagal memperbarui profil.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    setPwError(null);

    if (newPassword !== confirmPassword) {
      setPwError("Konfirmasi kata sandi baru tidak cocok.");
      setPwSaving(false);
      return;
    }

    try {
      await api.put("/api/v1/auth/password", {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      toast.success("Kata sandi berhasil diubah");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setPwError(err.message || "Gagal mengubah kata sandi.");
    } finally {
      setPwSaving(false);
    }
  };

  const row = (label: string, value: React.ReactNode, mono = false) => (
    <div className="grid grid-cols-[140px_1fr] gap-4 px-5 py-3 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className={mono ? "font-mono text-[13px] text-slate-900" : "text-slate-900"}>{value || "—"}</dd>
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader title="Profil" description="Informasi akun dan keamanan kata sandi SIFITE Anda." />

      <section>
        <div className="mb-3 flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-navy font-heading text-lg font-bold text-white">
            {user?.name
              ?.split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase())
              .join("")}
          </span>
          <div>
            <p className="font-heading text-lg font-semibold text-navy">{user?.name}</p>
            <p className="text-sm text-slate-500">{user?.role_label}</p>
          </div>
        </div>
        <dl className="surface divide-y divide-slate-200">
          {row("Email", user?.email, true)}
          {row(user?.role === "mahasiswa" ? "NIM" : "NIP", user?.nim || user?.nip, true)}
          {row("Program studi", user?.prodi ? `${user.prodi.name} (${user.prodi.code})` : "Tingkat fakultas")}
          {row("Telepon", user?.phone, true)}
        </dl>
      </section>

      <section>
        <h2 className="mb-1 text-base font-semibold">Ubah data diri</h2>
        <p className="mb-3 text-sm text-slate-500">Email, peran, dan NIM/NIP hanya dapat diubah Super Admin.</p>
        <form onSubmit={handleUpdateProfile} className="surface space-y-4 p-5">
          {profileError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{profileError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="p-name">Nama lengkap</label>
              <input id="p-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
            </div>
            <div>
              <label className="field-label" htmlFor="p-phone">Telepon</label>
              <input id="p-phone" className="input font-mono" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-primary" disabled={profileSaving}>
              <Save className="h-4 w-4" /> {profileSaving ? "Menyimpan…" : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-1 text-base font-semibold">Kata sandi</h2>
        <p className="mb-3 text-sm text-slate-500">Minimal 8 karakter dengan huruf besar, huruf kecil, dan angka.</p>
        <form onSubmit={handleChangePassword} className="surface space-y-4 p-5">
          {pwError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{pwError}</p>}
          <div>
            <label className="field-label" htmlFor="pw-cur">Sandi saat ini</label>
            <input id="pw-cur" type="password" autoComplete="current-password" className="input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="pw-new">Sandi baru</label>
              <input id="pw-new" type="password" autoComplete="new-password" className="input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            </div>
            <div>
              <label className="field-label" htmlFor="pw-confirm">Ulangi sandi baru</label>
              <input id="pw-confirm" type="password" autoComplete="new-password" className="input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="btn-navy" disabled={pwSaving}>
              <KeyRound className="h-4 w-4" /> {pwSaving ? "Menyimpan…" : "Perbarui sandi"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
