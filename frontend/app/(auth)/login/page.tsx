"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Lock, Mail, Eye, EyeOff, AlertCircle, Clock, ShieldCheck, Loader2, ArrowRight, FolderLock, Search } from "lucide-react";

const FEATURES = [
  { icon: FolderLock, text: "Berkas privat secara bawaan, publik setelah diverifikasi BAAK" },
  { icon: Search, text: "Pencarian cepat berdasarkan prodi, kategori, dan format" },
  { icon: Clock, text: "Retensi otomatis 8 tahun dengan masa tenggang 90 hari" },
];

function LoginForm() {
  const { user, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [rateLimitSeconds, setRateLimitSeconds] = useState<number | null>(null);

  useEffect(() => {
    if (user) {
      if (user.must_change_password) {
        router.push("/ganti-sandi");
      } else {
        router.push("/dashboard");
      }
    }
  }, [user, router]);

  useEffect(() => {
    if (searchParams.get("expired") === "1") {
      setErrorMessage("Sesi Anda telah berakhir. Silakan masuk kembali.");
    }
  }, [searchParams]);

  // Countdown timer for 429 Rate Limit
  useEffect(() => {
    if (rateLimitSeconds === null || rateLimitSeconds <= 0) return;
    const interval = setInterval(() => {
      setRateLimitSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          setErrorMessage(null);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimitSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    if (rateLimitSeconds !== null && rateLimitSeconds > 0) {
      return;
    }

    setLoading(true);
    try {
      const loggedUser = await login(email, password);
      if (loggedUser.must_change_password) {
        router.push("/ganti-sandi");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      if (err.status === 429) {
        const retryHeader = err.retryAfter;
        const seconds = retryHeader ? parseInt(retryHeader, 10) : 60;
        setRateLimitSeconds(isNaN(seconds) ? 60 : seconds);
        setErrorMessage("Terlalu banyak percobaan masuk yang gagal. Mohon tunggu sebelum mencoba lagi.");
      } else if (err.status === 422 && err.errors) {
        setFieldErrors(err.errors);
        setErrorMessage(err.message || "Isian formulir tidak valid.");
      } else {
        setErrorMessage(err.message || "Gagal masuk. Periksa kembali email dan kata sandi Anda.");
      }
    } finally {
      setLoading(false);
    }
  };

  const locked = rateLimitSeconds !== null && rateLimitSeconds > 0;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Panel merek */}
      <aside className="relative hidden overflow-hidden bg-primary-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-primary-500/25 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-500 shadow-lg shadow-primary-900/50">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block font-bold">SIFITE Arsip</span>
            <span className="block text-xs text-primary-300">Fakultas Informatika &amp; Teknik Elektro</span>
          </span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Satu tempat untuk seluruh arsip akademik FITE.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-primary-100/75">
            Simpan, cari, dan bagikan dokumen skripsi, RPS, SK, hingga berkas akreditasi dengan aman dan terverifikasi.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-primary-100/90">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="h-4 w-4 text-primary-200" />
                </span>
                <span className="pt-1">{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-primary-300/70">Institut Teknologi Del · Sitoluama, Toba</p>
      </aside>

      {/* Formulir */}
      <main className="flex flex-col justify-center px-5 py-12 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block font-bold text-slate-900">SIFITE Arsip</span>
              <span className="block text-xs text-slate-500">Arsip Berkas Digital FITE</span>
            </span>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Masuk ke akun Anda</h2>
          <p className="mt-1.5 text-sm text-slate-500">Gunakan email institusi IT Del yang terdaftar.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {errorMessage && (
              <div
                role="alert"
                className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
                  locked ? "border-amber-200 bg-amber-50 text-amber-900" : "border-red-200 bg-red-50 text-red-800"
                }`}
              >
                {locked ? (
                  <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div className="flex-1">
                  <p className="font-medium">{errorMessage}</p>
                  {locked && (
                    <p className="mt-1 text-xs font-semibold">Coba lagi dalam {rateLimitSeconds} detik.</p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="form-label">
                Email institusi
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@del.ac.id"
                  disabled={loading || locked}
                  className={`form-control h-11 pl-10 ${fieldErrors.email ? "border-red-400 focus:border-red-500 focus:ring-red-100" : ""}`}
                />
              </div>
              {fieldErrors.email && <p className="mt-1.5 text-xs text-red-600">{fieldErrors.email[0]}</p>}
            </div>

            <div>
              <label htmlFor="password" className="form-label">
                Kata sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  disabled={loading || locked}
                  className={`form-control h-11 pl-10 pr-11 ${fieldErrors.password ? "border-red-400 focus:border-red-500 focus:ring-red-100" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="mt-1.5 text-xs text-red-600">{fieldErrors.password[0]}</p>}
            </div>

            <button
              type="submit"
              disabled={loading || locked}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-600 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-primary-300"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memproses...
                </>
              ) : locked ? (
                <>Coba lagi dalam {rateLimitSeconds}s</>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-10 flex items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-400">
            <span>Lupa sandi? Hubungi admin fakultas.</span>
            <Link href="/status" className="font-medium text-slate-500 transition-colors hover:text-primary-700">
              Status layanan
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
