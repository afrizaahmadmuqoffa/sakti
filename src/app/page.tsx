import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, BookOpen, CirclePlay, TrendingUp, Wifi } from 'lucide-react';
import '@/styles/landing.css';
import {
  LandingFaqAccordion,
  LandingHeader,
  LandingRevealController,
  type FaqEntry,
} from '@/components/marketing/LandingInteractive';
import {
  FaqAsideSvg,
  HppScaleSvg,
  ReportDocSvg,
  MethodManualSvg,
  MethodPhotoSvg,
  MethodVoiceSvg,
  OfflinePhoneSvg,
  ProblemBookSvg,
  ProblemLeadSvg,
  ProblemNoteSvg,
  ProblemPriceSvg,
  ProblemWeatherSvg,
  ReceiptArtSvg,
  WeatherPriceSvg,
  WorkflowArrowSvg,
  WorkflowCheckSvg,
  WorkflowInputSvg,
  WorkflowResultSvg,
} from '@/components/marketing/LandingSvgs';

export const metadata: Metadata = {
  title: 'Sakti, Usaha Tani Lebih Terarah',
  description:
    'Sakti membantu petani mencatat usaha, menghitung modal per kilogram (HPP), memantau cuaca BMKG, dan menyusun laporan keuangan usaha standar UMKM.',
  openGraph: {
    title: 'Sakti, Usaha Tani Lebih Terarah',
    description:
      'Catat hasil dan biaya tani tanpa istilah akuntansi rumit. Hitung HPP otomatis, cek cuaca BMKG, dan unduh PDF laporan keuangan usaha standar UMKM.',
    type: 'website',
    locale: 'id_ID',
  },
};

const FAQ_ITEMS: FaqEntry[] = [
  {
    question: 'Apakah saya harus paham akuntansi?',
    answer:
      'Tidak. Sakti menggunakan istilah sehari-hari seperti uang masuk, uang keluar, beli pupuk, dan jual panen. Perhitungan arus kas dan modal per kilogram dibantu otomatis.',
  },
  {
    question: 'Bagaimana jika di sawah tidak ada sinyal?',
    answer:
      'Sakti dirancang dengan pendekatan offline-first. Catatan manual dapat disimpan di perangkat saat offline dan disinkronkan ketika koneksi internet kembali. Fitur yang membutuhkan layanan online menyesuaikan ketersediaan koneksi.',
  },
  {
    question: 'Apakah Sakti benar-benar gratis?',
    answer:
      'Versi MVP Sakti menyediakan akses mulai gratis. Informasi biaya atau batas penggunaan untuk layanan tertentu akan ditampilkan secara jelas di aplikasi jika berlaku.',
  },
  {
    question: 'Apakah data usaha saya aman?',
    answer:
      'Data tiap pengguna dipisahkan berdasarkan akun. Sistem dirancang menggunakan Row Level Security agar pengguna hanya dapat mengakses data miliknya sendiri.',
  },
  {
    question: 'Apakah laporan PDF Sakti pasti diterima bank?',
    answer:
      'Sakti menyusun laporan keuangan usaha standar UMKM (Laba Rugi, Arus Kas, dan Posisi Kasbon/Aset) lengkap dengan indikator kesehatan usaha untuk membantu petani mengambil keputusan sendiri.',
  },
];

const JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Sakti',
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web, Android, iOS (PWA)',
    description:
      'Sistem Akuntansi dan Keuangan Tani mobile-first dan offline-first untuk pencatatan kas, HPP per kilogram, cuaca BMKG, dan laporan keuangan usaha standar UMKM.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  },
];

const SHELL_CLASS =
  'mx-auto w-[min(1180px,calc(100%-48px))] max-[760px]:w-[min(calc(100%-36px),560px)] max-[390px]:w-[calc(100%-30px)]';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <LandingHeader />
      <LandingRevealController />

      <main>
        {/* Hero */}
        <section
          className="landing-hero pt-[72px] pb-[84px] max-[760px]:flex max-[760px]:min-h-dvh max-[760px]:items-center max-[760px]:p-0 max-[390px]:pt-10"
          id="beranda"
        >
          <div className={SHELL_CLASS}>
            <div className="relative z-[1] grid grid-cols-[1.02fr_0.98fr] items-center gap-[42px] max-[980px]:gap-3 max-[760px]:grid-cols-1 max-[760px]:gap-2">
              <div>
                <h1 className="landing-hero-h1 hero-anim-1 mb-[18px] max-w-[610px] text-[clamp(42px,5.1vw,66px)] leading-[1.075] font-black tracking-[-3.7px] text-white max-[980px]:text-[clamp(43px,5.8vw,58px)] max-[760px]:max-w-[540px] max-[760px]:text-[clamp(43px,11vw,58px)] max-[760px]:tracking-[-2.8px] max-[390px]:text-[42px]">
                  Panen boleh
                  <br />
                  musiman. <span className="landing-highlight">Untung</span>
                  <br />
                  harus terencana.
                </h1>
                <p className="hero-anim-2 m-0 max-w-[505px] text-[17px] leading-[1.8] text-white/85 max-[760px]:text-[16px] max-[760px]:leading-[1.75]">
                  Catat hasil dan biaya tani dengan mudah. Sakti bantu hitung modal, baca peluang harga,
                  hingga siapkan laporan usaha, tanpa harus paham akuntansi.
                </p>
                <div className="hero-anim-3 mt-[31px] flex flex-wrap items-center gap-[13px] max-[760px]:mt-[25px]">
                  <Link
                    href="/daftar"
                    className="btn-tactile btn-tactile-primary group min-h-[55px] rounded-[15px] px-[23px] text-[14px] max-[760px]:flex-[1_1_190px]"
                  >
                    Mulai Gratis{' '}
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    href="#cara-kerja"
                    className="btn-tactile btn-tactile-outline min-h-[55px] rounded-[15px] px-[23px] text-[14px] max-[760px]:flex-[1_1_190px]"
                  >
                    <CirclePlay className="h-[17px] w-[17px]" strokeWidth={2.25} aria-hidden="true" /> Lihat Cara
                    Kerja
                  </Link>
                </div>
              </div>

              <div
                className="hero-visual-anim relative isolate grid min-h-[520px] place-items-center overflow-visible max-[980px]:origin-center max-[980px]:scale-[0.94] max-[760px]:hidden"
                aria-label="Ilustrasi Sakti di tengah lanskap sawah dengan tiga manfaat utama"
              >
                <div className="pointer-events-none absolute inset-x-2 inset-y-[18px] z-[1]" aria-hidden="true">
                  <span className="mascot-halo-glass absolute top-1/2 left-1/2 aspect-square w-[min(84%,390px)] -translate-x-1/2 -translate-y-[49%] rounded-full" />
                </div>

                <Image
                  src="/images/sakti-hero.webp"
                  alt="Maskot Sakti"
                  width={390}
                  height={460}
                  preload
                  fetchPriority="high"
                  className="mascot-drop-shadow relative z-[2] block h-[460px] max-h-full w-[min(82%,390px)] object-contain"
                />

                <div className="float-card-glass absolute top-[84px] -left-3 z-[4] inline-flex min-h-[58px] max-w-[224px] -rotate-4 items-center gap-[10px] rounded-2xl px-[15px] py-3 text-[11px] leading-[1.35] font-extrabold tracking-[-0.15px] text-[#203b28] transition-transform duration-200 hover:-translate-y-1 max-[980px]:-left-[9px]">
                  <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[11px] bg-brand-pale text-brand-dark">
                    <TrendingUp className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span>Usaha lebih terbaca</span>
                </div>

                <div className="float-card-glass absolute top-[270px] -right-10 z-[4] inline-flex min-h-[58px] max-w-[224px] rotate-3 items-center gap-[10px] rounded-2xl px-[15px] py-3 text-[11px] leading-[1.35] font-extrabold tracking-[-0.15px] text-[#203b28] transition-transform duration-200 hover:-translate-y-1 max-[980px]:-right-[9px]">
                  <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[11px] bg-[#fff3d3] text-[#aa7b1f]">
                    <Wifi className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span>Aktif di sawah tanpa sinyal</span>
                </div>

                <div className="float-card-glass absolute bottom-[55px] left-2 z-[4] inline-flex min-h-[58px] max-w-[224px] rotate-2 items-center gap-[10px] rounded-2xl px-[15px] py-3 text-[11px] leading-[1.35] font-extrabold tracking-[-0.15px] text-[#203b28] transition-transform duration-200 hover:-translate-y-1">
                  <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[11px] bg-[#eaf2fc] text-[#537baf]">
                    <BookOpen className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </span>
                  <span>Catatan tani lebih mudah</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Masalah */}
        <section className="relative bg-white py-[108px] max-[900px]:py-[86px] max-[760px]:py-[70px]" id="masalah">
          <div className={SHELL_CLASS}>
            <header className="reveal mb-12 max-w-[700px] max-[760px]:mb-[34px]">
              <span className="inline-flex items-center gap-[10px] text-[11px] font-black tracking-[1px] text-brand-dark uppercase">
                <i className="block h-[3px] w-[23px] rounded-[5px] bg-gold" aria-hidden="true" /> Realita di
                lapangan
              </span>
              <h2 className="mt-[17px] mb-[15px] text-[clamp(34px,4.2vw,52px)] leading-[1.13] font-black tracking-[-2px] text-ink max-[760px]:text-[clamp(32px,9vw,43px)] max-[760px]:tracking-[-1.6px]">
                Kerja keras di sawah,
                <br />
                <em className="not-italic text-brand">jangan sampai hasilnya samar.</em>
              </h2>
              <p className="m-0 max-w-[590px] text-[16px] leading-[1.85] text-muted max-[760px]:text-[15px]">
                Usaha tani punya banyak biaya dan keputusan. Tanpa catatan yang rapi, hasil panen yang bagus pun
                belum tentu terasa untungnya.
              </p>
            </header>

            <div className="grid grid-cols-[0.92fr_1.08fr] gap-[26px] max-[900px]:grid-cols-1">
              <article className="reveal flex min-h-[460px] flex-col justify-between overflow-hidden rounded-[25px] bg-[#f2f7f0] p-7 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(31,69,42,0.08)] max-[900px]:min-h-[390px] max-[760px]:min-h-[360px] max-[760px]:p-[21px]">
                <ProblemLeadSvg />
                <div>
                  <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                    Yang sering luput
                  </span>
                  <h3 className="my-[9px] text-[26px] leading-[1.25] font-black tracking-[-0.8px] text-ink">
                    Panen tercatat. Untung sebenarnya belum tentu.
                  </h3>
                  <p className="m-0 text-[14px] leading-[1.75] text-muted">
                    Uang masuk terlihat, tetapi biaya pupuk, benih, tenaga, dan kebutuhan lahan sering tercecer
                    di banyak tempat.
                  </p>
                </div>
              </article>

              <div className="problem-list">
                {[
                  {
                    svg: <ProblemNoteSvg />,
                    title: 'Catatan tercecer',
                    body: 'Nota hilang dan transaksi lupa dicatat. Sulit tahu uang usaha mengalir ke mana.',
                  },
                  {
                    svg: <ProblemPriceSvg />,
                    title: 'Harga tawar terasa menekan',
                    body: 'Tanpa tahu modal per kilogram, sulit menentukan harga jual yang masuk akal.',
                  },
                  {
                    svg: <ProblemWeatherSvg />,
                    title: 'Cuaca mengubah rencana',
                    body: 'Jadwal semprot atau pemupukan bisa terganggu saat hujan datang tiba-tiba.',
                  },
                  {
                    svg: <ProblemBookSvg />,
                    title: 'Pembukuan belum siap',
                    body: 'Riwayat usaha belum tersusun menjadi laporan laba rugi dan arus kas yang mudah dibaca.',
                  },
                ].map((item, idx) => (
                  <article
                    key={item.title}
                    className={`reveal group grid grid-cols-[60px_1fr] items-center gap-[18px] px-[6px] py-5 transition-transform duration-200 hover:translate-x-[3px] max-[760px]:grid-cols-[52px_1fr] max-[760px]:gap-[13px] max-[760px]:px-0 max-[760px]:py-[18px] ${
                      idx < 3 ? 'border-b border-line' : ''
                    }`}
                  >
                    {item.svg}
                    <div>
                      <h3 className="mb-[5px] text-[16px] font-black text-ink">{item.title}</h3>
                      <p className="m-0 text-[13px] leading-[1.75] text-muted">{item.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Solusi */}
        <section className="relative bg-canvas py-[108px] max-[900px]:py-[86px] max-[760px]:py-[70px]" id="solusi">
          <div className={SHELL_CLASS}>
            <header className="reveal mx-auto mb-12 max-w-[700px] text-center max-[760px]:mb-[34px]">
              <span className="inline-flex items-center gap-[10px] text-[11px] font-black tracking-[1px] text-brand-dark uppercase">
                <i className="block h-[3px] w-[23px] rounded-[5px] bg-gold" aria-hidden="true" /> Kenalan dengan
                Sakti
              </span>
              <h2 className="mt-[17px] mb-[15px] text-[clamp(34px,4.2vw,52px)] leading-[1.13] font-black tracking-[-2px] text-ink max-[760px]:text-[clamp(32px,9vw,43px)] max-[760px]:tracking-[-1.6px]">
                Dari catatan harian jadi
                <br />
                <em className="not-italic text-brand">keputusan yang lebih pasti.</em>
              </h2>
              <p className="mx-auto my-0 max-w-[590px] text-[16px] leading-[1.85] text-muted max-[760px]:text-[15px]">
                Sakti merapikan urusan usaha tani dalam satu tempat. Bahasanya sederhana, cara pakainya
                fleksibel, dan dirancang untuk kondisi lapangan.
              </p>
            </header>

            <article className="reveal grid grid-cols-2 items-center gap-8 rounded-[27px] bg-white p-[38px] shadow-[0_15px_45px_rgba(31,69,42,0.055)] max-[900px]:p-7 max-[760px]:grid-cols-1 max-[760px]:p-[21px]">
              <div>
                <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                  Pencatatan yang mengikuti caramu
                </span>
                <h3 className="my-3 max-w-[430px] text-[clamp(29px,3vw,39px)] leading-[1.16] font-black tracking-[-1.4px] text-ink max-[760px]:text-[31px]">
                  Tulis, foto, atau cukup ceritakan.
                </h3>
                <p className="m-0 text-[15px] leading-[1.75] text-muted">
                  Tidak sempat mengetik panjang? Pilih cara mencatat yang paling nyaman. Periksa hasilnya, lalu
                  simpan ke Buku Tani.
                </p>
                <div className="mt-[26px] flex flex-wrap gap-[18px] max-[760px]:gap-[13px]">
                  <div className="grid grid-cols-[42px_auto] items-center gap-x-[9px] max-[760px]:flex-[1_1_115px]">
                    <MethodManualSvg />
                    <b className="text-[12px] font-extrabold text-ink">Manual</b>
                    <small className="text-[11px] text-muted">Isi seperlunya</small>
                  </div>
                  <div className="grid grid-cols-[42px_auto] items-center gap-x-[9px] max-[760px]:flex-[1_1_115px]">
                    <MethodPhotoSvg />
                    <b className="text-[12px] font-extrabold text-ink">Foto nota</b>
                    <small className="text-[11px] text-muted">Biar AI membaca</small>
                  </div>
                  <div className="grid grid-cols-[42px_auto] items-center gap-x-[9px] max-[760px]:flex-[1_1_115px]">
                    <MethodVoiceSvg />
                    <b className="text-[12px] font-extrabold text-ink">Suara</b>
                    <small className="text-[11px] text-muted">Ceritakan transaksi</small>
                  </div>
                </div>
              </div>

              <div className="relative grid min-h-[300px] place-items-center overflow-hidden rounded-[20px] bg-[#f3f8f1] max-[760px]:min-h-[230px]">
                <ReceiptArtSvg />
                <div className="absolute right-[22px] bottom-[18px] rounded-xl border border-[#d9e5d8] bg-white px-[15px] py-3 shadow-[0_10px_24px_rgba(31,69,42,0.12)] max-[760px]:right-3 max-[760px]:bottom-3 max-[760px]:px-3 max-[760px]:py-[9px]">
                  <b className="block text-[11px] font-extrabold text-ink">Siap diperiksa</b>
                  <small className="mt-[3px] block text-[10px] text-muted">Hasil catatan sebelum disimpan</small>
                </div>
              </div>
            </article>

            <div className="solution-grid mt-[17px] grid grid-cols-2 gap-4 max-[760px]:grid-cols-1 max-[760px]:gap-3">
              {[
                {
                  svg: <HppScaleSvg />,
                  label: 'Hitung otomatis',
                  title: 'Tahu modal per kilogram',
                  body: 'Biaya usaha dirangkum menjadi HPP dan titik impas. Kamu punya pegangan lebih jelas saat menentukan harga jual.',
                },
                {
                  svg: <WeatherPriceSvg />,
                  label: 'Cuaca dan harga',
                  title: 'Lebih siap mengambil keputusan',
                  body: 'Lihat prakiraan BMKG dan bandingkan harga pasar dengan modal usahamu.',
                },
                {
                  svg: <ReportDocSvg />,
                  label: 'Laporan Standar UMKM',
                  title: 'Laporan usaha lebih tertata',
                  body: 'Susun ringkasan Laba Rugi, Arus Kas, dan Kesehatan Usaha dalam PDF standar UMKM.',
                },
                {
                  svg: <OfflinePhoneSvg />,
                  label: 'Tetap jalan di lapangan',
                  title: 'Tidak ada sinyal? Catatan tetap tersimpan.',
                  body: 'Sakti dirancang offline-first. Catatan manual tersimpan di perangkat dan menunggu sinkronisasi saat koneksi kembali.',
                },
              ].map((card) => (
                <article
                  key={card.title}
                  className="reveal group flex min-h-[270px] flex-col items-start rounded-[23px] bg-white p-[25px] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_16px_36px_rgba(31,69,42,0.08)] max-[760px]:min-h-0 max-[760px]:p-[21px]"
                >
                  <div className="mb-[15px] grid h-[124px] w-full place-items-center rounded-[17px] bg-[#f2f7f0] max-[760px]:h-[116px]">
                    {card.svg}
                  </div>
                  <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                    {card.label}
                  </span>
                  <h3 className="my-2 text-[20px] leading-[1.28] font-black tracking-[-0.5px] text-ink">
                    {card.title}
                  </h3>
                  <p className="m-0 text-[13px] leading-[1.75] text-muted">{card.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Cara Kerja */}
        <section
          className="relative overflow-hidden bg-white py-[108px] max-[900px]:py-[86px] max-[760px]:py-[70px]"
          id="cara-kerja"
        >
          <div className={SHELL_CLASS}>
            <div className="reveal mb-12 flex items-end justify-between gap-[35px] max-[760px]:mb-8 max-[760px]:block">
              <header className="max-w-[700px]">
                <span className="inline-flex items-center gap-[10px] text-[11px] font-black tracking-[1px] text-brand-dark uppercase">
                  <i className="block h-[3px] w-[23px] rounded-[5px] bg-gold" aria-hidden="true" /> Mulai dengan
                  sederhana
                </span>
                <h2 className="mt-[17px] mb-0 text-[clamp(34px,4.2vw,52px)] leading-[1.13] font-black tracking-[-2px] text-ink max-[760px]:text-[clamp(32px,9vw,43px)] max-[760px]:tracking-[-1.6px]">
                  Catat hari ini.
                  <br />
                  <em className="not-italic text-brand">Pahami usahamu besok.</em>
                </h2>
              </header>
              <p className="mb-[7px] max-w-[350px] text-[15px] leading-[1.8] text-muted max-[760px]:mt-4">
                Tak perlu belajar istilah akuntansi. Masukkan kegiatan usaha seperti biasa, Sakti membantu
                merapikannya.
              </p>
            </div>

            <div className="workflow-track grid grid-cols-[1fr_48px_1fr_48px_1fr] items-start gap-3 max-[900px]:grid-cols-[1fr_30px_1fr_30px_1fr] max-[900px]:gap-[7px] max-[760px]:grid-cols-1 max-[760px]:gap-[13px]">
              <article className="reveal group text-center max-[760px]:grid max-[760px]:grid-cols-[105px_1fr] max-[760px]:items-center max-[760px]:gap-x-4 max-[760px]:text-left">
                <div className="mb-[17px] grid h-[170px] place-items-center rounded-[21px] bg-[#f3f8f1] max-[760px]:row-span-3 max-[760px]:m-0 max-[760px]:h-[105px]">
                  <WorkflowInputSvg />
                </div>
                <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                  Mulai dari kegiatanmu
                </span>
                <h3 className="my-2 text-[19px] font-black text-ink max-[760px]:my-1 max-[760px]:text-[17px]">
                  Masukkan transaksi
                </h3>
                <p className="mx-auto my-0 max-w-[270px] text-[13px] leading-[1.75] text-muted max-[760px]:m-0">
                  Tulis nominal, foto nota, atau ceritakan lewat suara.
                </p>
              </article>

              <div className="grid h-[170px] place-items-center text-[#74a87a] max-[760px]:hidden" aria-hidden="true">
                <WorkflowArrowSvg />
              </div>

              <article className="reveal group text-center max-[760px]:grid max-[760px]:grid-cols-[105px_1fr] max-[760px]:items-center max-[760px]:gap-x-4 max-[760px]:text-left">
                <div className="mb-[17px] grid h-[170px] place-items-center rounded-[21px] bg-[#f3f8f1] max-[760px]:row-span-3 max-[760px]:m-0 max-[760px]:h-[105px]">
                  <WorkflowCheckSvg />
                </div>
                <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                  Periksa sebentar
                </span>
                <h3 className="my-2 text-[19px] font-black text-ink max-[760px]:my-1 max-[760px]:text-[17px]">
                  Pastikan catatan benar
                </h3>
                <p className="mx-auto my-0 max-w-[270px] text-[13px] leading-[1.75] text-muted max-[760px]:m-0">
                  Periksa hasil pembacaan dan ubah jika ada yang kurang tepat.
                </p>
              </article>

              <div className="grid h-[170px] place-items-center text-[#74a87a] max-[760px]:hidden" aria-hidden="true">
                <WorkflowArrowSvg />
              </div>

              <article className="reveal group text-center max-[760px]:grid max-[760px]:grid-cols-[105px_1fr] max-[760px]:items-center max-[760px]:gap-x-4 max-[760px]:text-left">
                <div className="mb-[17px] grid h-[170px] place-items-center rounded-[21px] bg-[#f3f8f1] max-[760px]:row-span-3 max-[760px]:m-0 max-[760px]:h-[105px]">
                  <WorkflowResultSvg />
                </div>
                <span className="text-[10px] font-black tracking-[0.9px] text-brand-dark uppercase">
                  Lihat gambaran usaha
                </span>
                <h3 className="my-2 text-[19px] font-black text-ink max-[760px]:my-1 max-[760px]:text-[17px]">
                  Pahami hasilnya
                </h3>
                <p className="mx-auto my-0 max-w-[270px] text-[13px] leading-[1.75] text-muted max-[760px]:m-0">
                  Pantau arus kas, modal per kg, cuaca, dan laporan usaha.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="relative bg-canvas py-[108px] max-[900px]:py-[86px] max-[760px]:py-[70px]" id="faq">
          <div
            className={`${SHELL_CLASS} grid grid-cols-[0.8fr_1.2fr] items-start gap-20 max-[900px]:gap-10 max-[760px]:grid-cols-1 max-[760px]:gap-[22px]`}
          >
            <div className="reveal sticky top-[120px] max-[760px]:static">
              <span className="inline-flex items-center gap-[10px] text-[11px] font-black tracking-[1px] text-brand-dark uppercase">
                <i className="block h-[3px] w-[23px] rounded-[5px] bg-gold" aria-hidden="true" /> Ada yang ingin
                ditanyakan?
              </span>
              <h2 className="mt-[17px] mb-[15px] text-[clamp(34px,4.2vw,52px)] leading-[1.13] font-black tracking-[-2px] text-ink max-[760px]:text-[clamp(32px,9vw,43px)] max-[760px]:tracking-[-1.6px]">
                Hal penting
                <br />
                sebelum mulai.
              </h2>
              <p className="m-0 max-w-[590px] text-[16px] leading-[1.85] text-muted max-[760px]:text-[15px]">
                Sakti dibuat agar urusan keuangan tani terasa lebih mudah dipahami, bahkan jika kamu belum
                pernah membuat pembukuan.
              </p>
              <FaqAsideSvg />
            </div>

            <LandingFaqAccordion items={FAQ_ITEMS} />
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-canvas pt-[26px] pb-[105px] max-[760px]:pt-[10px] max-[760px]:pb-[70px]">
          <div className={SHELL_CLASS}>
            <div className="reveal relative grid min-h-[340px] grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] items-center gap-5 overflow-hidden rounded-[29px] bg-brand-deep py-12 pr-[5.5%] pl-[7%] text-white max-[900px]:grid-cols-[minmax(0,1fr)_minmax(240px,0.72fr)] max-[900px]:gap-2 max-[900px]:px-[5%] max-[760px]:flex max-[760px]:min-h-0 max-[760px]:flex-col max-[760px]:items-stretch max-[760px]:gap-0 max-[760px]:rounded-[23px] max-[760px]:px-6 max-[760px]:py-8">
              <svg
                className="pointer-events-none absolute inset-0 z-0 block h-full w-full"
                viewBox="0 0 1200 400"
                preserveAspectRatio="none"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M240 400C480 400 620 275 860 270c150-3 245-25 340-45v175H240z" fill="#258346" />
              </svg>

              <div className="relative z-[1] max-w-[620px] max-[760px]:max-w-none">
                <span className="text-[10px] font-black tracking-[0.9px] text-[#f5c85d] uppercase">
                  Mulai dari satu catatan
                </span>
                <h2 className="my-[13px] max-w-[620px] text-[clamp(30px,4vw,46px)] leading-[1.13] font-black tracking-[-1.7px] max-[900px]:text-[clamp(30px,4vw,40px)] max-[760px]:text-[33px] max-[760px]:tracking-[-1px]">
                  Usaha tani yang terarah dimulai dari catatan yang sederhana.
                </h2>
                <p className="m-0 max-w-[510px] text-[15px] leading-[1.8] text-white/80">
                  Coba Sakti dan lihat bagaimana catatan harian bisa membantu kamu memahami usaha dengan lebih
                  baik.
                </p>
                <div className="mt-[25px] flex flex-wrap gap-3">
                  <Link href="/daftar" className="btn-tactile btn-tactile-gold group">
                    Mulai Gratis{' '}
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                  </Link>
                  <Link
                    href="/masuk"
                    className="btn-tactile border border-white/30 bg-white/10 text-white hover:bg-white/20"
                  >
                    Masuk Akun
                  </Link>
                </div>
              </div>

              <div
                className="relative isolate z-[1] grid min-h-[285px] self-stretch place-items-center max-[900px]:min-h-[255px] max-[760px]:hidden"
                aria-label="Area ilustrasi maskot Sakti"
              >
                <svg
                  className="pointer-events-none absolute top-[2%] right-[3%] -z-[1] h-24 w-24"
                  viewBox="0 0 100 100"
                  aria-hidden="true"
                  focusable="false"
                >
                  <circle cx="50" cy="50" r="31" fill="#f5c85d" />
                  <circle cx="50" cy="50" r="44" fill="none" stroke="#f5c85d" strokeOpacity=".25" strokeWidth="2" />
                </svg>
                <div
                  className="mascot-halo-glass absolute -z-[1] aspect-square w-[min(84%,290px)] rounded-full"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute bottom-[6%] left-1/2 z-[1] h-[22px] w-[min(56%,175px)] -translate-x-1/2 rounded-full bg-[rgba(8,36,18,0.28)] blur-[8px]"
                  aria-hidden="true"
                />
                <Image
                  src="/images/sakti-final-cta.webp"
                  alt="Maskot Sakti"
                  width={300}
                  height={285}
                  className="cta-mascot-drop-shadow relative z-[2] block h-full w-[min(82%,300px)] object-contain"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-brand-nav pt-12 pb-6 text-[#e8f1e9]">
        <div className={SHELL_CLASS}>
          <div className="grid grid-cols-[1.4fr_0.8fr_0.8fr] gap-[50px] pb-[38px] max-[760px]:grid-cols-2 max-[760px]:gap-7 max-[390px]:gap-[22px]">
            <div className="max-[760px]:col-span-full">
              <a className="inline-flex items-center gap-[10px]" href="#beranda" aria-label="Sakti, beranda">
                <span className="brand-mark-3d grid h-[39px] w-[39px] place-items-center rounded-[13px] bg-brand p-0.5">
                  <Image
                    src="/images/icon.webp"
                    alt=""
                    width={39}
                    height={39}
                    className="block h-full w-full rounded-[10px] object-contain"
                  />
                </span>
                <span className="text-[22px] font-black tracking-[-1.2px] text-white">
                  sakti<span className="text-[#f5c85d]">.</span>
                </span>
              </a>
              <p className="mt-[17px] mb-0 max-w-[340px] text-[14px] leading-[1.8] text-[#b4c9b8]">
                Sahabat digital untuk membantu petani mengelola usaha, memahami hasil panen, dan merencanakan
                langkah berikutnya dengan lebih percaya diri.
              </p>
            </div>

            <div>
              <h3 className="mt-[3px] mb-[17px] text-[12px] font-extrabold tracking-[0.8px] text-white uppercase">
                Jelajahi
              </h3>
              <a href="#masalah" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Masalah petani
              </a>
              <a href="#solusi" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Solusi Sakti
              </a>
              <a href="#cara-kerja" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Cara kerja
              </a>
              <a href="#faq" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Pertanyaan umum
              </a>
            </div>

            <div>
              <h3 className="mt-[3px] mb-[17px] text-[12px] font-extrabold tracking-[0.8px] text-white uppercase">
                Akses
              </h3>
              <Link href="/masuk" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Masuk akun
              </Link>
              <Link href="/daftar" className="my-3 block w-fit text-[12px] text-[#b9cdbd] transition-colors hover:text-white">
                Buat akun gratis
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-[rgba(220,239,222,0.16)] pt-5 text-[11px] text-[#9eb7a3]">
            <span>&copy; 2026 Sakti. Dibuat untuk mendukung usaha tani Indonesia.</span>
            <span>Sumber data cuaca: BMKG Open Data.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
