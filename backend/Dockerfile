# syntax=docker/dockerfile:1
# Image backend SIFITE: berisi binary api, worker, seed, alat migrasi, dan folder migrasi.
# Pilih perintah kontainer:
#   /app/api              API HTTP (bawaan)
#   /app/worker           worker retensi terjadwal
#   /app/migrate-up.sh    jalankan migrasi SQL lalu keluar
#   /app/start-all.sh     migrasi + worker + API dalam satu kontainer (PaaS satu volume)

FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
# timetzdata: data zona waktu (Asia/Jakarta) ikut tertanam di binary.
ENV CGO_ENABLED=0 GOOS=linux
RUN for cmd in api worker seed; do \
      go build -trimpath -tags timetzdata -ldflags="-s -w" -o /out/$cmd ./cmd/$cmd || exit 1; \
    done

FROM alpine:3.20
# Sertifikat CA diambil dari tahap build agar koneksi TLS (mis. GCS) berjalan.
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
RUN addgroup -S app && adduser -S -G app app \
 && mkdir -p /app/uploads && chown -R app:app /app
WORKDIR /app
COPY --from=migrate/migrate:v4.18.1 /usr/local/bin/migrate /usr/local/bin/migrate
COPY --from=build /out/ /app/
COPY migrations /app/migrations
COPY --chmod=755 scripts/*.sh /app/
USER app
ENV APP_ENV=production \
    HTTP_ADDR=:8080 \
    STORAGE_DRIVER=local \
    STORAGE_LOCAL_PATH=/app/uploads \
    TIMEZONE=Asia/Jakarta
EXPOSE 8080
CMD ["/app/api"]
