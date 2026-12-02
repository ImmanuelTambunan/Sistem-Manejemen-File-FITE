#!/bin/sh
# Menjalankan semua migrasi SQL memakai DB_DSN yang sama dengan API.
# DB_DSN : user:sandi@tcp(host:port)/nama_db?parameter
# migrate: mysql://user:sandi@tcp(host:port)/nama_db?multiStatements=true
set -eu
: "${DB_DSN:?DB_DSN wajib diisi}"
exec migrate -path /app/migrations -database "mysql://${DB_DSN%%\?*}?multiStatements=true" "${@:-up}"
