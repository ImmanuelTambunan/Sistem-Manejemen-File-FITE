import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebounce } from "@/lib/hooks";

describe("useDebounce", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("menahan nilai baru sampai jeda berakhir", () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: "a" } });
    expect(result.current).toBe("a");

    rerender({ v: "ab" });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe("a");

    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("ab");
  });

  it("mereset timer setiap kali nilai berubah", () => {
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), { initialProps: { v: "" } });
    for (const v of ["l", "la", "lap", "lapo"]) {
      rerender({ v });
      act(() => vi.advanceTimersByTime(200));
    }
    expect(result.current).toBe("");
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe("lapo");
  });
});

/** Komponen kecil yang meniru pola pencarian di halaman Berkas/Publik. */
function SearchBox({ onSearch }: { onSearch: (q: string) => void }) {
  const [q, setQ] = useState("");
  const debouncedQ = useDebounce(q.trim(), 300);
  useEffect(() => {
    onSearch(debouncedQ);
  }, [debouncedQ, onSearch]);
  return <input aria-label="Cari berkas" value={q} onChange={(e) => setQ(e.target.value)} />;
}

describe("pencarian dengan debounce", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it("hanya memanggil API sekali setelah pengguna berhenti mengetik", async () => {
    const onSearch = vi.fn();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<SearchBox onSearch={onSearch} />);
    expect(onSearch).toHaveBeenCalledTimes(1); // muatan awal (query kosong)

    await user.type(screen.getByLabelText("Cari berkas"), "  skripsi ");
    expect(onSearch).toHaveBeenCalledTimes(1);

    act(() => vi.advanceTimersByTime(300));
    expect(onSearch).toHaveBeenCalledTimes(2);
    expect(onSearch).toHaveBeenLastCalledWith("skripsi");
  });
});
