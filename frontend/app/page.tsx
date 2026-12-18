"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function RootPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (user) {
        if (user.must_change_password) {
          router.replace("/ganti-sandi");
        } else {
          router.replace("/dashboard");
        }
      } else {
        router.replace("/login");
      }
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas" role="status" aria-label="Memuat SIFITE">
      <div className="flex flex-col items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-navy font-heading text-sm font-extrabold text-white">
          FI
        </span>
        <div className="skeleton h-1.5 w-28 rounded-full" />
      </div>
    </div>
  );
}
