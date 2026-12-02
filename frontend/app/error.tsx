"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Global Error:", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div className="max-w-md text-center">
        <p className="font-mono text-sm text-accent-700">500</p>
        <h1 className="mt-2 text-2xl font-bold">Terjadi kesalahan</h1>
        <p className="mt-2 text-sm text-slate-500">
          Halaman ini gagal dimuat. Coba muat ulang; bila berulang, hubungi administrator SIFITE.
        </p>
        {error.digest && <p className="data-mono mt-3">Kode: {error.digest}</p>}
        <button onClick={() => reset()} className="btn-primary mt-6">
          <RefreshCw className="h-4 w-4" /> Coba lagi
        </button>
      </div>
    </div>
  );
}
