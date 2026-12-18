"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { KeyRound, Check, X, ShieldAlert, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function GantiSandiPage() {
  const { user, loading: authLoading, refreshUser, logout } = useAuth();
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.push("/login");
    else if (!user.must_change_password && !successMessage) router.push("/dashboard");
  }, [user, authLoading, router, successMessage]);

  // Real-time validations
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const isDifferent = password !== "" && currentPassword !== "" && password !== currentPassword;
  const isConfirmed = password !== "" && password === passwordConfirmation;
  const isStrong = hasMinLength && hasUpper && hasLower && hasDigit;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isStrong) {
      setErrorMessage("Kata sandi baru belum memenuhi syarat keamanan.");
      return;
    }
    if (!isConfirmed) {
      setErrorMessage("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await apiFetch("/auth/password", {
        method: "PUT",
        body: JSON.stringify({
          current_password: currentPassword,
          password: password,
          password_confirmation: passwordConfirmation,
        }),
      });

      setSuccessMessage("Kata sandi diperbarui. Mengalihkan ke dashboard…");
      toast.success("Kata sandi berhasil diperbarui", { description: "Selamat datang di SIFITE." });
      await refreshUser();
      router.push("/dashboard");
    } catch (err: any) {
      setErrorMessage(err.message || "Gagal mengubah kata sandi.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
        <div className="w-full max-w-md space-y-4">
          <div className="skeleton h-7 w-48" />
          <div className="skeleton h-10" />
          <div className="skeleton h-10" />
          <div className="skeleton h-10" />
        </div>
      </div>
    );
  }

  const rules: [boolean, string][] = [
    [hasMinLength, "Minimal 8 karakter"],
    [hasUpper, "Huruf besar (A–Z)"],
    [hasLower, "Huruf kecil (a–z)"],
    [hasDigit, "Angka (0–9)"],
    [isDifferent, "Berbeda dari sandi lama"],
    [isConfirmed, "Konfirmasi cocok"],
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-white">
            <KeyRound className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Ganti kata sandi awal</h1>
            <p className="text-sm text-slate-500">
              Halo, {user.name}
              {(user.nim || user.nip) && <span className="ml-1.5 font-mono text-xs">{user.nim || user.nip}</span>}
            </p>
          </div>
        </div>

        <div className="surface p-6">
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Akun baru atau yang baru direset wajib mengganti sandi sebelum mengakses arsip.</span>
          </div>

          {errorMessage && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {successMessage}
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="field-label" htmlFor="cur">
                Sandi saat ini / sandi awal
              </label>
              <input
                id="cur"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="input"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new">
                Sandi baru
              </label>
              <input
                id="new"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="input"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="confirm">
                Ulangi sandi baru
              </label>
              <input
                id="confirm"
                type="password"
                autoComplete="new-password"
                value={passwordConfirmation}
                onChange={(e) => setPasswordConfirmation(e.target.value)}
                required
                className="input"
              />
            </div>

            <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-slate-200 pt-4 text-xs">
              {rules.map(([ok, label]) => (
                <li key={label} className={`flex items-center gap-2 ${ok ? "text-emerald-700" : "text-slate-500"}`}>
                  {ok ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5 text-slate-300" />}
                  {label}
                </li>
              ))}
            </ul>

            <button type="submit" disabled={loading || !isStrong || !isConfirmed} className="btn-primary w-full py-2.5">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Simpan dan lanjutkan"}
            </button>
          </form>
        </div>
        <button onClick={() => logout()} className="mt-4 text-sm text-slate-500 hover:text-navy">
          Bukan Anda? Keluar
        </button>
      </div>
    </div>
  );
}
