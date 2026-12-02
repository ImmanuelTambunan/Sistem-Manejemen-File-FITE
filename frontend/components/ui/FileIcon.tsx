const COLORS: Record<string, string> = {
  pdf: "bg-red-50 text-red-700",
  docx: "bg-blue-50 text-blue-700",
  xlsx: "bg-emerald-50 text-emerald-700",
  pptx: "bg-orange-50 text-orange-700",
  zip: "bg-violet-50 text-violet-700",
  png: "bg-teal-50 text-teal-700",
  jpg: "bg-teal-50 text-teal-700",
};

export default function FileIcon({ ext, size = "md" }: { ext: string; size?: "md" | "lg" }) {
  const e = (ext || "").toLowerCase();
  const dims = size === "lg" ? "h-12 w-12 text-xs" : "h-9 w-9 text-[11.5px]";
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-lg font-mono font-medium uppercase ${dims} ${
        COLORS[e] || "bg-slate-100 text-slate-600"
      }`}
      aria-hidden
    >
      {e.slice(0, 4) || "file"}
    </div>
  );
}
