import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Modal from "@/components/ui/Modal";
import Pagination from "@/components/ui/Pagination";
import { VerificationBadge, VisibilityBadge } from "@/components/ui/StatusBadge";

describe("Modal", () => {
  it("tidak merender apa pun saat tertutup", () => {
    render(<Modal open={false} onClose={() => {}} title="Judul" />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("dapat ditutup lewat tombol Tutup dan tombol Escape", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose} title="Hapus berkas" description="Tindakan ini permanen">
        isi
      </Modal>,
    );
    expect(screen.getByRole("dialog", { name: "Hapus berkas" })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    await userEvent.click(screen.getByRole("button", { name: "Tutup" }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("tidak bisa ditutup saat dismissible=false (mis. sedang mengunggah)", () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} title="Mengunggah" dismissible={false} />);
    expect(screen.queryByRole("button", { name: "Tutup" })).not.toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("Pagination", () => {
  it("tersembunyi bila tidak ada data", () => {
    const { container } = render(<Pagination page={1} totalPages={0} total={0} shown={0} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("menampilkan halaman ringkas dengan elipsis dan menandai halaman aktif", () => {
    render(<Pagination page={5} totalPages={10} total={200} shown={20} onChange={() => {}} noun="berkas" />);
    const nums = screen.getAllByRole("button").map((b) => b.textContent).filter((t) => t && /^\d+$/.test(t));
    expect(nums).toEqual(["1", "4", "5", "6", "10"]);
    expect(screen.getAllByText("…")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "5" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText(/berkas/)).toBeInTheDocument();
  });

  it("menonaktifkan tombol Sebelumnya di halaman pertama dan memanggil onChange", async () => {
    const onChange = vi.fn();
    render(<Pagination page={1} totalPages={3} total={60} shown={20} onChange={onChange} />);
    expect(screen.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    await userEvent.click(screen.getByRole("button", { name: "3" }));
    expect(onChange.mock.calls).toEqual([[2], [3]]);
  });
});

describe("StatusBadge", () => {
  it.each([
    ["approved", "Disetujui", "Disetujui BAAK"],
    ["pending", "Menunggu", "Menunggu Verifikasi BAAK"],
    ["rejected", "Ditolak", "Ditolak BAAK"],
  ])("status %s", (status, short, long) => {
    const { rerender } = render(<VerificationBadge status={status} />);
    expect(screen.getByText(short)).toBeInTheDocument();
    rerender(<VerificationBadge status={status} long />);
    expect(screen.getByText(long)).toBeInTheDocument();
  });

  it("tidak merender badge untuk status kosong", () => {
    const { container } = render(<VerificationBadge status={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("VisibilityBadge membedakan Publik dan Privat", () => {
    const { rerender } = render(<VisibilityBadge visibility="public" />);
    expect(screen.getByText("Publik")).toBeInTheDocument();
    rerender(<VisibilityBadge visibility="private" />);
    expect(screen.getByText("Privat")).toBeInTheDocument();
  });
});
