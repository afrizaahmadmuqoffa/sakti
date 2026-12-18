import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BookOpen, Compass } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-[68px] w-[min(1120px,calc(100%-32px))] items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Beranda Sakti">
            <span className="brand-mark-3d grid h-9 w-9 place-items-center rounded-[11px] bg-brand p-0.5">
              <Image
                src="/images/icon.webp"
                alt=""
                width={36}
                height={36}
                className="block h-full w-full rounded-[9px] object-contain"
              />
            </span>
            <span className="text-[21px] font-black tracking-[-1px] text-ink">
              sakti<span className="text-gold">.</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="grid flex-1 place-items-center px-4 py-10">
        <section
          className="w-full max-w-[540px] rounded-[24px] border-2 border-line bg-white px-6 py-8 text-center shadow-[0_18px_46px_rgba(31,69,42,0.06)] sm:px-9 sm:py-10"
          aria-labelledby="notFoundTitle"
        >
          <div className="mx-auto mb-4 h-[140px] w-[140px]" aria-hidden="true">
            <Image
              src="/images/sakti-not-found.webp"
              alt=""
              width={140}
              height={140}
              className="h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(23,77,42,0.16)]"
            />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-border bg-gold-soft px-3 py-1 text-[11px] font-black tracking-[0.6px] text-gold-ink uppercase">
            <Compass className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> 404 | Halaman Tidak
            Ditemukan
          </span>

          <h1
            id="notFoundTitle"
            className="mt-3 mb-2 text-[clamp(22px,3vw,28px)] leading-[1.2] font-black tracking-[-0.8px] text-ink"
          >
            Halaman yang Anda cari belum tersedia
          </h1>
          <p className="mx-auto mb-6 max-w-[420px] text-[14px] leading-[1.6] font-bold text-muted">
            Alamat halaman mungkin salah ketik, sudah dipindahkan, atau tautan tidak berlaku lagi.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className="btn-tactile btn-tactile-primary">
              <ArrowLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Kembali ke Beranda
            </Link>
            <Link href="/app" className="btn-tactile btn-tactile-outline">
              <BookOpen className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Buka Buku Tani
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
