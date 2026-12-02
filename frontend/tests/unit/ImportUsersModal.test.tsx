import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ImportUsersModal from "@/components/ImportUsersModal";

const { downloadBlob, uploadWithProgress, saveBlob, toast } = vi.hoisted(() => ({
  downloadBlob: vi.fn(),
  uploadWithProgress: vi.fn(),
  saveBlob: vi.fn(),
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), warning: vi.fn(), message: vi.fn() }),
}));

vi.mock("@/lib/api", () => ({ api: { downloadBlob }, uploadWithProgress }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/format", async (orig) => ({ ...(await orig<typeof import("@/lib/format")>()), saveBlob }));

const csv = (name = "pengguna.csv", content = "nim_nip,name,email,role_key,prodi_code\n") =>
  new File([content], name, { type: "text/csv" });

function setup() {
  const onClose = vi.fn();
  const onImported = vi.fn();
  render(<ImportUsersModal open onClose={onClose} onImported={onImported} />);
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  return { onClose, onImported, input, user: userEvent.setup({ applyAccept: false }) };
}

describe("ImportUsersModal", () => {
  beforeEach(() => {
    uploadWithProgress.mockReset();
  });

  it("tombol impor nonaktif sebelum berkas dipilih", () => {
    setup();
    expect(screen.getByRole("button", { name: /Impor pengguna/ })).toBeDisabled();
  });

  it("menolak berkas selain .csv", async () => {
    const { input, user } = setup();
    await user.upload(input, new File(["x"], "data.xlsx"));
    expect(screen.getByText(/harus berformat \.csv/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Impor pengguna/ })).toBeDisabled();
  });

  it("menolak CSV di atas ±900 KB", async () => {
    const { input, user } = setup();
    const big = csv();
    Object.defineProperty(big, "size", { value: 901 * 1024 });
    await user.upload(input, big);
    expect(screen.getByText(/maksimal ±900 KB/)).toBeInTheDocument();
  });

  it("menampilkan ringkasan sukses penuh", async () => {
    uploadWithProgress.mockResolvedValue({
      success: true,
      message: "ok",
      data: { total_rows: 3, imported: 3, failed: 0, skipped: [] },
    });
    const { input, user, onImported } = setup();
    await user.upload(input, csv());
    expect(screen.getByText("pengguna.csv")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Impor pengguna/ }));

    expect(await screen.findByText("Semua baris berhasil diimpor.")).toBeInTheDocument();
    expect(uploadWithProgress).toHaveBeenCalledWith("/api/v1/admin/users/import", expect.any(FormData), expect.any(Function));
    expect(onImported).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("3 akun berhasil dibuat");
  });

  it("menampilkan tabel baris yang dilewati saat impor sebagian", async () => {
    uploadWithProgress.mockResolvedValue({
      success: true,
      message: "ok",
      data: {
        total_rows: 3,
        imported: 1,
        failed: 2,
        skipped: [
          { row: 2, nim_nip: "11S22001", email: "dup@del.ac.id", reason: "email sudah terdaftar" },
          { row: 3, nim_nip: "", email: "", reason: "nim_nip wajib diisi" },
        ],
      },
    });
    const { input, user } = setup();
    await user.upload(input, csv());
    await user.click(screen.getByRole("button", { name: /Impor pengguna/ }));

    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3); // header + 2 baris
    expect(within(rows[1]).getByText("email sudah terdaftar")).toBeInTheDocument();
    expect(within(rows[2]).getAllByText("-")).toHaveLength(2);
    expect(toast.warning).toHaveBeenCalledWith(
      "Impor selesai: 1 berhasil, 2 dilewati",
      expect.anything(),
    );
  });

  it("tidak memanggil onImported bila tidak ada akun yang dibuat", async () => {
    uploadWithProgress.mockResolvedValue({
      success: true,
      message: "ok",
      data: { total_rows: 1, imported: 0, failed: 1, skipped: [{ row: 2, nim_nip: "x", email: "x", reason: "role tidak valid" }] },
    });
    const { input, user, onImported } = setup();
    await user.upload(input, csv());
    await user.click(screen.getByRole("button", { name: /Impor pengguna/ }));
    await screen.findByText("role tidak valid");
    expect(onImported).not.toHaveBeenCalled();
  });

  it("menampilkan pesan galat server bila impor gagal", async () => {
    uploadWithProgress.mockRejectedValue(Object.assign(new Error("Header CSV tidak sesuai"), { status: 400 }));
    const { input, user } = setup();
    await user.upload(input, csv());
    await user.click(screen.getByRole("button", { name: /Impor pengguna/ }));
    expect(await screen.findByText("Header CSV tidak sesuai")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("Impor CSV gagal", { description: "Header CSV tidak sesuai" });
  });

  it("'Impor berkas lain' mengembalikan ke langkah pilih berkas", async () => {
    uploadWithProgress.mockResolvedValue({ success: true, message: "ok", data: { total_rows: 1, imported: 1, failed: 0, skipped: [] } });
    const { input, user } = setup();
    await user.upload(input, csv());
    await user.click(screen.getByRole("button", { name: /Impor pengguna/ }));
    await user.click(await screen.findByRole("button", { name: "Impor berkas lain" }));
    expect(screen.getByText("Pilih atau tarik berkas .csv")).toBeInTheDocument();
  });

  it("mengunduh template dari server, atau memakai template bawaan bila gagal", async () => {
    const { user } = setup();
    downloadBlob.mockResolvedValueOnce(new Blob(["server"]));
    await user.click(screen.getByRole("button", { name: /Unduh template CSV/ }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledTimes(1));

    downloadBlob.mockRejectedValueOnce(new Error("404"));
    await user.click(screen.getByRole("button", { name: /Unduh template CSV/ }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledTimes(2));
    const [fallback, name] = saveBlob.mock.calls[1] as [Blob, string];
    expect(name).toBe("template-import-pengguna.csv");
    expect(fallback.size).toBeGreaterThan(0);
    expect(fallback.type).toBe("text/csv");
    expect(await readBlob(fallback)).toMatch(/^nim_nip,name,email,role_key,prodi_code/);
  });
});

function readBlob(b: Blob): Promise<string> {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(b);
  });
}
