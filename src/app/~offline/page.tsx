import Link from 'next/link';
import { WifiOff, ArrowRight } from 'lucide-react';

export default function OfflinePage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-5 py-12 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <section className="w-full max-w-md rounded-2xl border-2 border-[var(--border)] bg-[var(--bg-surface)] p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--gold-dark)]">
          <WifiOff size={28} strokeWidth={2.25} aria-hidden="true" />
        </div>
        <h1 className="text-xl font-extrabold text-[var(--text-primary)]">
          Anda Sedang Offline
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Halaman ini belum tersimpan di cache perangkat. Anda tetap dapat mencatat transaksi,
          melihat kasbon, dan mengelola lahan di Buku Tani lokal. Data otomatis tersinkron saat
          sinyal kembali tersedia.
        </p>
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/app"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--green)] px-5 py-3 text-sm font-extrabold text-white shadow-[0_3px_0_var(--green-dark)]"
          >
            Buka Buku Tani Offline
            <ArrowRight size={16} strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
