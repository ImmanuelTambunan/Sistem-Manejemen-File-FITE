/**
 * Konfigurasi Next.js SIFITE.
 *
 * Frontend dan API sengaja dibuat satu origin: browser hanya berbicara dengan
 * Next.js, lalu Next.js meneruskan /api/*, /healthz, dan /readyz ke backend Go.
 * Cookie refresh_token memakai SameSite=Strict dan Path=/api/v1/auth, sehingga
 * login hanya stabil bila frontend dan API berada di origin yang sama.
 *
 * API_INTERNAL_URL dibaca saat `next build` (rewrites dibekukan ke dalam build),
 * jadi set variabel ini sebelum build, bukan hanya saat runtime.
 */
const apiInternalUrl = (process.env.API_INTERNAL_URL || "http://localhost:8080").replace(/\/+$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // Unggah/unduh berkas 10 MB lewat proxy bisa lebih dari 30 detik bawaan.
    proxyTimeout: 120_000,
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiInternalUrl}/api/:path*` },
      { source: "/healthz", destination: `${apiInternalUrl}/healthz` },
      { source: "/readyz", destination: `${apiInternalUrl}/readyz` },
    ];
  },
};

export default nextConfig;
