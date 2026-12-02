import { expect, type Browser, type Page } from "@playwright/test";

export const PASSWORD = process.env.E2E_PASSWORD || "Password123!";

/** Akun uji dari migrasi 000011_seed_test_users. */
export const ACCOUNTS = {
  admin: "admin@del.ac.id",
  baak: "baak@del.ac.id",
  dosen: "dosen.if@del.ac.id",
  mahasiswa: "budi@del.ac.id",
  mahasiswaLain: "iss24034@del.ac.id",
} as const;

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.locator("#password").fill(password);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

/** Buka konteks peramban terpisah (cookie sendiri) yang sudah masuk sebagai `email`. */
export async function loginAs(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, email);
  return { context, page };
}

/** PDF minimal yang valid sehingga lolos pemeriksaan magic bytes di backend. */
export function samplePdf(name: string) {
  const body =
    "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n";
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body) };
}

export function uniqueTitle(prefix: string) {
  return `${prefix} ${Date.now().toString(36)}`;
}
