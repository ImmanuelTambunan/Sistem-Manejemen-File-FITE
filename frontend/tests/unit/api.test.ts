import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch, getAccessToken, getApiUrl, refreshAccessToken, setAccessToken, setOnUnauthorized } from "@/lib/api";

const BASE = "http://localhost:8080";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("getApiUrl", () => {
  it("menambahkan prefix /api/v1 bila belum ada", () => {
    expect(getApiUrl("/auth/me")).toBe(`${BASE}/api/v1/auth/me`);
    expect(getApiUrl("documents")).toBe(`${BASE}/api/v1/documents`);
  });
  it("tidak menggandakan prefix dan membiarkan healthz/readyz", () => {
    expect(getApiUrl("/api/v1/documents")).toBe(`${BASE}/api/v1/documents`);
    expect(getApiUrl("/healthz")).toBe(`${BASE}/healthz`);
    expect(getApiUrl("/readyz")).toBe(`${BASE}/readyz`);
  });
  it("membiarkan URL absolut", () => {
    expect(getApiUrl("https://contoh.id/x")).toBe("https://contoh.id/x");
  });
});

describe("apiFetch", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    setAccessToken(null);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("mengirim token Bearer dan Content-Type JSON", async () => {
    setAccessToken("tok-1");
    fetchMock.mockResolvedValueOnce(json(200, { success: true, message: "ok", data: { id: 1 } }));

    const res = await apiFetch("/documents", { method: "POST", body: JSON.stringify({ a: 1 }) });

    expect(res.data).toEqual({ id: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${BASE}/api/v1/documents`);
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer tok-1");
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(init.credentials).toBe("include");
  });

  it("tidak mengirim Authorization saat skipAuth", async () => {
    setAccessToken("tok-1");
    fetchMock.mockResolvedValueOnce(json(200, { success: true, message: "ok", data: null }));
    await apiFetch("/auth/login", { method: "POST", skipAuth: true, body: "{}" });
    expect((fetchMock.mock.calls[0][1].headers as Headers).has("Authorization")).toBe(false);
  });

  it("menyegarkan token sekali saat 401 lalu mengulang permintaan", async () => {
    setAccessToken("lama");
    fetchMock
      .mockResolvedValueOnce(json(401, { success: false, message: "expired" }))
      .mockResolvedValueOnce(json(200, { success: true, message: "ok", data: { access_token: "baru" } }))
      .mockResolvedValueOnce(json(200, { success: true, message: "ok", data: [1, 2] }));

    const res = await apiFetch("/documents");

    expect(res.data).toEqual([1, 2]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe(`${BASE}/api/v1/auth/refresh`);
    expect((fetchMock.mock.calls[2][1].headers as Headers).get("Authorization")).toBe("Bearer baru");
    expect(getAccessToken()).toBe("baru");
  });

  it("memanggil callback unauthorized bila refresh gagal", async () => {
    const onUnauthorized = vi.fn();
    setOnUnauthorized(onUnauthorized);
    fetchMock
      .mockResolvedValueOnce(json(401, { success: false, message: "expired" }))
      .mockResolvedValueOnce(json(401, { success: false, message: "refresh invalid" }));

    await expect(apiFetch("/documents")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it("melempar galat berisi status, code, dan errors dari server", async () => {
    fetchMock.mockResolvedValueOnce(
      json(422, { success: false, message: "Validasi gagal", code: "VALIDATION", errors: { title: ["wajib"] } }),
    );
    await expect(apiFetch("/documents", { method: "POST", body: "{}" })).rejects.toMatchObject({
      message: "Validasi gagal",
      status: 422,
      code: "VALIDATION",
      errors: { title: ["wajib"] },
    });
  });
});

describe("refreshAccessToken", () => {
  const fetchMock = vi.fn();
  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it("menggabungkan panggilan bersamaan menjadi satu permintaan refresh", async () => {
    let resolve!: (r: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)));

    const a = refreshAccessToken();
    const b = refreshAccessToken();
    resolve(json(200, { success: true, message: "ok", data: { access_token: "tunggal" } }));

    expect(await a).toBe("tunggal");
    expect(await b).toBe("tunggal");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("dapat melakukan refresh baru setelah yang sebelumnya selesai", async () => {
    fetchMock
      .mockResolvedValueOnce(json(200, { success: true, message: "ok", data: { access_token: "t1" } }))
      .mockResolvedValueOnce(json(200, { success: true, message: "ok", data: { access_token: "t2" } }));
    expect(await refreshAccessToken()).toBe("t1");
    expect(await refreshAccessToken()).toBe("t2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
