import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  page,
  totalPages,
  total,
  shown,
  onChange,
  noun = "data",
}: {
  page: number;
  totalPages: number;
  total: number;
  shown: number;
  onChange: (p: number) => void;
  noun?: string;
}) {
  if (total === 0) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1,
  );
  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <span className="text-slate-500">
        Menampilkan <span className="font-mono text-slate-700">{shown}</span> dari{" "}
        <span className="font-mono text-slate-700">{total}</span> {noun}
      </span>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Paginasi">
          <button className="btn-icon" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Sebelumnya">
            <ChevronLeft className="h-4 w-4" />
          </button>
          {pages.map((p, i) => (
            <React.Fragment key={p}>
              {i > 0 && pages[i - 1] !== p - 1 && <span className="px-1 text-slate-400">…</span>}
              <button
                onClick={() => onChange(p)}
                aria-current={p === page ? "page" : undefined}
                className={`h-8 min-w-8 rounded-md px-2 font-mono text-xs transition-colors ${
                  p === page ? "bg-navy text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {p}
              </button>
            </React.Fragment>
          ))}
          <button
            className="btn-icon"
            disabled={page >= totalPages}
            onClick={() => onChange(page + 1)}
            aria-label="Berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </nav>
      )}
    </div>
  );
}
