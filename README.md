# DANA BERSAMA — Starter Project

Platform komunitas pemasaran XL PRIORITAS: website-first, backend API, PostgreSQL, dan Android WebView wrapper.

## Status penting
- Tarif contoh Rp8.000/aktivasi: Rp6.000 penjual langsung, Rp1.500 sponsor tingkat 2, Rp500 sponsor tingkat 3.
- Skema sponsor bertingkat dan recurring **NONAKTIF secara default**. Aktifkan hanya setelah ada persetujuan tertulis dari perusahaan/mitra resmi dan pemeriksaan kepatuhan hukum.
- Sistem tidak memproses biaya pendaftaran, pembelian paket keanggotaan, atau bonus perekrutan.
- Verifikasi penjualan manual; komisi dihitung dari penjualan yang disetujui admin dan dana komisi yang benar-benar diterima/terkonfirmasi.
- Pencairan bank dan e-wallet dicatat sebagai metode pembayaran. MVP ini tidak mengirim transfer otomatis.

## Struktur
- `web/` React + Vite + TypeScript
- `api/` Node.js + Express + TypeScript + Prisma
- `db/` PostgreSQL schema/migrations via Prisma
- `android/` Android Kotlin WebView wrapper
- `docker-compose.yml` local PostgreSQL

## Menjalankan lokal
1. Install Node.js 20+ dan Docker.
2. `docker compose up -d`
3. `cd api && cp .env.example .env && npm install && npx prisma generate && npx prisma db push && npm run dev`
4. `cd web && cp .env.example .env && npm install && npm run dev`
5. Buka `http://localhost:5173`.

API default: `http://localhost:4000`.

## Catatan keamanan sebelum produksi
Starter ini adalah fondasi pengembangan, bukan sistem siap mengelola dana publik. Sebelum produksi: gunakan HTTPS, secrets manager, rate limiting, OTP/email verification, audit keamanan, backup, kebijakan privasi, persetujuan pemrosesan data pelanggan, dan review hukum/kontrak. Jangan menyimpan data KTP atau data sensitif pelanggan yang tidak diperlukan.
