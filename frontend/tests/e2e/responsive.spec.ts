import { expect, test } from "@playwright/test";
import { ACCOUNTS, login } from "./helpers";

test("tampilan ponsel: navigasi bawah berfungsi tanpa scroll horizontal", async ({ page }) => {
  await login(page, ACCOUNTS.dosen);
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  await expect(nav).toBeVisible();

  await nav.getByRole("link", { name: "Berkas" }).click();
  await expect(page).toHaveURL(/\/berkas$/);
  await nav.getByRole("link", { name: "Publik" }).click();
  await expect(page).toHaveURL(/\/publik$/);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
