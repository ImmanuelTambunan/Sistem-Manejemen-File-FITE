# Pengujian E2E (Playwright)

E2E menjalankan **frontend Next.js sungguhan** melawan **backend Go sungguhan** (MySQL 8,
`STORAGE_DRIVER=memory`), sehingga alur yang diuji sama persis dengan yang dipakai pengguna.

| Berkas | Skenario |
| --- | --- |
| `auth.spec.ts` | redirect ke login, sandi salah, sesi bertahan setelah reload, logout, RBAC halaman |
| `upload-verify-public.spec.ts` | mahasiswa unggah → belum publik → BAAK setujui → tampil di Explorer Publik → status di detail |
| `reject.spec.ts` | BAAK menolak dengan alasan wajib, berkas tetap tidak publik |
| `responsive.spec.ts` | (Pixel 7) navigasi bawah ponsel, tanpa scroll horizontal |

## Menjalankan secara lokal

```bash
# 1. MySQL 8
docker run -d --name sifite-mysql -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=fite_arsip -p 3306:3306 mysql:8.0

# 2. Migrasi (termasuk akun uji 000011, sandi Password123!)
cd backend
for f in migrations/*.up.sql; do docker exec -i sifite-mysql mysql -uroot -proot fite_arsip < "$f"; done

# 3. API
DB_DSN="root:root@tcp(127.0.0.1:3306)/fite_arsip?charset=utf8mb4&parseTime=true&loc=UTC" \
JWT_SECRET=rahasia-e2e-minimal-tiga-puluh-dua-byte ALLOWED_ORIGIN=http://localhost:3000 \
STORAGE_DRIVER=memory USER_RATE_LIMIT=1000 go run ./cmd/api

# 4. Tes (server dev Next.js dinyalakan otomatis oleh Playwright)
cd ../frontend
npx playwright install chromium   # sekali saja
npm run test:e2e
npx playwright show-report        # laporan HTML
```

`USER_RATE_LIMIT` dinaikkan karena satu akun uji dipakai berulang kali dalam satu menit;
nilai produksi tetap 60 permintaan/menit/pengguna sesuai SRS.
