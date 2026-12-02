const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export default async function globalSetup() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${API}/healthz`);
      if (res.ok) return;
    } catch {
      // backend belum siap
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(
    `Backend tidak dapat dihubungi di ${API}/healthz. Jalankan API Go (STORAGE_DRIVER=memory) dan MySQL terlebih dahulu.`,
  );
}
