# Panduan Deploy SIFITE

Dokumen ini menjelaskan cara menjalankan SIFITE di server sungguhan. Ada tiga pilihan yang sudah disiapkan konfigurasinya:

| Pilihan | Cocok untuk | Biaya kira-kira |
| --- | --- | --- |
| [A. Railway (semua layanan)](#a-railway-semua-layanan) | Paling sedikit langkah, cukup hubungkan repo GitHub | Kredit trial, lalu sekitar US$5/bulan |
| [B. Vercel + Railway](#b-vercel-frontend--railway-backend) | Ingin frontend di Vercel | Vercel gratis, Railway seperti di atas |
| [C. VPS + docker compose](#c-vps-dengan-docker-compose) | Punya server sendiri (VPS kampus, DigitalOcean, dsb.) | Tergantung VPS |

Sebelum deploy, coba dulu semuanya di komputer sendiri dengan [docker compose lokal](#0-uji-di-komputer-sendiri).

---

## Arsitektur singkat

```
Browser ──HTTPS──> Next.js (frontend, port 3000)
                     │  /api/*, /healthz, /readyz diteruskan (rewrites)
                     ▼
                   API Go (port 8080) ──> MySQL 8
                     │                      ▲
                     └── volume /app/uploads │
                   Worker retensi (cron 02:00 WIB) ─┘
```

Hal penting yang memengaruhi semua pilihan deploy:

1. **Frontend dan API harus satu origin.** Cookie `refresh_token` memakai `SameSite=Strict` dan `Path=/api/v1/auth`. Karena itu browser tidak pernah memanggil API langsung. Browser memanggil `https://alamat-frontend/api/...`, lalu Next.js meneruskannya ke backend lewat `API_INTERNAL_URL` (lihat `frontend/next.config.mjs`).
2. **`API_INTERNAL_URL` dibaca saat build frontend.** Kalau nilainya diubah, frontend harus di-build ulang (redeploy).
3. **`ALLOWED_ORIGIN` di backend harus sama persis dengan URL frontend** yang terlihat di address bar, termasuk `https://` dan tanpa `/` di akhir. Backend menolak login/refresh dari origin lain.
4. **`APP_ENV=production` mewajibkan `COOKIE_SECURE=true`**, artinya situs harus diakses lewat HTTPS. Railway dan Vercel sudah otomatis HTTPS.
5. **Berkas unggahan disimpan di `/app/uploads`.** Folder ini harus berupa volume permanen. Worker retensi juga perlu folder yang sama karena worker menghapus berkas yang sudah lewat masa simpan.

### Isi image backend

`backend/Dockerfile` menghasilkan satu image dengan beberapa perintah:

| Perintah | Fungsi |
| --- | --- |
| `/app/api` | API HTTP (perintah bawaan) |
| `/app/worker` | Worker retensi terjadwal |
| `/app/migrate-up.sh` | Menjalankan semua migrasi SQL dari `DB_DSN`, lalu keluar |
| `/app/start-all.sh` | Migrasi, lalu worker di latar dan API sebagai proses utama. Dipakai di hosting yang hanya bisa memasang satu volume per servis |
| `/app/seed` | Seeder akun uji (opsional, migrasi 000011 sudah mengisi akun uji) |

### Variabel lingkungan backend

| Variabel | Contoh | Keterangan |
| --- | --- | --- |
| `APP_ENV` | `production` | `production` mengaktifkan mode rilis dan pemeriksaan keamanan |
| `DB_DSN` | `user:sandi@tcp(host:3306)/fite_arsip?charset=utf8mb4&parseTime=true&loc=UTC&time_zone=%27%2B00%3A00%27` | Koneksi MySQL |
| `JWT_SECRET` | hasil `openssl rand -hex 32` | Minimal 32 karakter, rahasia |
| `ALLOWED_ORIGIN` | `https://sifite.up.railway.app` | URL publik frontend |
| `COOKIE_SECURE` | `true` | Wajib `true` di production |
| `TRUSTED_PROXIES` | `10.0.0.0/8,fd00::/8` | Rentang IP proxy (Next.js) agar IP asli pengguna terbaca |
| `STORAGE_DRIVER` | `local` | `local`, `gcs`, atau `memory` |
| `STORAGE_LOCAL_PATH` | `/app/uploads` | Sudah diset di image |

---

## 0. Uji di komputer sendiri

Butuh Docker Desktop (Windows/macOS) atau Docker Engine (Linux).

```bash
git clone https://github.com/ImmanuelTambunan/Sistem-Manejemen-File-FITE.git
cd Sistem-Manejemen-File-FITE
cp .env.example .env
# buka .env, ganti JWT_SECRET, MYSQL_PASSWORD, dan MYSQL_ROOT_PASSWORD
docker compose up -d --build
```

Buka <http://localhost:3000> dan masuk dengan akun uji, misalnya `admin@del.ac.id` / `Password123!`.

Perintah yang sering dipakai:

```bash
docker compose ps                 # status semua servis
docker compose logs -f api        # log API
docker compose logs migrate       # hasil migrasi
docker compose down               # hentikan (data tetap ada)
docker compose down -v            # hentikan dan HAPUS database serta berkas
```

`localhost` dianggap aman oleh browser, jadi `COOKIE_SECURE=true` tetap bisa login di sini.

---

## A. Railway (semua layanan)

Semua layanan ada dalam satu proyek Railway dan saling terhubung lewat jaringan privat. Hanya frontend yang diberi domain publik.

### A.1 Buat proyek dan database

1. Masuk ke <https://railway.com> dengan akun GitHub.
2. **New Project → Deploy from GitHub repo**, pilih `Sistem-Manejemen-File-FITE`. Railway membuat satu servis. Servis ini akan dijadikan **api** pada langkah berikutnya.
3. Di kanvas proyek pilih **+ Create → Database → MySQL**. Railway membuat servis bernama `MySQL`.

### A.2 Servis `api` (API + worker + migrasi)

Buka servis dari repo tadi, lalu:

1. **Settings → Source → Root Directory**: `backend`. Railway akan memakai `backend/Dockerfile`.
2. **Settings**: ganti nama servis menjadi `api`.
3. **Settings → Deploy → Custom Start Command**: `/app/start-all.sh`
   (migrasi otomatis setiap deploy, worker dan API berjalan di satu kontainer sehingga bisa berbagi satu volume).
4. Klik kanan servis → **Attach Volume**, mount path `/app/uploads`.
5. **Variables** (Raw Editor), tempel lalu sesuaikan:

   ```env
   APP_ENV=production
   DB_DSN=${{MySQL.MYSQLUSER}}:${{MySQL.MYSQLPASSWORD}}@tcp(${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}})/${{MySQL.MYSQLDATABASE}}?charset=utf8mb4&parseTime=true&loc=UTC&time_zone=%27%2B00%3A00%27
   JWT_SECRET=isi-dengan-hasil-openssl-rand-hex-32
   ALLOWED_ORIGIN=https://ISI-SETELAH-DOMAIN-FRONTEND-DIBUAT
   COOKIE_SECURE=true
   TRUSTED_PROXIES=10.0.0.0/8,fd00::/8
   PORT=8080
   RAILWAY_RUN_UID=0
   ```

   `RAILWAY_RUN_UID=0` diperlukan karena volume Railway dimiliki root, sedangkan image berjalan sebagai user biasa. Tanpa ini unggahan gagal dengan *permission denied*.
6. Jangan buat domain publik untuk `api`. Frontend memanggilnya lewat `api.railway.internal`.

### A.3 Servis `web` (frontend)

1. **+ Create → GitHub Repo**, pilih repo yang sama.
2. **Settings → Source → Root Directory**: `frontend`. Ganti nama servis menjadi `web`.
3. **Variables**:

   ```env
   API_INTERNAL_URL=http://api.railway.internal:8080
   ```

4. **Settings → Networking → Generate Domain**. Railway memberi alamat seperti `https://web-production-xxxx.up.railway.app`. Kalau ditanya port, isi `3000`.
5. Kembali ke servis `api`, isi `ALLOWED_ORIGIN` dengan alamat tadi (tanpa `/` di akhir). Railway akan redeploy otomatis.

### A.4 Cek hasil

- `https://alamat-web/status` menampilkan status API dan database.
- `https://alamat-web/readyz` harus berisi `{"status":"ready"}`.
- Coba login, muat ulang halaman (harus tetap masuk), lalu unggah berkas.

---

## B. Vercel (frontend) + Railway (backend)

Ikuti langkah **A.1** dan **A.2**, dengan perbedaan berikut di servis `api`:

- **Settings → Networking → Generate Domain** untuk `api` (port `8080`), misalnya `https://api-production-xxxx.up.railway.app`.
- `TRUSTED_PROXIES` dikosongkan.

Lalu di Vercel:

1. <https://vercel.com/new> → impor repo `Sistem-Manejemen-File-FITE`.
2. **Root Directory**: `frontend`. Framework terdeteksi sebagai Next.js.
3. **Environment Variables**: `API_INTERNAL_URL=https://api-production-xxxx.up.railway.app`
4. Deploy. Catat alamatnya, misalnya `https://sifite.vercel.app`.
5. Di Railway, isi `ALLOWED_ORIGIN=https://sifite.vercel.app` pada servis `api`.

Catatan:

- Kalau `API_INTERNAL_URL` diubah, lakukan **Redeploy** di Vercel karena nilainya dibekukan saat build.
- Domain preview Vercel (`sifite-git-xxx.vercel.app`) berbeda origin, jadi login hanya berjalan di domain produksi yang diisi di `ALLOWED_ORIGIN`.
- Unggahan berkas melewati proxy Vercel. Kalau unggahan besar gagal, pakai pilihan A atau C.

---

## C. VPS dengan docker compose

Contoh untuk Ubuntu 22.04/24.04 dengan domain `sifite.contoh.ac.id` yang sudah diarahkan (A record) ke IP server.

### C.1 Pasang Docker dan jalankan aplikasi

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER && newgrp docker

git clone https://github.com/ImmanuelTambunan/Sistem-Manejemen-File-FITE.git
cd Sistem-Manejemen-File-FITE
cp .env.example .env
nano .env
```

Isi `.env`:

```env
PUBLIC_URL=https://sifite.contoh.ac.id
WEB_PORT=3000
APP_ENV=production
COOKIE_SECURE=true
JWT_SECRET=hasil-openssl-rand-hex-32
MYSQL_PASSWORD=sandi-kuat
MYSQL_ROOT_PASSWORD=sandi-kuat-lain
```

```bash
docker compose up -d --build
```

### C.2 HTTPS dengan Caddy

Caddy mengurus sertifikat HTTPS otomatis.

```bash
sudo apt install -y caddy
echo 'sifite.contoh.ac.id {
  reverse_proxy localhost:3000
}' | sudo tee /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Kalau memakai Nginx, tambahkan `client_max_body_size 12m;` agar unggahan 10 MB tidak ditolak.

### C.3 Tanpa domain (hanya IP, untuk uji)

Tanpa HTTPS, cookie `Secure` tidak dikirim browser. Untuk uji sementara saja, isi `.env`:

```env
PUBLIC_URL=http://IP-SERVER:3000
APP_ENV=development
COOKIE_SECURE=false
```

### C.4 Memperbarui aplikasi

```bash
git pull
docker compose up -d --build
```

Migrasi baru dijalankan otomatis oleh servis `migrate` setiap kali `up`.

---

## Setelah deploy

- **Ganti sandi akun uji.** Migrasi `000011_seed_test_users` membuat akun uji dengan sandi yang sama (`Password123!`). Untuk demo kelas ini boleh, tetapi jangan dipakai untuk data nyata.
- **Cadangkan database** secara berkala. Di Railway lewat tab *Backups* pada servis MySQL. Di VPS:
  `docker compose exec db sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" fite_arsip' > backup.sql`

## Masalah yang sering muncul

| Gejala | Penyebab dan solusi |
| --- | --- |
| Login berhasil tetapi setelah muat ulang kembali ke halaman login | `ALLOWED_ORIGIN` tidak sama dengan URL di browser, atau situs dibuka lewat HTTP dengan `COOKIE_SECURE=true` |
| `Origin permintaan tidak sah` | `ALLOWED_ORIGIN` salah ketik, ada `/` di akhir, atau beda `http`/`https` |
| Halaman tampil tetapi semua data gagal dimuat (502/404 di `/api`) | `API_INTERNAL_URL` salah atau frontend belum di-build ulang setelah nilainya diubah |
| API berhenti dengan `konfigurasi tidak valid` | Baca pesan lengkapnya di log. Biasanya `JWT_SECRET` kurang dari 32 karakter atau `COOKIE_SECURE` bukan `true` di production |
| Unggah berkas gagal `permission denied` di Railway | Tambahkan `RAILWAY_RUN_UID=0` pada servis `api` |
| Servis `migrate` gagal | Lihat `docker compose logs migrate`. Kalau migrasi terhenti di tengah (*dirty*), perbaiki lalu jalankan `docker compose run --rm migrate /app/migrate-up.sh force <versi>` |
