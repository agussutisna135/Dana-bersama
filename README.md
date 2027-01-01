# DANA BERSAMA — proyek fondasi

Repository ini berisi tiga bagian terpisah:

- `web/` — React + Vite + TypeScript, dipublikasikan melalui GitHub Pages.
- `api/` — Express + Prisma + PostgreSQL.
- `android/` — aplikasi Android Kotlin berbasis WebView.

## Publikasi website GitHub Pages

Workflow `.github/workflows/deploy-pages.yml` akan membangun folder `web/` dan menerbitkan hasil `web/dist` saat ada push ke branch `main`.

Di GitHub buka **Settings → Pages → Build and deployment → Source**, lalu pilih **GitHub Actions**. Setelah workflow selesai, buka `https://agussutisna135.github.io/`.

Jika repository ini bukan repository user-site `agussutisna135.github.io`, nilai `base` di `web/vite.config.ts` harus disesuaikan dengan nama repository.

## Menjalankan website lokal

```bash
cd web
npm install
npm run dev
```

Untuk build:

```bash
npm run build
```

Website sekarang tetap menampilkan antarmuka ketika backend belum disambungkan. Form penjualan baru aktif setelah `VITE_API_URL` diarahkan ke API HTTPS yang benar. Buat `web/.env` dari contoh berikut:

```env
VITE_API_URL=https://alamat-api-anda.example
```

Jangan gunakan alamat contoh tersebut secara literal.

## Menjalankan API dan database lokal

Install Node.js 20+ dan Docker, lalu:

```bash
docker compose up -d
cd api
cp .env.example .env
```

Ubah `DATABASE_URL` agar password cocok dengan `POSTGRES_PASSWORD` yang digunakan Docker Compose. Kemudian:

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

API berjalan pada port `4000` secara default. Endpoint pemeriksaan: `/health`.

## Android

Buka folder `android/` melalui Android Studio. Proyek memerlukan Android SDK 35 dan Gradle 8.9+ yang sesuai dengan Android Gradle Plugin 8.7.3. File Gradle Wrapper (`gradlew`, `gradlew.bat`, dan `gradle/wrapper/gradle-wrapper.jar`) tidak disertakan; Android Studio dapat melakukan sinkronisasi Gradle dan membuat wrapper dari instalasi Gradle lokal.

Aplikasi Android sementara membuka `https://agussutisna135.github.io/`. Ganti URL di `MainActivity.kt` jika domain website berubah. Saat ini Android hanya pembungkus WebView, bukan aplikasi native dengan fitur offline.

## Batasan dan keamanan penting

Ini masih fondasi MVP, bukan sistem siap produksi dan bukan layanan transfer uang otomatis. Endpoint admin/API pada fondasi ini belum memiliki autentikasi/otorisasi yang memadai. Jangan menghubungkan data pelanggan atau dana sungguhan sebelum menambahkan login, role-based access control, validasi kepemilikan data, rate limiting, audit keamanan, backup, kebijakan privasi, dan HTTPS.

Pembagian komisi bertingkat dan komisi berulang harus tetap nonaktif/ditahan sampai ada persetujuan tertulis dari perusahaan/mitra resmi dan pemeriksaan kepatuhan hukum. Komisi harus berasal dari penjualan produk nyata yang tervalidasi dan dana perusahaan yang benar-benar diterima; jangan membayar bonus hanya karena perekrutan anggota. Permintaan pencairan pada MVP hanya dicatat, bukan ditransfer otomatis.
