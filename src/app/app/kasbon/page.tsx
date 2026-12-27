'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  Check,
  Clock,
  Droplets,
  HandCoins,
  Plus,
  SprayCan,
  Tractor,
  Trash2,
  TriangleAlert,
  Vault,
  X,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge } from '@/components/app/AppIcons';
import { EmptyState } from '@/components/shared/EmptyState';
import { DateInputDmy } from '@/components/shared/DateInputDmy';
import { Skeleton } from '@/components/shared/Skeleton';
import { formatDateDmy, formatIdr } from '@/lib/calculations';
import type { DebtItem } from '@/lib/demo-data';

type TabKey = 'utang' | 'piutang' | 'aset';

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

function debtKindLabel(debt: DebtItem): string {
  const kind = debt.kind ?? (debt.type === 'payable' ? 'credit_purchase' : 'credit_sale');
  if (kind === 'cash_loan') return 'Pinjaman Tunai';
  if (kind === 'credit_sale') return 'Penjualan Tempo';
  return 'Beli Tempo';
}

const ASSET_CATEGORY_LABELS: Record<string, string> = {
  equipment: 'Peralatan Tani',
  land: 'Lahan Produktif',
  livestock: 'Ternak Pendukung',
  initial_capital: 'Modal Awal Tunai',
  other: 'Aset Lainnya',
};

export default function KasbonPage() {
  const { isHydrated, debts, assets, payDebt, deleteDebt, addAsset, showToast } = useSaktiApp();
  const [activeTab, setActiveTab] = useState<TabKey>('utang');

  // Pay modal state
  const [payTarget, setPayTarget] = useState<DebtItem | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState('2026-12-14');
  const [payError, setPayError] = useState<string | null>(null);

  // Add Asset modal state
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState('equipment');
  const [assetYear, setAssetYear] = useState('2026');
  const [assetValue, setAssetValue] = useState('2500000');

  // Delete Debt modal state
  const [deleteTarget, setDeleteTarget] = useState<DebtItem | null>(null);
  const [revertPayments, setRevertPayments] = useState(true);

  useEffect(() => {
    const anyOpen = Boolean(payTarget) || assetModalOpen || Boolean(deleteTarget);
    if (!anyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPayTarget(null);
        setAssetModalOpen(false);
        setDeleteTarget(null);
        setPayError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [payTarget, assetModalOpen, deleteTarget]);

  const payables = debts.filter((d) => d.type === 'payable');
  const receivables = debts.filter((d) => d.type === 'receivable');
  const totalPayableRemaining = payables.reduce((sum, d) => sum + Math.max(0, d.totalAmountIdr - d.paidAmountIdr), 0);
  const totalReceivableRemaining = receivables.reduce(
    (sum, d) => sum + Math.max(0, d.totalAmountIdr - d.paidAmountIdr),
    0
  );
  const totalAssets = assets.reduce((sum, a) => sum + a.valueIdr, 0);

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat Kasbon dan Aset">
        <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-8 w-52" />
            <Skeleton className="h-4 w-72" />
          </div>
          <div className="flex gap-[10px]">
            <Skeleton className="h-11 w-32 rounded-[14px]" />
            <Skeleton className="h-11 w-40 rounded-[14px]" />
          </div>
        </div>
        <div className="mb-5 grid grid-cols-3 gap-[14px] max-[860px]:grid-cols-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
              <Skeleton className="mb-2 h-3.5 w-32" />
              <Skeleton className="h-7 w-36" />
            </div>
          ))}
        </div>
        <Skeleton className="mb-5 h-12 w-80 max-w-full rounded-[15px]" />
        <div className="grid gap-[14px]">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
              <div className="mb-4 flex justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-3.5 w-60" />
                </div>
                <Skeleton className="h-8 w-24 rounded-full" />
              </div>
              <Skeleton className="mb-3 h-7 w-40" />
              <Skeleton className="mb-4 h-2.5 w-full rounded-full" />
              <div className="flex justify-between">
                <Skeleton className="h-6 w-32 rounded-full" />
                <Skeleton className="h-10 w-36 rounded-[12px]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const openPayModal = (debt: DebtItem) => {
    const remaining = Math.max(0, debt.totalAmountIdr - debt.paidAmountIdr);
    setPayTarget(debt);
    setPayAmount(String(remaining));
    setPayError(null);
  };

  const handleConfirmPay = () => {
    if (!payTarget) return;
    const remaining = Math.max(0, payTarget.totalAmountIdr - payTarget.paidAmountIdr);
    const val = Number(payAmount) || 0;
    if (val <= 0) {
      setPayError('Nominal cicilan harus lebih besar dari Rp 0.');
      return;
    }
    if (val > remaining) {
      setPayError(`Nominal cicilan tidak boleh melebihi sisa tagihan (${formatIdr(remaining)}).`);
      return;
    }
    payDebt(payTarget.id, val, '14 Des 2026');
    setPayTarget(null);
    setPayError(null);
    showToast(`Pembayaran ${formatIdr(val)} untuk ${payTarget.counterparty} tercatat di Buku Tani & saldo diperbarui.`);
  };

  const handleSaveAsset = () => {
    const name = assetName.trim() || 'Aset Usaha Baru';
    const val = Number(assetValue) || 0;
    if (val <= 0) {
      showToast('Nilai aset harus lebih besar dari Rp 0.', 'error');
      return;
    }
    addAsset({
      name,
      categoryLabel: ASSET_CATEGORY_LABELS[assetCategory] ?? 'Peralatan Tani',
      yearLabel: `${ASSET_CATEGORY_LABELS[assetCategory] ?? 'Peralatan Tani'} (Tahun perolehan ${assetYear || '2026'})`,
      valueIdr: val,
      iconKey: assetCategory === 'initial_capital' ? 'vault' : 'tractor',
      tone: assetCategory === 'initial_capital' ? 'gold' : 'green',
    });
    setAssetName('');
    setAssetModalOpen(false);
    setActiveTab('aset');
    showToast(`Aset "${name}" (${formatIdr(val)}) ditambahkan ke daftar aset usaha.`);
  };

  const handleConfirmDeleteDebt = () => {
    if (!deleteTarget) return;
    const name = deleteTarget.counterparty;
    deleteDebt(deleteTarget.id);
    setDeleteTarget(null);
    showToast(
      revertPayments
        ? `Kasbon "${name}" dihapus beserta pembatalan riwayat cicilan terkait.`
        : `Kasbon "${name}" dihapus (riwayat cicilan lama di Buku Tani tetap dipertahankan).`
    );
  };

  const renderDebtCard = (debt: DebtItem) => {
    const remaining = Math.max(0, debt.totalAmountIdr - debt.paidAmountIdr);
    const pct = debt.totalAmountIdr > 0 ? Math.min(100, Math.round((debt.paidAmountIdr / debt.totalAmountIdr) * 100)) : 0;
    const cardTone =
      debt.urgency === 'urgent'
        ? 'border-gold-border bg-gradient-to-b from-[#fffdf4] via-white to-white'
        : debt.urgency === 'overdue'
          ? 'border-danger-border bg-gradient-to-b from-[#fff8f8] via-white to-white'
          : 'border-line bg-white';

    return (
      <article key={debt.id} className={`rounded-[20px] border-2 px-[22px] py-5 ${cardTone}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="mb-[3px] text-[17px] font-black text-ink">{debt.counterparty}</h2>
            <p className="m-0 text-[13px] font-bold text-muted">{formatDateDmy(debt.description)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-line bg-canvas px-[10px] py-1 text-[11px] font-extrabold text-muted">
              {debtKindLabel(debt)}
            </span>
            <span
              className={`inline-flex items-center gap-[5px] rounded-full px-[10px] py-1 text-[11px] font-extrabold ${
                debt.dueBadgeTone === 'gold'
                  ? 'border border-[#f0d48a] bg-gold-soft text-gold-ink'
                  : debt.dueBadgeTone === 'red'
                    ? 'border border-danger-border bg-danger-soft text-danger'
                    : 'bg-brand-pale text-brand-dark'
              }`}
            >
              {debt.dueBadgeTone === 'gold' && <Clock className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />}
              {debt.dueBadgeTone === 'red' && (
                <TriangleAlert className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
              )}
              {remaining === 0 ? 'Lunas' : debt.dueBadgeText}
            </span>
            <button
              type="button"
              onClick={() => {
                setDeleteTarget(debt);
                setRevertPayments(true);
              }}
              aria-label={`Hapus kasbon ${debt.counterparty}`}
              className="grid h-10 w-10 place-items-center rounded-[10px] border-[1.5px] border-line bg-white text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-[14px] mb-[10px] flex flex-wrap items-baseline justify-between gap-[10px]">
          <span className="text-[22px] font-black text-ink tabular-nums">
            {debt.type === 'payable' ? 'Sisa' : 'Belum Dibayar'} {formatIdr(remaining)}
          </span>
          <span className="text-[12px] font-bold text-muted tabular-nums">
            {debt.type === 'payable' ? 'Terbayar' : 'Sudah diterima'} {formatIdr(debt.paidAmountIdr)} dari{' '}
            {formatIdr(debt.totalAmountIdr)}
          </span>
        </div>

        <div className="mb-[14px] h-[9px] overflow-hidden rounded-full bg-[#e8efe7]">
          <div className="h-full rounded-full bg-brand transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-[10px]">
          <MethodBadge label={formatDateDmy(debt.footnote)} tone="neutral" />
          <button
            type="button"
            disabled={remaining === 0}
            onClick={() => openPayModal(debt)}
            className={`btn-tactile btn-tactile-sm ${
              debt.type === 'receivable'
                ? 'btn-tactile-primary'
                : debt.urgency === 'urgent'
                  ? 'btn-tactile-gold'
                  : 'btn-tactile-outline'
            }`}
          >
            {debt.type === 'receivable' ? (
              <>
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Catat Terima Pelunasan
              </>
            ) : (
              <>
                <Banknote className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Catat Bayar / Cicil
              </>
            )}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Kewajiban &amp;
            Modal Usaha
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Kasbon &amp; Aset Usaha
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            Catat utang pupuk, piutang panen, dan aset alat tani agar arus kas serta beban kasbon selalu terpantau.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <button
            type="button"
            onClick={() => setAssetModalOpen(true)}
            className="btn-tactile btn-tactile-outline btn-tactile-sm"
          >
            <Tractor className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Tambah Aset
          </button>
          <Link href="/app/catat?mode=kasbon" className="btn-tactile btn-tactile-primary btn-tactile-sm">
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Catat Kasbon Baru
          </Link>
        </div>
      </div>

      {/* Summary 3 Cards */}
      <section
        className="mb-5 grid grid-cols-3 gap-[14px] max-[860px]:grid-cols-1"
        aria-label="Ringkasan kasbon dan aset"
      >
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <small className="block text-[12px] font-extrabold text-muted">Total Sisa Utang Saya</small>
          <b className="mt-1 block text-[21px] font-black tracking-[-0.5px] text-ink tabular-nums">
            {formatIdr(totalPayableRemaining)}
          </b>
        </div>
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <small className="block text-[12px] font-extrabold text-muted">Total Piutang Pembeli</small>
          <b className="mt-1 block text-[21px] font-black tracking-[-0.5px] text-ink tabular-nums">
            {formatIdr(totalReceivableRemaining)}
          </b>
        </div>
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <small className="block text-[12px] font-extrabold text-muted">Total Aset Produktif</small>
          <b className="mt-1 block text-[21px] font-black tracking-[-0.5px] text-ink tabular-nums">
            {formatIdr(totalAssets)}
          </b>
        </div>
      </section>

      {/* Tabs */}
      <div
        className="mb-5 inline-flex max-w-full gap-[6px] overflow-x-auto rounded-[15px] bg-[#e9efe8] p-[5px]"
        role="tablist"
      >
        {[
          { id: 'utang' as const, label: `Utang Saya (${payables.length})`, Icon: ArrowUpRight },
          { id: 'piutang' as const, label: `Piutang Pembeli (${receivables.length})`, Icon: HandCoins },
          { id: 'aset' as const, label: `Aset Usaha (${assets.length})`, Icon: Tractor },
        ].map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(id)}
              className={`inline-flex min-h-11 items-center gap-[7px] rounded-[11px] px-4 text-[13px] font-extrabold whitespace-nowrap transition ${
                isActive
                  ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.08)]'
                  : 'bg-transparent text-muted hover:text-ink'
              }`}
            >
              <Icon
                className={`h-4 w-4 ${isActive ? 'text-brand' : ''}`}
                strokeWidth={2.25}
                aria-hidden="true"
              />
              {label}
            </button>
          );
        })}
      </div>

      {/* Panel Utang */}
      {activeTab === 'utang' && (
        <section className="grid gap-[14px]">
          {payables.length > 0 ? (
            payables.map(renderDebtCard)
          ) : (
            <EmptyState
              icon={<HandCoins className="h-6 w-6" strokeWidth={2.25} />}
              title="Belum ada catatan utang"
              description="Jika ada pembelian pupuk, benih, atau pakan secara tempo, catat agar jatuh temponya terpantau."
            />
          )}
        </section>
      )}

      {/* Panel Piutang */}
      {activeTab === 'piutang' && (
        <section className="grid gap-[14px]">
          {receivables.length > 0 ? (
            receivables.map(renderDebtCard)
          ) : (
            <EmptyState
              icon={<Banknote className="h-6 w-6" strokeWidth={2.25} />}
              title="Belum ada piutang pembeli"
              description="Tagihan hasil panen yang dibayar tempo oleh tengkulak atau pembeli akan muncul di sini."
            />
          )}
        </section>
      )}

      {/* Panel Aset */}
      {activeTab === 'aset' && (
        <section>
          {assets.length > 0 ? (
          <div className="grid grid-cols-3 gap-[14px] max-[860px]:grid-cols-1">
            {assets.map((asset) => (
              <article
                key={asset.id}
                className="flex flex-col gap-[10px] rounded-[18px] border-2 border-line bg-white p-[18px]"
              >
                <span
                  className={`grid h-11 w-11 place-items-center rounded-[13px] ${
                    asset.tone === 'gold'
                      ? 'bg-gold-soft text-gold-ink'
                      : 'bg-brand-pale text-brand-dark'
                  }`}
                >
                  {asset.iconKey === 'water' && (
                    <Droplets className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  {asset.iconKey === 'spray' && (
                    <SprayCan className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  {asset.iconKey === 'vault' && (
                    <Vault className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  {asset.iconKey === 'tractor' && (
                    <Tractor className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                </span>
                <h2 className="m-0 text-[15px] font-black text-ink">{asset.name}</h2>
                <small className="text-[12px] font-bold text-muted">{asset.yearLabel}</small>
                <b className="mt-auto text-[18px] font-black text-brand-dark tabular-nums">
                  {formatIdr(asset.valueIdr)}
                </b>
              </article>
            ))}
          </div>
          ) : (
            <EmptyState
              icon={<Tractor className="h-6 w-6" strokeWidth={2.25} />}
              title="Belum ada aset usaha tercatat"
              description="Tambahkan nilai traktor, pompa air, lahan, atau ternak agar posisi aset di laporan keuangan usaha tercatat utuh."
            />
          )}
        </section>
      )}

      {/* Modal 1: Bayar / Cicil Kasbon */}
      {payTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPayTarget(null);
              setPayError(null);
            }
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="payTitle" className="m-0 text-[18px] font-black text-ink">
                {payTarget.type === 'payable'
                  ? payTarget.kind === 'cash_loan'
                    ? 'Bayar Pokok Pinjaman'
                    : 'Bayar Pokok Kasbon'
                  : 'Terima Pelunasan Piutang'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPayTarget(null);
                  setPayError(null);
                }}
                aria-label="Tutup modal pembayaran"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-[8px] text-[13px] font-bold text-muted">
              {payTarget.counterparty}: Sisa tagihan{' '}
              <b className="tabular-nums">
                {formatIdr(Math.max(0, payTarget.totalAmountIdr - payTarget.paidAmountIdr))}
              </b>
              .
            </p>
            <p className="mb-[14px] rounded-[11px] border-[1.5px] border-line bg-[#fbfdfb] px-3 py-[10px] text-[12.5px] font-bold text-muted">
              {payTarget.type === 'payable'
                ? payTarget.kind === 'cash_loan'
                  ? 'Pembayaran pokok mengurangi kas sebagai pelunasan pembiayaan, bukan biaya usaha.'
                  : 'Pembayaran pokok mengurangi kas. Biaya usaha sudah dicatat saat beli tempo.'
                : 'Pelunasan menambah kas. Pendapatan sudah dicatat saat penjualan tempo, jadi tidak menambah laba lagi.'}
            </p>

            <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="payAmount" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  {payTarget.type === 'receivable' ? 'Nominal Diterima (Rp)' : 'Nominal Bayar Pokok (Rp)'}
                </label>
                <input
                  id="payAmount"
                  type="number"
                  min="1"
                  step="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="payDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Bayar
                </label>
                <DateInputDmy
                  id="payDate"
                  value={payDate}
                  onChange={setPayDate}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {payError && (
              <div
                role="alert"
                className="mt-[10px] rounded-[11px] border-[1.5px] border-danger-border bg-danger-soft px-3 py-[10px] text-[12.5px] font-extrabold text-danger"
              >
                {payError}
              </div>
            )}

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => {
                  setPayTarget(null);
                  setPayError(null);
                }}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button type="button" onClick={handleConfirmPay} className="btn-tactile btn-tactile-primary flex-1">
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Simpan &amp; Catat di Buku Tani
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Tambah Aset Usaha */}
      {assetModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="assetModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAssetModalOpen(false);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="assetModalTitle" className="m-0 text-[18px] font-black text-ink">
                Tambah Aset Usaha
              </h2>
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                aria-label="Tutup modal aset"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="assetName" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Nama Aset / Peralatan
              </label>
              <input
                id="assetName"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="Contoh: Cultivator / Traktor Mini"
                className={INPUT_CLASS}
              />
            </div>

            <div className="mb-[14px] grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="assetCategory" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Kategori Aset
                </label>
                <select
                  id="assetCategory"
                  value={assetCategory}
                  onChange={(e) => setAssetCategory(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="equipment">Peralatan Tani</option>
                  <option value="land">Lahan Produktif</option>
                  <option value="livestock">Ternak Pendukung</option>
                  <option value="initial_capital">Modal Awal Tunai</option>
                  <option value="other">Aset Lainnya</option>
                </select>
              </div>
              <div>
                <label htmlFor="assetYear" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tahun Perolehan
                </label>
                <input
                  id="assetYear"
                  type="number"
                  min="1990"
                  max="2030"
                  value={assetYear}
                  onChange={(e) => setAssetYear(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="assetValue" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Perkiraan Nilai Aset (Rp)
              </label>
              <input
                id="assetValue"
                type="number"
                min="1"
                step="1"
                value={assetValue}
                onChange={(e) => setAssetValue(e.target.value)}
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => setAssetModalOpen(false)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button type="button" onClick={handleSaveAsset} className="btn-tactile btn-tactile-primary flex-1">
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Simpan Aset Usaha
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Konfirmasi Hapus Kasbon */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delDebtTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="delDebtTitle" className="m-0 text-[18px] font-black text-ink">
                Hapus Catatan Kasbon?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup modal hapus"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-[14px] text-[13.5px] font-bold text-muted">
              Anda akan menghapus catatan kasbon &ldquo;{deleteTarget.counterparty}&rdquo;. Tentukan apakah
              cicilan yang sudah masuk arus kas juga ikut dibatalkan.
            </p>

            <label className="flex items-start gap-[10px] rounded-[13px] border-[1.5px] border-gold-border bg-gold-soft px-[14px] py-3 text-[13px] font-bold text-[#5e4b1f]">
              <input
                type="checkbox"
                checked={revertPayments}
                onChange={(e) => setRevertPayments(e.target.checked)}
                className="mt-[3px] h-4 w-4 accent-brand"
              />
              <span>Ikut batalkan riwayat cicilan terkait di Buku Tani agar saldo kas tidak selisih.</span>
            </label>

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteDebt}
                className="btn-tactile btn-tactile-danger flex-1"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Ya, Hapus Kasbon
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
