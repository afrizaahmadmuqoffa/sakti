'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  CloudSun,
  Eye,
  EyeOff,
  IdCard,
  Lock,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { AuthAside } from '@/components/auth/AuthAside';
import {
  RegionSelectFields,
  type RegionSelectionValue,
} from '@/components/shared/RegionSelectFields';
import { COMMODITY_OPTIONS } from '@/lib/regions';
import { ButtonSpinner } from '@/components/shared/Skeleton';
import { clearOfflineUserData } from '@/lib/offline/db';

type BannerState = { type: 'success' | 'error'; text: string } | null;

export function DaftarClient() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [commodity, setCommodity] = useState<string>(COMMODITY_OPTIONS[0]);
  const [region, setRegion] = useState<RegionSelectionValue>({
    province: 'Jawa Tengah',
    regency: 'Kab. Sragen',
    district: 'Karangmalang',
    villageName: 'Kedungwaduk',
    adm4: '33.14.09.2001',
  });
  const [banner, setBanner] = useState<BannerState>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleNextStep = () => {
    if (!fullName.trim() || !contact.trim() || password.length < 8) {
      setBanner({
        type: 'error',
        text: 'Lengkapi nama, nomor HP atau email, dan kata sandi minimal 8 karakter terlebih dahulu.',
      });
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setBanner({
        type: 'error',
        text: 'Kata sandi harus kombinasi huruf dan angka (minimal 8 karakter).',
      });
      return;
    }
    setBanner(null);
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep();
      return;
    }
    setSubmitting(true);
    setBanner(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          contact: contact.trim(),
          password,
          provinceName: region.province,
          regencyName: region.regency,
          districtName: region.district,
          villageName: region.villageName,
          bmkgAdm4Code: region.adm4,
          primaryCommodity: commodity,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Pendaftaran belum berhasil. Periksa kembali isian Anda.',
        });
        setSubmitting(false);
        return;
      }

      await clearOfflineUserData();
      setBanner({
        type: 'success',
        text: `Akun ${fullName.trim()} (${region.villageName}, komoditas ${commodity}) siap! Membuka Beranda...`,
      });
      router.push('/app');
      router.refresh();
    } catch {
      setBanner({
        type: 'error',
        text: 'Gagal terhubung ke server saat mendaftar. Periksa koneksi internet Anda.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <main className="flex-1 py-7 pb-12 max-[760px]:py-5 max-[760px]:pb-9">
        <div className="mx-auto w-[min(1180px,calc(100%-48px))] max-[960px]:max-w-[620px] max-[760px]:w-[min(calc(100%-32px),560px)]">
          <div className="mb-4 flex items-center justify-start">
            <Link href="/" className="btn-tactile-back">
              <ArrowLeft className="h-4 w-4 text-brand-dark" strokeWidth={2.25} aria-hidden="true" /> Kembali ke
              Beranda
            </Link>
          </div>

          <div className="grid grid-cols-[0.86fr_1.14fr] items-stretch gap-8 max-[960px]:grid-cols-1">
            <AuthAside
              ariaLabel="Langkah memulai Sakti"
              heading="Siap merapikan usaha tani dalam 1 menit."
              description="Cukup isi data singkat dan lokasi desa agar prakiraan cuaca BMKG serta catatan lahanmu langsung tepat sasaran."
              mascotSrc="/images/sakti-final-cta.webp"
              mascotAlt="Maskot Sakti siap membantu pendaftaran"
              minHeightClass="min-h-[560px]"
            />

            <section
              className="flex flex-col justify-center rounded-[26px] border-2 border-line bg-white px-9 py-[34px] shadow-[0_18px_46px_rgba(31,69,42,0.06)] max-[760px]:rounded-[22px] max-[760px]:px-5 max-[760px]:py-6"
              aria-labelledby="signupTitle"
            >
              <div>
                <h1
                  id="signupTitle"
                  className="mb-[6px] text-[27px] font-black tracking-[-0.9px] text-ink max-[760px]:text-[24px]"
                >
                  Buat Akun Sakti Gratis
                </h1>
                <p className="m-0 text-[14px] leading-[1.6] text-muted">
                  Lengkapi 2 langkah singkat berikut untuk mulai mencatat usaha tani.
                </p>
              </div>

              {/* Wizard Progress */}
              <div
                className="mt-5 rounded-2xl border-[1.5px] border-line bg-[#f8faf7] px-4 py-[14px]"
                aria-label="Tahapan pendaftaran"
              >
                <div className="grid grid-cols-2 gap-2 max-[760px]:grid-cols-1 max-[760px]:gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBanner(null);
                      setStep(1);
                    }}
                    className={`flex items-center gap-2 rounded-[10px] px-2 py-[6px] text-left text-[12px] font-extrabold transition ${
                      step === 1
                        ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.06)]'
                        : 'text-brand-dark'
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 flex-none place-items-center rounded-full text-[11px] font-black tabular-nums ${
                        step === 1
                          ? 'bg-brand text-white'
                          : 'border-[1.5px] border-brand-border bg-brand-pale text-brand-dark'
                      }`}
                    >
                      {step > 1 ? <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" /> : '1'}
                    </span>
                    <span>Data Akun</span>
                  </button>

                  <button
                    type="button"
                    disabled={step < 2}
                    onClick={() => setStep(2)}
                    className={`flex items-center gap-2 rounded-[10px] px-2 py-[6px] text-left text-[12px] font-extrabold transition disabled:opacity-65 ${
                      step === 2
                        ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.06)]'
                        : 'text-muted'
                    }`}
                  >
                    <span
                      className={`grid h-6 w-6 flex-none place-items-center rounded-full text-[11px] font-black tabular-nums ${
                        step === 2 ? 'bg-brand text-white' : 'bg-line text-muted'
                      }`}
                    >
                      2
                    </span>
                    <span>Lokasi &amp; Komoditas</span>
                  </button>
                </div>

                <div className="mt-3 h-[6px] overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-brand transition-all duration-300"
                    style={{ width: step === 1 ? '50%' : '100%' }}
                  />
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                {step === 1 ? (
                  <div className="mt-[22px]">
                    <div className="mb-[14px] flex items-center justify-between gap-[10px]">
                      <h2 className="m-0 inline-flex items-center gap-2 text-[15px] font-black text-ink">
                        <IdCard className="h-4 w-4 text-brand" strokeWidth={2.25} aria-hidden="true" /> Langkah 1:
                        Data Akun
                      </h2>
                    </div>

                    <div className="mb-[14px]">
                      <label htmlFor="fullName" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                        Nama Lengkap
                      </label>
                      <div className="relative">
                        <User
                          className="pointer-events-none absolute top-1/2 left-[15px] h-4 w-4 -translate-y-1/2 text-muted"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                        <input
                          id="fullName"
                          name="fullName"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Masukkan nama lengkap Anda"
                          required
                          className="min-h-[49px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] py-[11px] pr-[14px] pl-[42px] text-[15px] font-bold text-ink placeholder:text-[14px] placeholder:font-semibold placeholder:text-[#9aa89d] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mb-[14px]">
                      <label htmlFor="contact" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                        Nomor HP atau Email
                      </label>
                      <div className="relative">
                        <Phone
                          className="pointer-events-none absolute top-1/2 left-[15px] h-4 w-4 -translate-y-1/2 text-muted"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                        <input
                          id="contact"
                          name="contact"
                          type="text"
                          value={contact}
                          onChange={(e) => setContact(e.target.value)}
                          placeholder="081234567890"
                          required
                          className="min-h-[49px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] py-[11px] pr-[14px] pl-[42px] text-[15px] font-bold text-ink placeholder:text-[14px] placeholder:font-semibold placeholder:text-[#9aa89d] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="mb-0">
                      <label htmlFor="password" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute top-1/2 left-[15px] h-4 w-4 -translate-y-1/2 text-muted"
                          strokeWidth={2.25}
                          aria-hidden="true"
                        />
                        <input
                          id="password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min. 8 karakter"
                          required
                          className="min-h-[49px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] py-[11px] pr-[46px] pl-[42px] text-[15px] font-bold text-ink placeholder:text-[14px] placeholder:font-semibold placeholder:text-[#9aa89d] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                          className="absolute top-1/2 right-2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-[10px] text-muted transition hover:bg-brand-pale hover:text-brand-dark"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <p className="mt-[5px] mb-0 text-[12px] font-semibold text-muted">
                        Kombinasi minimal 8 huruf dan angka.
                      </p>
                    </div>

                    <div className="mt-6 grid gap-3">
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="btn-tactile btn-tactile-primary min-h-[52px] w-full rounded-[14px] text-[15px]"
                      >
                        Lanjut ke Lokasi &amp; Komoditas{' '}
                        <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-[22px]">
                    <div className="mb-[14px] flex flex-wrap items-center justify-between gap-[10px] max-[760px]:flex-col max-[760px]:items-start">
                      <h2 className="m-0 inline-flex items-center gap-2 text-[15px] font-black text-ink">
                        <MapPin className="h-4 w-4 text-brand" strokeWidth={2.25} aria-hidden="true" /> Langkah 2:
                        Lokasi &amp; Komoditas
                      </h2>
                      <span className="inline-flex items-center gap-[6px] rounded-full bg-brand-pale px-[11px] py-[5px] text-[11px] font-extrabold text-brand-dark tabular-nums">
                        <CloudSun className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> ADM4:{' '}
                        {region.adm4}
                      </span>
                    </div>

                    <RegionSelectFields value={region} onChange={setRegion} idPrefix="daftar" />

                    <div className="mt-4">
                      <label htmlFor="commodity" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                        Komoditas Utama
                      </label>
                      <select
                        id="commodity"
                        name="commodity"
                        value={commodity}
                        onChange={(e) => setCommodity(e.target.value)}
                        className="min-h-[49px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[11px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
                      >
                        {COMMODITY_OPTIONS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mt-6 grid grid-cols-[auto_1fr] gap-3 max-[760px]:grid-cols-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBanner(null);
                          setStep(1);
                        }}
                        className="btn-tactile btn-tactile-outline"
                      >
                        <ArrowLeft className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Kembali
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        aria-busy={submitting}
                        className="btn-tactile btn-tactile-primary min-h-[52px] w-full rounded-[14px] text-[15px]"
                      >
                        {submitting ? (
                          <>
                            <ButtonSpinner /> Membuat Akun...
                          </>
                        ) : (
                          <>
                            Buat Akun &amp; Mulai Catat{' '}
                            <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {banner && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`mt-4 flex items-start gap-[11px] rounded-[14px] border-[1.5px] px-4 py-[14px] text-[13px] leading-[1.55] font-bold ${
                      banner.type === 'success'
                        ? 'border-brand-border bg-brand-pale text-[#165e2d]'
                        : 'border-danger-border bg-danger-soft text-danger'
                    }`}
                  >
                    {banner.type === 'success' ? (
                      <CircleCheck className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
                    ) : (
                      <CircleAlert className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
                    )}
                    <span>{banner.text}</span>
                  </div>
                )}
              </form>

              <div className="mt-[22px] border-t border-line pt-[18px] text-center text-[14px] font-bold text-muted">
                Sudah punya akun?{' '}
                <Link href="/masuk" className="font-extrabold text-brand-dark hover:underline">
                  Masuk di sini
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
