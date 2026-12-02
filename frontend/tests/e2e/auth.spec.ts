import { expect, test } from "@playwright/test";
import { ACCOUNTS, login } from "./helpers";

test.describe("Autentikasi", () => {
  test("pengguna yang belum masuk diarahkan ke halaman login", async ({ page }) => {
    await page.goto("/berkas");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();
  });

  test("sandi salah menampilkan pesan galat", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ACCOUNTS.dosen);
    await page.locator("#password").fill("SandiSalah123!");
    await page.getByRole("button", { name: "Masuk", exact: true }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("login berhasil, sesi bertahan setelah muat ulang, lalu keluar", async ({ page }) => {
    await login(page, ACCOUNTS.dosen);
    await expect(page.getByText("Dosen Informatika").first()).toBeVisible();

    // Access token disimpan di memori; reload harus memulihkan sesi lewat cookie refresh.
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("Dosen Informatika").first()).toBeVisible();

    await page.getByRole("button", { name: "Keluar" }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("mahasiswa tidak dapat membuka halaman verifikasi dan admin", async ({ page }) => {
    await login(page, ACCOUNTS.mahasiswa);
    for (const path of ["/verifikasi", "/admin/pengguna"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: "Akses ditolak" })).toBeVisible();
    }
  });
});
