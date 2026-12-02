#!/bin/sh
# Untuk hosting yang hanya bisa memasang satu volume per servis (mis. Railway):
# migrasi dulu, lalu worker berjalan di latar dan API menjadi proses utama.
# Worker memakai GET_LOCK MySQL, jadi aman walau ada lebih dari satu instans.
set -eu
/app/migrate-up.sh up
/app/worker &
exec /app/api
