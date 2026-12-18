'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  BookOpen,
  Camera,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CloudSun,
  FileText,
  HandCoins,
  Home,
  LogOut,
  Mic,
  Plus,
  Settings,
  Sprout,
  SquarePen,
  User,
  Wifi,
  X,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import { getInitials } from '@/lib/calculations';
import { clearOfflineUserData } from '@/lib/offline/db';

const DESKTOP_LINKS = [
  { id: 'beranda', href: '/app', label: 'Beranda', Icon: Home },
  { id: 'transaksi', href: '/app/transaksi', label: 'Buku Tani', Icon: BookOpen },
  { id: 'lahan', href: '/app/lahan', label: 'Lahan & Siklus', Icon: Sprout },
  { id: 'kasbon', href: '/app/kasbon', label: 'Kasbon & Aset', Icon: HandCoins },
  { id: 'pasar-cuaca', href: '/app/pasar-cuaca', label: 'Cuaca & Harga', Icon: CloudSun },
  { id: 'laporan', href: '/app/laporan', label: 'Laporan Usaha', Icon: FileText },
  { id: 'pengaturan', href: '/app/pengaturan', label: 'Pengaturan', Icon: Settings },
] as const;

function resolvePageId(pathname: string): string {
  if (pathname === '/app') return 'beranda';
  if (pathname.startsWith('/app/transaksi') || pathname.startsWith('/app/catat')) return 'transaksi';
  if (pathname.startsWith('/app/lahan')) return 'lahan';
  if (pathname.startsWith('/app/kasbon')) return 'kasbon';
  if (pathname.startsWith('/app/pasar-cuaca')) return 'pasar-cuaca';
  if (pathname.startsWith('/app/laporan')) return 'laporan';
  if (pathname.startsWith('/app/pengaturan')) return 'pengaturan';
  return 'beranda';
}

const ROUTE_TITLES: Record<string, string> = {
  '/app': 'Beranda | Sakti',
  '/app/transaksi': 'Buku Tani | Sakti',
  '/app/catat': 'Catat Transaksi | Sakti',
  '/app/lahan': 'Lahan & Siklus Tanam | Sakti',
  '/app/kasbon': 'Kasbon & Aset Usaha | Sakti',
  '/app/pasar-cuaca': 'Cuaca BMKG & Harga Anti-Tengkulak | Sakti',
  '/app/laporan': 'Laporan Usaha UMKM | Sakti',
  '/app/pengaturan': 'Pengaturan | Sakti',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const activePage = resolvePageId(pathname);

  useEffect(() => {
    const title = ROUTE_TITLES[pathname];
    if (title) document.title = title;
  }, [pathname]);
  const {
    isOffline,
    isHydrated,
    isSyncing,
    pendingQueueCount,
    pendingTxQueueCount,
    needsConfirmationCount,
    debts,
    toggleOffline,
    quickSheetOpen,
    setQuickSheetOpen,
    toastMessage,
    toastTone,
    profile,
  } = useSaktiApp();
  const isToastError = toastTone === 'error';
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const unpaidPayablesCount = debts.filter(
    (d) => d.type === 'payable' && d.totalAmountIdr - d.paidAmountIdr > 0
  ).length;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await clearOfflineUserData();
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors when signing out locally
    }
    router.push('/masuk');
    router.refresh();
  };

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    void handleLogout();
  };

  useEffect(() => {
    if (!quickSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickSheetOpen, setQuickSheetOpen]);

  useEffect(() => {
    if (!logoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLogoutConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [logoutConfirmOpen]);

  const shortRegency = profile.regency.replace(/^Kab\.\s*/i, '');
  const shortVillage = profile.villageName.replace(/^Desa\s*/i, '');

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Left Sidebar (>= 1024px) */}
      <aside
        className="print-hide fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-[rgba(220,239,222,0.12)] bg-brand-nav px-4 pt-[22px] pb-[18px] text-[#e8f1e9] lg:flex"
        aria-label="Navigasi utama aplikasi"
      >
        <Link href="/app" className="inline-flex items-center gap-[10px] px-2 pt-1 pb-[22px]" aria-label="Beranda Sakti">
          <span className="brand-mark-3d grid h-[38px] w-[38px] flex-none place-items-center rounded-xl bg-brand p-0.5">
            <Image
              src="/images/icon.webp"
              alt=""
              width={38}
              height={38}
              className="block h-full w-full rounded-[10px] object-contain"
            />
          </span>
          <span className="text-[22px] font-black tracking-[-1.2px] text-white">
            sakti<span className="text-[#f5c85d]">.</span>
          </span>
        </Link>

        <nav className="grid flex-1 content-start gap-[5px]">
          {DESKTOP_LINKS.map((item) => {
            const isActive = activePage === item.id;
            const Icon = item.Icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-[11px] rounded-xl px-[13px] text-[14px] font-extrabold transition ${
                  isActive
                    ? 'bg-[rgba(46,164,79,0.28)] text-white shadow-[inset_0_0_0_1px_rgba(126,232,154,0.35)]'
                    : 'text-[#c2d7c6] hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <Icon
                  className={`h-[17px] w-[17px] flex-none ${isActive ? 'text-[#7ee89a]' : ''}`}
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
                {item.id === 'transaksi' && pendingTxQueueCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#f5c85d] px-2 py-[2px] text-[11px] font-black text-brand-deep tabular-nums">
                    {pendingTxQueueCount}
                  </span>
                )}
                {item.id === 'kasbon' && unpaidPayablesCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#f5c85d] px-2 py-[2px] text-[11px] font-black text-brand-deep tabular-nums">
                    {unpaidPayablesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-[14px] grid gap-[10px] border-t border-[rgba(220,239,222,0.14)] pt-[14px]">
          <button
            type="button"
            onClick={toggleOffline}
            title="Ubah status koneksi perangkat"
            className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12px] font-extrabold transition ${
              isOffline
                ? 'border-[rgba(245,200,93,0.48)] bg-[rgba(245,185,66,0.18)] text-[#fff3c4] hover:bg-[rgba(245,185,66,0.26)]'
                : 'border-[rgba(220,239,222,0.2)] text-[#e8f1e9] hover:border-[rgba(220,239,222,0.36)]'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {isSyncing ? (
                <ButtonSpinner className="h-3.5 w-3.5 text-[#7ee89a]" />
              ) : (
                <span
                  className={`h-[9px] w-[9px] flex-none rounded-full ${
                    isOffline
                      ? 'bg-gold shadow-[0_0_0_3px_rgba(245,185,66,0.26)]'
                      : 'bg-[#4ade80] shadow-[0_0_0_3px_rgba(74,222,128,0.22)]'
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>
                {isOffline
                  ? `Offline: ${pendingQueueCount} Antrean`
                  : isSyncing
                    ? 'Menyinkronkan...'
                    : needsConfirmationCount > 0
                      ? `Online: ${needsConfirmationCount} Perlu Konfirmasi`
                      : pendingQueueCount > 0
                        ? `Online: ${pendingQueueCount} Antrean`
                        : 'Online: Tersinkron'}
              </span>
            </span>
          </button>

          <Link
            href="/app/pengaturan"
            className="flex items-center gap-[10px] rounded-xl px-[10px] py-2 transition hover:opacity-90"
          >
            {isHydrated ? (
              <>
                <span className="grid h-[34px] w-[34px] flex-none place-items-center rounded-[10px] bg-brand text-[13px] font-black text-white">
                  {getInitials(profile.fullName)}
                </span>
                <div className="min-w-0">
                  <b className="block truncate text-[13px] leading-[1.2] text-white">{profile.fullName}</b>
                  <small className="block truncate text-[11px] text-[#b4c9b8]">
                    {shortVillage}, {shortRegency}
                  </small>
                </div>
              </>
            ) : (
              <>
                <Skeleton className="h-[34px] w-[34px] flex-none rounded-[10px] bg-white/15" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-24 rounded bg-white/20" />
                  <Skeleton className="h-2.5 w-32 rounded bg-white/10" />
                </div>
              </>
            )}
          </Link>

          <button
            type="button"
            disabled={loggingOut}
            aria-busy={loggingOut}
            onClick={() => setLogoutConfirmOpen(true)}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[rgba(254,202,202,0.25)] bg-[rgba(220,38,38,0.16)] px-3 text-[13px] font-extrabold text-[#fecaca] transition hover:border-[rgba(254,202,202,0.5)] hover:bg-[rgba(220,38,38,0.28)] hover:text-white disabled:opacity-70"
          >
            {loggingOut ? (
              <ButtonSpinner />
            ) : (
              <LogOut className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            )}
            <span>{loggingOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="print-reset-main flex min-w-0 flex-1 flex-col pb-[84px] lg:ml-[260px] lg:pb-0">
        {/* Mobile Top Bar (< 1024px) */}
        <header className="print-hide sticky top-0 z-[25] flex h-16 items-center justify-between gap-[10px] border-b border-[rgba(220,239,222,0.16)] bg-[rgba(23,61,37,0.96)] px-4 text-white backdrop-blur-[14px] lg:hidden">
          <Link href="/app" className="flex min-w-0 items-center gap-[10px]">
            <span className="brand-mark-3d grid h-[34px] w-[34px] flex-none place-items-center rounded-[11px] bg-brand p-0.5">
              <Image
                src="/images/icon.webp"
                alt=""
                width={34}
                height={34}
                className="block h-full w-full rounded-[9px] object-contain"
              />
            </span>
            <span className="min-w-0">
              {isHydrated ? (
                <>
                  <b className="block truncate text-[14px] leading-[1.15] font-black text-white">
                    {profile.activeLandName}
                  </b>
                  <small className="block truncate text-[11px] font-bold text-[#b9cdbd]">
                    {profile.fullName}, {shortRegency}
                  </small>
                </>
              ) : (
                <span className="block space-y-1">
                  <Skeleton className="h-3.5 w-24 rounded bg-white/20" />
                  <Skeleton className="h-2.5 w-28 rounded bg-white/10" />
                </span>
              )}
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleOffline}
              className={`inline-flex min-h-11 items-center gap-[6px] rounded-full border px-[11px] text-[11px] font-extrabold ${
                isOffline
                  ? 'border-[rgba(245,200,93,0.55)] bg-[rgba(245,185,66,0.22)] text-[#fff3c4]'
                  : 'border-[rgba(220,239,222,0.24)] text-[#e8f1e9]'
              }`}
            >
              {isSyncing ? (
                <ButtonSpinner className="h-3 w-3 text-[#4ade80]" />
              ) : (
                <span
                  className={`h-2 w-2 rounded-full ${isOffline ? 'bg-gold' : 'bg-[#4ade80]'}`}
                  aria-hidden="true"
                />
              )}
              <span>
                {isOffline
                  ? `Offline (${pendingQueueCount})`
                  : isSyncing
                    ? 'Sinkron...'
                    : 'Online'}
              </span>
            </button>
            <Link
              href="/app/pengaturan"
              aria-label="Pengaturan & Profil"
              className="grid h-11 w-11 place-items-center rounded-[11px] text-white"
            >
              <User className="h-[17px] w-[17px]" strokeWidth={2.25} aria-hidden="true" />
            </Link>
            <button
              type="button"
              aria-label="Keluar Akun"
              title="Keluar"
              onClick={() => setLogoutConfirmOpen(true)}
              className="grid h-11 w-11 place-items-center rounded-[11px] border border-[rgba(254,202,202,0.25)] bg-[rgba(220,38,38,0.18)] text-[#fecaca] hover:bg-[rgba(220,38,38,0.32)] hover:text-white"
            >
              <LogOut className="h-[17px] w-[17px]" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Global Offline Banner */}
        {isOffline && (
          <div
            role="status"
            className="print-hide flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-gold-border bg-[#fff4d6] px-4 py-[10px] text-[13px] font-extrabold text-[#7c5209] lg:px-6"
          >
            <span className="inline-flex items-center gap-2">
              <Wifi className="h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
              {pendingQueueCount > 0
                ? `Mode Offline Aktif: Catatan manual tetap tersimpan di perangkat (${pendingQueueCount} item menunggu sinkronisasi).`
                : 'Mode Offline Aktif: Catatan manual tetap tersimpan di perangkat (belum ada antrean sinkronisasi).'}
            </span>
          </div>
        )}

        <main className="mx-auto w-[min(1040px,100%)] px-4 pt-5 pb-9 lg:px-7 lg:pt-7 lg:pb-12">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (< 1024px) */}
      <nav
        className="print-hide fixed inset-x-0 bottom-0 z-30 grid h-[70px] grid-cols-[1fr_1fr_68px_1fr_1fr] items-center border-t-2 border-line bg-white px-2 pb-[6px] shadow-[0_-8px_24px_rgba(20,37,26,0.06)] lg:hidden"
        aria-label="Navigasi bawah"
      >
        <Link
          href="/app"
          aria-current={activePage === 'beranda' ? 'page' : undefined}
          className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] text-[11px] font-extrabold ${
            activePage === 'beranda' ? 'text-brand-dark' : 'text-muted'
          }`}
        >
          <Home
            className={`h-[19px] w-[19px] ${activePage === 'beranda' ? 'text-brand' : ''}`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span>Beranda</span>
        </Link>

        <Link
          href="/app/transaksi"
          aria-current={activePage === 'transaksi' ? 'page' : undefined}
          className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] text-[11px] font-extrabold ${
            activePage === 'transaksi' ? 'text-brand-dark' : 'text-muted'
          }`}
        >
          <BookOpen
            className={`h-[19px] w-[19px] ${activePage === 'transaksi' ? 'text-brand' : ''}`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span>Buku Tani</span>
        </Link>

        <div className="relative grid place-items-center">
          <button
            type="button"
            onClick={() => setQuickSheetOpen(true)}
            aria-label="Catat transaksi cepat"
            className="bnav-fab-3d relative -top-4 grid h-[58px] w-[58px] place-items-center rounded-[18px] border-[3px] border-white bg-[#f5c85d] text-brand-deep transition-transform"
          >
            <Plus className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
          </button>
        </div>

        <Link
          href="/app/pasar-cuaca"
          aria-current={
            activePage === 'pasar-cuaca' || activePage === 'lahan' || activePage === 'kasbon'
              ? 'page'
              : undefined
          }
          className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] text-[10.5px] font-extrabold whitespace-nowrap ${
            activePage === 'pasar-cuaca' || activePage === 'lahan' || activePage === 'kasbon'
              ? 'text-brand-dark'
              : 'text-muted'
          }`}
        >
          <CloudSun
            className={`h-[19px] w-[19px] ${
              activePage === 'pasar-cuaca' || activePage === 'lahan' || activePage === 'kasbon'
                ? 'text-brand'
                : ''
            }`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span>Lahan &amp; Pasar</span>
        </Link>

        <Link
          href="/app/laporan"
          aria-current={activePage === 'laporan' ? 'page' : undefined}
          className={`flex min-h-[52px] flex-col items-center justify-center gap-[3px] text-[11px] font-extrabold ${
            activePage === 'laporan' ? 'text-brand-dark' : 'text-muted'
          }`}
        >
          <FileText
            className={`h-[19px] w-[19px] ${activePage === 'laporan' ? 'text-brand' : ''}`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          <span>Laporan Usaha</span>
        </Link>
      </nav>

      {/* Quick Record Bottom Sheet / Modal */}
      {quickSheetOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-[rgba(15,36,22,0.52)] p-4 backdrop-blur-[4px] lg:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickSheetTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickSheetOpen(false);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-3xl border-2 border-line bg-white p-[22px] pb-6 shadow-[0_24px_60px_rgba(10,30,15,0.26)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="quickSheetTitle" className="m-0 text-[18px] font-black text-ink">
                Pilih Cara Mencatat
              </h2>
              <button
                type="button"
                onClick={() => setQuickSheetOpen(false)}
                aria-label="Tutup"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink hover:border-brand"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="grid gap-[10px]">
              <Link
                href="/app/catat?mode=manual"
                onClick={() => setQuickSheetOpen(false)}
                className="grid grid-cols-[48px_1fr_auto] items-center gap-[14px] rounded-2xl border-2 border-line bg-[#fbfdfb] p-[14px] transition hover:translate-x-0.5 hover:border-brand hover:bg-brand-pale"
              >
                <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-brand-pale text-brand-dark">
                  <SquarePen className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div>
                  <b className="block text-[15px] font-black text-ink">Catat Manual</b>
                  <small className="mt-0.5 block text-[12px] font-bold text-muted">
                    Isi nominal &amp; kategori secara langsung (bisa offline)
                  </small>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" strokeWidth={2.25} aria-hidden="true" />
              </Link>

              <Link
                href="/app/catat?mode=foto"
                onClick={() => setQuickSheetOpen(false)}
                className="grid grid-cols-[48px_1fr_auto] items-center gap-[14px] rounded-2xl border-2 border-line bg-[#fbfdfb] p-[14px] transition hover:translate-x-0.5 hover:border-brand hover:bg-brand-pale"
              >
                <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-gold-soft text-gold-ink">
                  <Camera className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div>
                  <b className="block text-[15px] font-black text-ink">Foto Nota AI</b>
                  <small className="mt-0.5 block text-[12px] font-bold text-muted">
                    Potret struk pupuk atau panen, AI isi otomatis
                  </small>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" strokeWidth={2.25} aria-hidden="true" />
              </Link>

              <Link
                href="/app/catat?mode=suara"
                onClick={() => setQuickSheetOpen(false)}
                className="grid grid-cols-[48px_1fr_auto] items-center gap-[14px] rounded-2xl border-2 border-line bg-[#fbfdfb] p-[14px] transition hover:translate-x-0.5 hover:border-brand hover:bg-brand-pale"
              >
                <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-info-soft text-info">
                  <Mic className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                </span>
                <div>
                  <b className="block text-[15px] font-black text-ink">Ceritakan Lewat Suara</b>
                  <small className="mt-0.5 block text-[12px] font-bold text-muted">
                    Ucapkan transaksi seperti biasa hingga 45 detik
                  </small>
                </div>
                <ChevronRight className="h-4 w-4 text-muted" strokeWidth={2.25} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logoutConfirmTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogoutConfirmOpen(false);
          }}
        >
          <div className="sheet-animate w-[min(460px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="logoutConfirmTitle" className="m-0 text-[18px] font-black text-ink">
                Keluar dari Akun?
              </h2>
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                aria-label="Tutup konfirmasi keluar"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-[18px] text-[13.5px] leading-[1.6] font-bold text-muted">
              Anda akan keluar dari akun Sakti di perangkat ini. Cache data lokal pengguna akan dibersihkan;
              data usaha di server tetap aman.
            </p>

            <div className="flex gap-[10px]">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="btn-tactile btn-tactile-danger flex-1"
              >
                <LogOut className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Toast */}
      {toastMessage && (
        <div
          role={isToastError ? 'alert' : 'status'}
          aria-live={isToastError ? 'assertive' : 'polite'}
          className={`print-hide fixed inset-x-4 bottom-[86px] z-[80] flex items-start gap-[10px] rounded-[14px] border px-4 py-[14px] text-[13px] leading-[1.45] font-bold text-white lg:inset-x-auto lg:right-[22px] lg:bottom-[22px] lg:max-w-[380px] ${
            isToastError
              ? 'border-[rgba(254,202,202,0.45)] bg-[#8f1d1d] shadow-[0_14px_32px_rgba(60,10,10,0.3)]'
              : 'border-[rgba(126,232,154,0.35)] bg-brand-nav shadow-[0_14px_32px_rgba(10,30,15,0.26)]'
          }`}
        >
          {isToastError ? (
            <CircleAlert className="mt-0.5 h-4 w-4 flex-none text-[#fecaca]" strokeWidth={2.25} aria-hidden="true" />
          ) : (
            <CircleCheck className="mt-0.5 h-4 w-4 flex-none text-[#7ee89a]" strokeWidth={2.25} aria-hidden="true" />
          )}
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
