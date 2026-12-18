'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  User,
  X,
} from 'lucide-react';
import { AuthAside } from '@/components/auth/AuthAside';
import { ButtonSpinner } from '@/components/shared/Skeleton';
import { clearOfflineUserData } from '@/lib/offline/db';

type BannerState = { type: 'success' | 'info' | 'error'; text: string } | null;
type DemoCredentials = { email: string; password: string };
type CopiedField = 'email' | 'password' | 'both' | null;

export function MasukClient({ demoAvailable = false }: { demoAvailable?: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [banner, setBanner] = useState<BannerState>(null);
  const [submitting, setSubmitting] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoCredentials, setDemoCredentials] = useState<DemoCredentials | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<CopiedField>(null);
  const copyResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demoButtonRef = useRef<HTMLButtonElement | null>(null);
  const demoCloseButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!demoOpen) return;
    demoCloseButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDemoOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [demoOpen]);

  const closeDemoModal = () => {
    setDemoOpen(false);
    setCopiedField(null);
    if (copyResetTimerRef.current) {
      clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = null;
    }
    demoButtonRef.current?.focus();
  };

  const handleDemoToggle = async () => {
    if (demoOpen) {
      closeDemoModal();
      return;
    }
    if (demoCredentials) {
      setDemoOpen(true);
      return;
    }

    setDemoLoading(true);
    try {
      const res = await fetch('/api/auth/demo-credentials', { cache: 'no-store' });
      const data = (await res.json()) as Partial<DemoCredentials> & { error?: string };
      if (!res.ok || !data.email || !data.password) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Akun demo belum bisa dimuat. Coba lagi.',
        });
        return;
      }
      setDemoCredentials({ email: data.email, password: data.password });
      setDemoOpen(true);
    } catch {
      setBanner({
        type: 'error',
        text: 'Gagal memuat akun demo. Periksa koneksi internet Anda.',
      });
    } finally {
      setDemoLoading(false);
    }
  };

  const handleCopyDemo = async (field: Exclude<CopiedField, null>, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(area);
        if (!copied) throw new Error('copy failed');
      }
      setCopiedField(field);
      if (copyResetTimerRef.current) clearTimeout(copyResetTimerRef.current);
      copyResetTimerRef.current = setTimeout(() => setCopiedField(null), 1800);
    } catch {
      setBanner({
        type: 'error',
        text: 'Gagal menyalin kredensial. Pilih teksnya lalu salin manual.',
      });
    }
  };

  const handleForgot = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setBanner({
      type: 'info',
      text: 'Tautan pemulihan kata sandi akan dikirim ke email atau nomor HP terdaftar.',
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = identifier.trim();
    if (!id || password.length < 8) {
      setBanner({
        type: 'error',
        text: 'Mohon isi email atau nomor HP dan kata sandi minimal 8 karakter terlebih dahulu.',
      });
      return;
    }
    setSubmitting(true);
    setBanner({
      type: 'info',
      text: 'Memeriksa akun Sakti Anda...',
    });

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: id, password }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setBanner({
          type: 'error',
          text: data.error ?? 'Email/nomor HP atau kata sandi belum sesuai.',
        });
        setSubmitting(false);
        return;
      }
      await clearOfflineUserData();
      setBanner({
        type: 'success',
        text: `Login berhasil untuk ${id}. Membuka Beranda Buku Tani...`,
      });
      router.push('/app');
      router.refresh();
    } catch {
      setBanner({
        type: 'error',
        text: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
      });
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <main className="grid flex-1 items-center py-7 pb-11 max-[760px]:py-5 max-[760px]:pb-9">
        <div className="mx-auto w-[min(1180px,calc(100%-48px))] max-[960px]:max-w-[560px] max-[760px]:w-[min(calc(100%-32px),540px)]">
          <div className="mb-4 flex items-center justify-start">
            <Link href="/" className="btn-tactile-back">
              <ArrowLeft className="h-4 w-4 text-brand-dark" strokeWidth={2.25} aria-hidden="true" /> Kembali ke
              Beranda
            </Link>
          </div>

          <div className="grid grid-cols-[0.96fr_1.04fr] items-stretch gap-8 max-[960px]:grid-cols-1">
            <AuthAside
              ariaLabel="Informasi masuk Sakti"
              heading="Lanjutkan catatan usaha tanimu hari ini."
              description="Semua modal per kilogram, pengingat kasbon, cuaca desa, dan laporan usaha UMKM tersimpan rapi dalam satu tempat."
              mascotSrc="/images/sakti-hero.webp"
              mascotAlt="Maskot Sakti menyapa petani"
            />

            <section
              className="flex flex-col justify-center rounded-[26px] border-2 border-line bg-white p-9 shadow-[0_18px_46px_rgba(31,69,42,0.06)] max-[760px]:rounded-[22px] max-[760px]:px-5 max-[760px]:py-6"
              aria-labelledby="loginTitle"
            >
              <div className="mb-6">
                <h1
                  id="loginTitle"
                  className="mb-[6px] text-[27px] font-black tracking-[-0.9px] text-ink max-[760px]:text-[24px]"
                >
                  Masuk ke Sakti
                </h1>
                <p className="m-0 text-[14px] leading-[1.6] text-muted">
                  Masuk dengan email atau nomor HP untuk membuka catatan usaha tani Anda.
                </p>
              </div>

              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-4">
                  <label htmlFor="identifier" className="mb-[7px] block text-[13px] font-extrabold text-ink">
                    Email atau Nomor HP
                  </label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute top-1/2 left-[15px] h-4 w-4 -translate-y-1/2 text-muted"
                      strokeWidth={2.25}
                      aria-hidden="true"
                    />
                    <input
                      id="identifier"
                      name="identifier"
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="081234567890 atau email@contoh.id"
                      required
                      className="min-h-[50px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] py-3 pr-4 pl-[43px] text-[16px] font-bold text-ink placeholder:text-[14px] placeholder:font-semibold placeholder:text-[#9aa89d] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mb-4">
                  <label htmlFor="password" className="mb-[7px] block text-[13px] font-extrabold text-ink">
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
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      required
                      className="min-h-[50px] w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] py-3 pr-12 pl-[43px] text-[16px] font-bold text-ink placeholder:text-[14px] placeholder:font-semibold placeholder:text-[#9aa89d] focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.16)] focus:outline-none"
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
                </div>

                <div className="mt-1 mb-5 flex items-center justify-between gap-3 text-[13px]">
                  <label className="inline-flex items-center gap-2 font-bold text-muted">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="h-[18px] w-[18px] accent-brand"
                    />
                    Ingat di perangkat ini
                  </label>
                  <button
                    type="button"
                    onClick={handleForgot}
                    className="font-extrabold text-brand-dark hover:underline"
                  >
                    Lupa kata sandi?
                  </button>
                </div>

                <div className="grid gap-3">
                  <button
                    type="submit"
                    disabled={submitting}
                    aria-busy={submitting}
                    className="btn-tactile btn-tactile-primary min-h-[52px] w-full rounded-[14px] text-[15px]"
                  >
                    {submitting ? (
                      <>
                        <ButtonSpinner /> Memeriksa Akun...
                      </>
                    ) : (
                      <>
                        Masuk ke Buku Tani <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                      </>
                    )}
                  </button>

                  {demoAvailable && (
                    <button
                      ref={demoButtonRef}
                      type="button"
                      onClick={() => void handleDemoToggle()}
                      disabled={demoLoading}
                      aria-busy={demoLoading}
                      aria-haspopup="dialog"
                      aria-expanded={demoOpen}
                      className="btn-tactile btn-tactile-outline min-h-[48px] w-full rounded-[14px] text-[14px] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {demoLoading ? (
                        <>
                          <ButtonSpinner /> Memuat Akun Demo...
                        </>
                      ) : (
                        <>
                          <KeyRound className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                          {demoOpen ? 'Tutup Akun Demo' : 'Lihat Akun Demo'}
                        </>
                      )}
                    </button>
                  )}
                </div>

                {demoOpen && demoCredentials && (
                  <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="demoCredentialsTitle"
                    aria-describedby="demoCredentialsDesc"
                    onClick={(event) => {
                      if (event.target === event.currentTarget) closeDemoModal();
                    }}
                  >
                    <div
                      id="demoCredentialsPanel"
                      className="sheet-animate max-h-[calc(100vh-36px)] w-[min(440px,100%)] overflow-y-auto rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]"
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div>
                          <h2 id="demoCredentialsTitle" className="m-0 text-[18px] font-black text-ink">
                            Akun Demo Siap Pakai
                          </h2>
                          <p id="demoCredentialsDesc" className="mt-1 mb-0 text-[13px] leading-[1.55] font-bold text-muted">
                            Salin email atau kata sandi, lalu tempel ke formulir masuk.
                          </p>
                        </div>
                        <button
                          ref={demoCloseButtonRef}
                          type="button"
                          onClick={closeDemoModal}
                          aria-label="Tutup akun demo"
                          className="grid h-11 w-11 flex-none place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink transition hover:border-brand hover:bg-brand-pale hover:text-brand-dark"
                        >
                          <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      </div>

                      <div className="grid gap-2.5">
                        <div className="rounded-[13px] border-[1.5px] border-gold-border bg-gold-soft px-3.5 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-extrabold text-gold-ink">Email</span>
                            <button
                              type="button"
                              onClick={() => void handleCopyDemo('email', demoCredentials.email)}
                              aria-label="Salin email akun demo"
                              className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12px] font-extrabold text-brand-dark transition hover:bg-white"
                            >
                              {copiedField === 'email' ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                              )}
                              {copiedField === 'email' ? 'Tersalin' : 'Salin'}
                            </button>
                          </div>
                          <code className="mt-2 block rounded-[8px] border border-[#efd89e] bg-white px-2.5 py-2 font-mono text-[13px] font-bold break-all text-ink select-all">
                            {demoCredentials.email}
                          </code>
                        </div>

                        <div className="rounded-[13px] border-[1.5px] border-gold-border bg-gold-soft px-3.5 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[12px] font-extrabold text-gold-ink">Kata Sandi</span>
                            <button
                              type="button"
                              onClick={() => void handleCopyDemo('password', demoCredentials.password)}
                              aria-label="Salin kata sandi akun demo"
                              className="inline-flex items-center gap-1.5 rounded-[9px] px-2.5 py-1.5 text-[12px] font-extrabold text-brand-dark transition hover:bg-white"
                            >
                              {copiedField === 'password' ? (
                                <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                              )}
                              {copiedField === 'password' ? 'Tersalin' : 'Salin'}
                            </button>
                          </div>
                          <code className="mt-2 block rounded-[8px] border border-[#efd89e] bg-white px-2.5 py-2 font-mono text-[13px] font-bold break-all text-ink select-all">
                            {demoCredentials.password}
                          </code>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyDemo(
                            'both',
                            `${demoCredentials.email}\n${demoCredentials.password}`
                          )
                        }
                        className="btn-tactile btn-tactile-primary mt-4 min-h-[46px] w-full justify-center rounded-[13px] text-[14px]"
                      >
                        {copiedField === 'both' ? (
                          <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                        ) : (
                          <Copy className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                        )}
                        {copiedField === 'both' ? 'Kredensial Tersalin' : 'Salin Keduanya'}
                      </button>
                      <span className="sr-only" role="status" aria-live="polite">
                        {copiedField ? 'Kredensial tersalin ke papan klip.' : ''}
                      </span>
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
                        : banner.type === 'info'
                          ? 'border-info-border bg-info-soft text-[#1e40af]'
                          : 'border-danger-border bg-danger-soft text-danger'
                    }`}
                  >
                    {banner.type === 'success' && (
                      <CircleCheck className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
                    )}
                    {banner.type === 'info' && (
                      <Info className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
                    )}
                    {banner.type === 'error' && (
                      <CircleAlert className="mt-0.5 h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
                    )}
                    <span>{banner.text}</span>
                  </div>
                )}
              </form>

              <div className="mt-[22px] border-t border-line pt-[18px] text-center text-[14px] font-bold text-muted">
                Belum punya akun?{' '}
                <Link href="/daftar" className="font-extrabold text-brand-dark hover:underline">
                  Buat akun gratis
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
