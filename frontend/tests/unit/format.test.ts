import { afterEach, describe, expect, it, vi } from "vitest";
import { errMessage, formatBytes, formatDate, formatSize, ROLE_LABEL, timeAgo } from "@/lib/format";

describe("formatBytes", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1.0 KB"],
    [1536, "1.5 KB"],
    [10 * 1024 * 1024, "10.00 MB"],
  ])("%d byte → %s", (input, expected) => {
    expect(formatBytes(input)).toBe(expected);
  });
});

describe("formatSize (KB)", () => {
  it("menangani nilai kosong", () => {
    expect(formatSize(null)).toBe("0 KB");
    expect(formatSize(undefined)).toBe("0 KB");
    expect(formatSize(0)).toBe("0 KB");
  });
  it("tetap KB di bawah 1024 dan berubah ke MB di atasnya", () => {
    expect(formatSize(512)).toBe("512 KB");
    expect(formatSize(2048)).toBe("2.00 MB");
  });
});

describe("formatDate", () => {
  it("mengembalikan '-' untuk input kosong atau tidak valid", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate("bukan-tanggal")).toBe("-");
  });
  it("memformat tanggal dengan locale id-ID", () => {
    const out = formatDate("2026-08-17T10:00:00Z");
    expect(out).toMatch(/2026/);
    expect(out).toMatch(/Agu/);
  });
});

describe("timeAgo", () => {
  afterEach(() => vi.useRealTimers());

  it("menghasilkan label relatif berbahasa Indonesia", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
    expect(timeAgo("2026-12-02T11:59:30Z")).toBe("baru saja");
    expect(timeAgo("2026-12-02T11:45:00Z")).toBe("15 menit lalu");
    expect(timeAgo("2026-12-02T09:00:00Z")).toBe("3 jam lalu");
    expect(timeAgo("2026-11-30T12:00:00Z")).toBe("2 hari lalu");
    expect(timeAgo(null)).toBe("-");
  });
});

describe("errMessage", () => {
  it("mengutamakan pesan dari body API", () => {
    expect(errMessage({ data: { message: "Email sudah dipakai" }, message: "HTTP 409" })).toBe("Email sudah dipakai");
  });
  it("memakai Error.message lalu fallback", () => {
    expect(errMessage(new Error("Timeout"))).toBe("Timeout");
    expect(errMessage(undefined, "Gagal")).toBe("Gagal");
  });
});

it("ROLE_LABEL mencakup keenam peran", () => {
  expect(Object.keys(ROLE_LABEL)).toHaveLength(6);
  expect(ROLE_LABEL.baak).toBe("BAAK");
});
