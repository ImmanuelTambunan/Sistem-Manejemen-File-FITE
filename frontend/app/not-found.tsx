import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import EmptyState from "@/components/ui/EmptyState";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <div>
        <p className="text-center font-mono text-sm text-accent-700">404</p>
        <EmptyState
          variant="search"
          title="Halaman tidak ditemukan"
          description="Tautan yang Anda buka tidak tersedia atau sudah dipindahkan."
          action={
            <Link href="/dashboard" className="btn-primary">
              <ArrowLeft className="h-4 w-4" /> Kembali ke Dashboard
            </Link>
          }
        />
      </div>
    </div>
  );
}
