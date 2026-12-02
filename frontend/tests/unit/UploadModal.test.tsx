import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UploadModal from "@/components/UploadModal";

const { authState, apiGet, uploadWithProgress, toast } = vi.hoisted(() => ({
  authState: { user: null as any },
  apiGet: vi.fn(),
  uploadWithProgress: vi.fn(),
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), message: vi.fn(), warning: vi.fn() }),
}));

vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: authState.user }) }));
vi.mock("@/lib/api", () => ({ api: { get: apiGet }, uploadWithProgress }));
vi.mock("sonner", () => ({ toast }));

const CATEGORIES = [
  { id: 1, name: "Tugas Akhir", allowed_roles: ["mahasiswa"] },
  { id: 2, name: "SK Dekan", allowed_roles: ["baak", "super_admin"] },
  { id: 3, name: "Umum", allowed_roles: [] },
];
const PRODIS = [
  { id: 10, code: "IF", name: "Informatika", is_active: true },
  { id: 11, code: "SI", name: "Sistem Informasi", is_active: true },
  { id: 12, code: "XX", name: "Prodi Nonaktif", is_active: false },
];

function makeUser(role: string, prodi: any = { id: 10, code: "IF", name: "Informatika" }) {
  return { id: 7, name: "Uji", email: "uji@del.ac.id", role, role_label: role, prodi, is_active: true, must_change_password: false };
}

function pdf(name = "laporan-akhir.pdf", size = 2048) {
  const f = new File(["%PDF-1.4"], name, { type: "application/pdf" });
  Object.defineProperty(f, "size", { value: size });
  return f;
}

function fileInput() {
  return document.querySelector('input[type="file"]') as HTMLInputElement;
}

function renderModal() {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  render(<UploadModal isOpen onClose={onClose} onSuccess={onSuccess} />);
  return { onClose, onSuccess };
}

beforeEach(() => {
  apiGet.mockImplementation((url: string) =>
    Promise.resolve({ success: true, message: "ok", data: url.includes("categories") ? CATEGORIES : PRODIS }),
  );
});

describe("UploadModal — mahasiswa", () => {
  beforeEach(() => {
    authState.user = makeUser("mahasiswa");
  });

  it("mengunci visibilitas ke Publik dan tidak menampilkan pilihan Privat", async () => {
    renderModal();
    expect(await screen.findByText("Publik (Menunggu Verifikasi BAAK)")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByText("Privat")).not.toBeInTheDocument();
  });

  it("hanya menampilkan kategori yang diizinkan untuk peran mahasiswa", async () => {
    renderModal();
    const select = await screen.findByLabelText("Kategori");
    await waitFor(() => expect(select).toHaveDisplayValue("Tugas Akhir"));
    const options = Array.from((select as HTMLSelectElement).options).map((o) => o.text);
    expect(options).toEqual(["Tugas Akhir", "Umum"]);
  });

  it("tidak menampilkan kolom khusus BAAK (ID subjek, tanggal arsip)", async () => {
    renderModal();
    await screen.findByLabelText("Kategori");
    expect(screen.queryByLabelText(/ID pengguna subjek/)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Tanggal arsip/)).not.toBeInTheDocument();
  });

  it("mengirim visibility=public walaupun state awal berbeda", async () => {
    uploadWithProgress.mockResolvedValue({ success: true, message: "Berkas diunggah", data: { verification_status: "pending" } });
    const user = userEvent.setup();
    const { onSuccess, onClose } = renderModal();
    await waitFor(() => expect(screen.getByLabelText("Kategori")).toHaveDisplayValue("Tugas Akhir"));

    await user.upload(fileInput(), pdf());
    expect(screen.getByLabelText("Judul berkas")).toHaveValue("laporan-akhir");
    await user.click(screen.getByRole("button", { name: /^Unggah$/ }));

    await waitFor(() => expect(uploadWithProgress).toHaveBeenCalledTimes(1));
    const [url, fd] = uploadWithProgress.mock.calls[0] as [string, FormData];
    expect(url).toBe("/api/v1/documents");
    expect(fd.get("visibility")).toBe("public");
    expect(fd.get("title")).toBe("laporan-akhir");
    expect(fd.get("category_id")).toBe("1");
    expect(fd.get("prodi_id")).toBe("10");
    expect(fd.has("subject_user_id")).toBe(false);
    expect(toast.success).toHaveBeenCalledWith(
      "Berkas diunggah",
      expect.objectContaining({ description: expect.stringMatching(/verifikasi BAAK/) }),
    );
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

describe("UploadModal — validasi berkas", () => {
  beforeEach(() => {
    authState.user = makeUser("dosen");
  });

  it("menolak ekstensi yang tidak didukung", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderModal();
    await user.upload(fileInput(), new File(["x"], "virus.exe"));
    expect(await screen.findByText(/Format \.exe tidak didukung/)).toBeInTheDocument();
  });

  it("menolak berkas di atas 10 MB", async () => {
    const user = userEvent.setup();
    renderModal();
    await user.upload(fileInput(), pdf("besar.pdf", 11 * 1024 * 1024));
    expect(await screen.findByText(/melebihi batas 10 MB/)).toBeInTheDocument();
  });

  it("menampilkan galat field saat dikirim tanpa berkas dan judul", async () => {
    const user = userEvent.setup();
    renderModal();
    await waitFor(() => expect(screen.getByLabelText("Kategori")).toHaveDisplayValue("Umum"));
    await user.click(screen.getByRole("button", { name: /^Unggah$/ }));
    expect(screen.getByText("Pilih berkas yang akan diunggah.")).toBeInTheDocument();
    expect(screen.getByText("Judul berkas wajib diisi.")).toBeInTheDocument();
    expect(uploadWithProgress).not.toHaveBeenCalled();
  });

  it("dosen dapat memilih Privat atau Publik (default Privat)", async () => {
    const user = userEvent.setup();
    renderModal();
    const radios = await screen.findAllByRole("radio");
    expect(radios).toHaveLength(2);
    expect(radios[0]).toBeChecked();
    await user.click(screen.getByText("Publik"));
    expect(radios[1]).toBeChecked();
  });

  it("memetakan galat validasi server ke field", async () => {
    uploadWithProgress.mockRejectedValue(
      Object.assign(new Error("Validasi gagal"), { status: 422, errors: { title: ["Judul sudah dipakai"] } }),
    );
    const user = userEvent.setup();
    renderModal();
    await waitFor(() => expect(screen.getByLabelText("Kategori")).toHaveDisplayValue("Umum"));
    await user.upload(fileInput(), pdf());
    await user.click(screen.getByRole("button", { name: /^Unggah$/ }));
    expect(await screen.findByText("Judul sudah dipakai")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith("Unggahan gagal", { description: "Validasi gagal" });
  });
});

describe("UploadModal — BAAK", () => {
  beforeEach(() => {
    authState.user = makeUser("baak", null);
  });

  it("menampilkan prodi aktif saja dan mewajibkan prodi bila tanpa subjek", async () => {
    const user = userEvent.setup();
    renderModal();
    const prodi = await screen.findByLabelText("Program studi");
    await waitFor(() => expect((prodi as HTMLSelectElement).options).toHaveLength(3));
    expect(screen.queryByText(/Prodi Nonaktif/)).not.toBeInTheDocument();

    await user.upload(fileInput(), pdf());
    await user.click(screen.getByRole("button", { name: /^Unggah$/ }));
    expect(screen.getByText("Program studi wajib dipilih.")).toBeInTheDocument();
    expect(uploadWithProgress).not.toHaveBeenCalled();
  });

  it("mengirim subject_user_id (hanya angka) atas nama pengguna lain", async () => {
    uploadWithProgress.mockResolvedValue({ success: true, message: "ok", data: {} });
    const user = userEvent.setup();
    renderModal();
    await waitFor(() => expect(screen.getByLabelText("Kategori")).toHaveDisplayValue("SK Dekan"));
    await user.upload(fileInput(), pdf());
    await user.type(screen.getByLabelText(/ID pengguna subjek/), "1a2");
    expect(screen.getByLabelText(/ID pengguna subjek/)).toHaveValue("12");
    await user.click(screen.getByRole("button", { name: /^Unggah$/ }));

    await waitFor(() => expect(uploadWithProgress).toHaveBeenCalled());
    const fd = uploadWithProgress.mock.calls[0][1] as FormData;
    expect(fd.get("subject_user_id")).toBe("12");
    expect(fd.get("visibility")).toBe("private");
  });
});
