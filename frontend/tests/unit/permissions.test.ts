import { describe, expect, it } from "vitest";
import { hasAccess, MENU_ITEMS, type Role } from "@/lib/permissions";

const ALL: Role[] = ["super_admin", "dekan", "baak", "kaprodi", "dosen", "mahasiswa"];

describe("hasAccess (RBAC menu)", () => {
  it("semua peran dapat membuka dashboard, berkas, publik, notifikasi, profil", () => {
    for (const role of ALL) {
      for (const href of ["/dashboard", "/berkas", "/berkas/12", "/publik", "/notifikasi", "/profil"]) {
        expect(hasAccess(role, href), `${role} → ${href}`).toBe(true);
      }
    }
  });

  it("verifikasi hanya untuk BAAK dan Super Admin", () => {
    const allowed = ALL.filter((r) => hasAccess(r, "/verifikasi"));
    expect(allowed.sort()).toEqual(["baak", "super_admin"]);
  });

  it.each(["/admin/pengguna", "/admin/kategori", "/admin/prodi", "/admin/log"])(
    "%s hanya untuk Super Admin",
    (href) => {
      expect(ALL.filter((r) => hasAccess(r, href))).toEqual(["super_admin"]);
    },
  );

  it("rute yang tidak terdaftar di menu tidak diblokir", () => {
    expect(hasAccess("mahasiswa", "/status")).toBe(true);
  });

  it("setiap item menu memiliki minimal satu peran dan href unik", () => {
    const hrefs = MENU_ITEMS.map((m) => m.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    MENU_ITEMS.forEach((m) => expect(m.roles.length).toBeGreaterThan(0));
  });
});
