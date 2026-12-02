"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Lock, Mail, Eye, EyeOff, AlertCircle, Clock, Loader2 } from "lucide-react";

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

  const isBlocked = rateLimitSeconds !== null && rateLimitSeconds > 0;

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Panel identitas */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white font-heading text-sm font-extrabold text-navy">
            FI
          </span>
          <span className="font-heading text-lg font-bold">SIFITE</span>
        </div>
        <div className="max-w-md">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-300">
            Fakultas Informatika dan Teknik Elektro
          </p>
          <h1 className="mt-3 font-heading text-[34px] font-bold leading-tight text-white">
            Arsip berkas digital FITE, tertata dan terverifikasi.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-navy-100/80">
            Satu tempat untuk tugas akhir, dokumen akademik, dan arsip fakultas Institut Teknologi Del, dengan
            verifikasi BAAK sebelum dipublikasikan.
          </p>
        </div>
        <dl className="grid grid-cols-3 gap-6 border-t border-white/10 pt-6 text-sm">
          {[
            ["3", "Program studi"],
            ["6", "Peran akses"],
            ["10 MB", "Per berkas"],
          ].map(([v, l]) => (
            <div key={l}>
              <dt className="text-navy-200">{l}</dt>
              <dd className="mt-1 font-mono text-lg text-white">{v}</dd>
            </div>
          ))}
        </dl>
        {/* motif garis halus */}
        <svg className="pointer-events-none absolute -right-24 top-24 h-96 w-96 text-white/[0.04]" viewBox="0 0 200 200" aria-hidden>
          {Array.from({ length: 10 }).map((_, i) => (
            <circle key={i} cx="100" cy="100" r={10 + i * 10} fill="none" stroke="currentColor" strokeWidth="1" />
          ))}
        </svg>
      </aside>

      {/* Formulir */}
      <main className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <span className="font-heading text-xl font-bold text-navy">SIFITE</span>
            <p className="text-sm text-slate-500">Arsip Berkas Digital FITE IT Del</p>
          </div>
          <h2 className="text-2xl font-bold">Masuk</h2>
          <p className="mt-1 text-sm text-slate-500">Gunakan email institusi dan kata sandi akun SIFITE Anda.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {errorMessage && (
              <div
                role="alert"
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-sm ${
                  isBlocked ? "border-amber-200 bg-amber-50 text-amber-800" : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {isBlocked ? <Clock className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                <div>
                  <p>{errorMessage}</p>
                  {isBlocked && (
                    <p className="mt-1 text-xs">
                      Coba lagi dalam <span className="font-mono">{rateLimitSeconds}</span> detik
                    </p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="email">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@del.ac.id"
                  disabled={loading || isBlocked}
                  className={`input py-2.5 pl-9 ${fieldErrors.email ? "border-red-400" : ""}`}
                />
              </div>
              {fieldErrors.email && <p className="mt-1 text-xs text-red-600">{fieldErrors.email[0]}</p>}
            </div>

            <div>
              <label className="field-label" htmlFor="password">
                Kata sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading || isBlocked}
                  className={`input py-2.5 pl-9 pr-10 ${fieldErrors.password ? "border-red-400" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && <p className="mt-1 text-xs text-red-600">{fieldErrors.password[0]}</p>}
              <p className="mt-1.5 text-xs text-slate-500">
                Akun baru dari impor memakai sandi awal <span className="font-mono">Del@&lt;NIM/NIP&gt;</span>.
              </p>
            </div>

            <button type="submit" disabled={loading || isBlocked} className="btn-primary w-full py-2.5">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Memeriksa…
                </>
              ) : isBlocked ? (
                <span className="font-mono">Tunggu {rateLimitSeconds}s</span>
              ) : (
                "Masuk"
              )}
            </button>
          </form>

          <div className="mt-10 flex items-center justify-between border-t border-slate-200 pt-5 text-xs text-slate-500">
            <span>© FITE Institut Teknologi Del</span>
            <Link href="/status" className="font-medium hover:text-accent-700">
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
        <div className="grid min-h-screen lg:grid-cols-[5fr_6fr]">
          <div className="hidden bg-navy lg:block" />
          <div className="mx-auto w-full max-w-sm space-y-4 self-center px-6">
            <div className="skeleton h-7 w-24" />
            <div className="skeleton h-10" />
            <div className="skeleton h-10" />
            <div className="skeleton h-10" />
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
