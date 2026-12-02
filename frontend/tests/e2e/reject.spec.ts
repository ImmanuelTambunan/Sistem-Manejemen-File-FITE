import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginAs, samplePdf, uniqueTitle } from "./helpers";

test("BAAK menolak pengajuan dengan alasan dan berkas tetap tidak publik", async ({ browser }) => {
  const title = uniqueTitle("Berkas Yudisium E2E");

  const mhs = await loginAs(browser, ACCOUNTS.mahasiswa);
  await mhs.page.goto("/berkas");
  await mhs.page.getByRole("button", { name: "Unggah berkas" }).first().click();
  const dialog = mhs.page.getByRole("dialog", { name: "Unggah berkas" });
  await dialog.locator('input[type="file"]').setInputFiles(samplePdf("yudisium.pdf"));
  await dialog.getByLabel("Judul berkas").fill(title);
  await dialog.getByLabel("Kategori").selectOption({ label: "Berkas Yudisium" });
  await dialog.getByRole("button", { name: "Unggah", exact: true }).click();
  await expect(dialog).toBeHidden();

  const baak = await loginAs(browser, ACCOUNTS.baak);
  await baak.page.goto("/verifikasi");
  const row = baak.page.getByRole("main").getByRole("listitem").filter({ hasText: title });
  await row.getByRole("button", { name: "Tolak" }).click();

  const reject = baak.page.getByRole("dialog", { name: "Tolak pengajuan" });
  // Alasan wajib diisi
  await reject.getByRole("button", { name: "Tolak berkas" }).click();
  await expect(reject).toBeVisible();
  await reject.getByLabel("Alasan penolakan").fill("Format sampul tidak sesuai pedoman penulisan FITE.");
  await reject.getByRole("button", { name: "Tolak berkas" }).click();
  await expect(reject).toBeHidden();

  await baak.page.getByRole("tab", { name: "Ditolak" }).click();
  await expect(baak.page.getByRole("main").getByRole("listitem").filter({ hasText: title })).toContainText("Format sampul tidak sesuai");
  await baak.context.close();

  await mhs.page.goto("/publik");
  await mhs.page.getByLabel("Cari berkas publik").fill(title);
  await expect(mhs.page.getByText(title)).toHaveCount(0);
  await mhs.context.close();
});
