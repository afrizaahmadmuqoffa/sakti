# Sakti (Sistem Akuntansi dan Keuangan Tani)

Aplikasi web untuk pencatatan arus kas usaha tani, perhitungan HPP per kilogram, manajemen kasbon & aset, prakiraan cuaca BMKG, cek harga komoditas, serta Laporan Usaha.

## Prasyarat

- **Node.js 20+** dan **npm**
- Akun/project **Supabase** (PostgreSQL + Auth + Storage bucket bernama `receipts`)
- API Key **Google Gemini** (`GEMINI_API_KEY`) untuk scan foto nota, ekstraksi suara, dan rekomendasi operasional AI (opsional cadangan: Cloudflare Workers AI & Groq)

## Langkah Setup Lokal

### 1. Install Dependencies

```bash
npm install
```

### 2. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env.local`, lalu isi nilainya:

```bash
cp .env.example .env.local
```

Variabel utama yang wajib diisi:

```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Supabase (Database, Auth, Storage)
NEXT_PUBLIC_SUPABASE_URL="https://<project-id>.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="<anon-key>"
SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres"

# AI (Server-Only)
GEMINI_API_KEY="<google-ai-studio-key>"
CLOUDFLARE_ACCOUNT_ID="<optional-cloudflare-account-id>"
CLOUDFLARE_API_TOKEN="<optional-cloudflare-workers-ai-token>"
GROQ_API_KEY="<optional-groq-api-key>"

# Keamanan Cron (Opsional)
CRON_SECRET="<string-acak-minimal-16-karakter>"
```

Catatan Supabase:
- Gunakan URL **Transaction Pooler (port `6543`)** untuk `DATABASE_URL`.
- Buat bucket Storage bernama **`receipts`** di Supabase Dashboard jika ingin menyimpan foto nota terautentikasi.

### 3. Push Skema Database & Seed Data Master

```bash
npm run db:push
npm run db:seed
```

### 4. Jalankan Server Development

```bash
npm run dev
```

Buka `http://localhost:3000`, daftar akun baru di `/daftar` (pilih wilayah hingga desa untuk kode ADM4 BMKG), lalu mulai gunakan aplikasi di `/app`.

## Perintah Build & Verifikasi

```bash
# Typecheck TypeScript
npx tsc --noEmit

# Lint ESLint
npm run lint

# Unit test
npx tsx --test src/lib/accounting/engine.test.ts src/lib/calculations.test.ts

# Build & jalankan mode produksi
npm run build
npm run start
```
