import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginAs, samplePdf, uniqueTitle } from "./helpers";

/**
 * Alur bisnis utama SIFITE:
 * mahasiswa unggah → berkas menunggu verifikasi (belum publik) → BAAK menyetujui → tampil di Explorer Publik.
 */
test.describe.serial("Unggah → verifikasi BAAK → Explorer Publik", () => {
  const title = uniqueTitle("Proposal TA E2E");

  test("mahasiswa mengunggah berkas yang otomatis diajukan publik", async ({ browser }) => {
    const { context, page } = await loginAs(browser, ACCOUNTS.mahasiswa);
    await page.goto("/berkas");
    await page.getByRole("button", { name: "Unggah berkas" }).first().click();

    const dialog = page.getByRole("dialog", { name: "Unggah berkas" });
    await expect(dialog.getByText("Publik (Menunggu Verifikasi BAAK)")).toBeVisible();
    await expect(dialog.getByRole("radio")).toHaveCount(0);

    await dialog.locator('input[type="file"]').setInputFiles(samplePdf("proposal-ta.pdf"));
    await expect(dialog.getByText("proposal-ta.pdf")).toBeVisible();
    await dialog.getByLabel("Judul berkas").fill(title);
    await dialog.getByLabel("Kategori").selectOption({ label: "Proposal TA/PA" });
    await dialog.getByRole("button", { name: "Unggah", exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("Menunggu verifikasi BAAK sebelum tampil publik.")).toBeVisible();
    await page.getByLabel("Cari berkas").fill(title);
    await expect(page.getByText(title).first()).toBeVisible();
    await context.close();
  });

  test("berkas yang belum diverifikasi tidak tampil di Explorer Publik", async ({ browser }) => {
    const { context, page } = await loginAs(browser, ACCOUNTS.mahasiswaLain);
    await page.goto("/publik");
    await page.getByLabel("Cari berkas publik").fill(title);
    await expect(page.getByText(title)).toHaveCount(0);
    await context.close();
  });

  test("BAAK menyetujui pengajuan di halaman Verifikasi", async ({ browser }) => {
    const { context, page } = await loginAs(browser, ACCOUNTS.baak);
    await page.goto("/verifikasi");
    const row = page.getByRole("main").getByRole("listitem").filter({ hasText: title });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Setujui" }).click();

    const confirm = page.getByRole("dialog", { name: "Setujui berkas ini?" });
    await confirm.getByRole("button", { name: "Setujui" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: title })).toHaveCount(0);
    await context.close();
  });

  test("berkas yang disetujui tampil di Explorer Publik untuk pengguna lain", async ({ browser }) => {
    const { context, page } = await loginAs(browser, ACCOUNTS.mahasiswaLain);
    await page.goto("/publik");
    await page.getByLabel("Cari berkas publik").fill(title);
    await expect(page.getByText(title).first()).toBeVisible();
    await context.close();
  });

  test("pemilik melihat status Disetujui pada detail berkas", async ({ browser }) => {
    const { context, page } = await loginAs(browser, ACCOUNTS.mahasiswa);
    await page.goto("/berkas");
    await page.getByLabel("Cari berkas").fill(title);
    await page.getByRole("link", { name: title }).first().click();
    await expect(page).toHaveURL(/\/berkas\/\d+$/);
    await expect(page.getByText(/Disetujui/).first()).toBeVisible();
    await context.close();
  });
});
