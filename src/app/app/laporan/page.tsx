'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Landmark,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { FarmReportDocument, type FarmReportPdfPayload } from '@/components/pdf/FarmReportDocument';
import { EmptyState } from '@/components/shared/EmptyState';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import {
  evaluateFarmHealth,
  getCashFlowDirection,
  isProfitLossTransaction,
  type HealthTone,
} from '@/lib/accounting/engine';
import { formatDateDmy, formatIdr, parseDmyToIso } from '@/lib/calculations';
import '@/styles/formal-print.css';

type PeriodKey = '3m' | 'current' | 'all';

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatYmLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES_ID[idx] ?? m} ${y}`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toneBadgeClass(tone: HealthTone): string {
  if (tone === 'good') return 'bg-brand-pale text-brand-dark border-[#b7ddb9]';
  if (tone === 'warn') return 'bg-gold-soft text-gold-ink border-[#eed690]';
  if (tone === 'alert') return 'bg-[#fdecec] text-[#b42318] border-[#f4bcbc]';
  return 'bg-[#f4f6f4] text-muted border-line';
}

export default function LaporanUsahaPage() {
  const { isHydrated, isOffline, profile, transactions, lands, cycles, debts, assets, showToast } =
    useSaktiApp();

  const [periodKey, setPeriodKey] = useState<PeriodKey>('3m');
  const [ownerNotes, setOwnerNotes] = useState('');
  const [exporting, setExporting] = useState(false);

  const periodLabel = useMemo(() => {
    const now = new Date();
    if (periodKey === 'current') {
      return `Bulan ${MONTH_NAMES_ID[now.getMonth()]} ${now.getFullYear()}`;
    }
    if (periodKey === 'all') {
      return 'Semua Catatan Tersimpan';
    }
    return '3 Bulan Terakhir';
  }, [periodKey]);

  const periodTransactions = useMemo(() => {
    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1)
      .toISOString()
      .slice(0, 10);

    return transactions
      .filter((tx) => {
        const d = tx.isoDate ?? parseDmyToIso(tx.dateLabel) ?? (/^\d{4}-\d{2}-\d{2}$/.test(tx.dateLabel) ? tx.dateLabel : '');
        if (!d) return periodKey === 'all';
        if (periodKey === 'current') return d.startsWith(currentYm);
        if (periodKey === '3m') return d >= threeMonthsAgo;
        return true;
      })
      .map((tx) => {
        const d =
          tx.isoDate ??
          parseDmyToIso(tx.dateLabel) ??
          (/^\d{4}-\d{2}-\d{2}$/.test(tx.dateLabel) ? tx.dateLabel : `${currentYm}-01`);
        return {
          type: tx.type,
          amountIdr: tx.amountIdr,
          transactionDate: d,
          categoryCode: tx.categoryCode,
          cashFlowEffect: tx.cashFlowEffect,
        };
      });
  }, [transactions, periodKey]);

  const activeDebtIdr = useMemo(
    () =>
      debts
        .filter((d) => d.type === 'payable' && d.totalAmountIdr > d.paidAmountIdr)
        .reduce((sum, d) => sum + (d.totalAmountIdr - d.paidAmountIdr), 0),
    [debts]
  );

  const overdueDebtCount = useMemo(
    () =>
      debts.filter(
        (d) => d.type === 'payable' && d.totalAmountIdr > d.paidAmountIdr && d.urgency === 'overdue'
      ).length,
    [debts]
  );

  const receivableIdr = useMemo(
    () =>
      debts
        .filter((d) => d.type === 'receivable' && d.totalAmountIdr > d.paidAmountIdr)
        .reduce((sum, d) => sum + (d.totalAmountIdr - d.paidAmountIdr), 0),
    [debts]
  );

  const totalAssetsIdr = useMemo(
    () => assets.reduce((sum, a) => sum + a.valueIdr, 0),
    [assets]
  );

  const allNetCashIdr = useMemo(
    () =>
      transactions.reduce((sum, tx) => {
        const direction = getCashFlowDirection(tx);
        if (direction === 'in') return sum + tx.amountIdr;
        if (direction === 'out') return sum - tx.amountIdr;
        return sum;
      }, 0),
    [transactions]
  );

  const activeCycleCount = cycles.filter((c) => c.status === 'active').length;
  const activeCycleCostIdr = cycles
    .filter((c) => c.status === 'active')
    .reduce((sum, c) => sum + c.totalCostIdr, 0);

  const health = useMemo(
    () =>
      evaluateFarmHealth({
        transactions: periodTransactions,
        activeDebtIdr,
        overdueDebtCount,
        receivableIdr,
        cashBalanceIdr: allNetCashIdr,
        activeCycleCostIdr,
        activeCycleCount,
        totalAssetsIdr,
      }),
    [
      periodTransactions,
      activeDebtIdr,
      overdueDebtCount,
      receivableIdr,
      allNetCashIdr,
      activeCycleCostIdr,
      activeCycleCount,
      totalAssetsIdr,
    ]
  );

  const monthlySeries = useMemo(() => {
    const map = new Map<
      string,
      { ym: string; incomeIdr: number; expenseIdr: number; cashInIdr: number; cashOutIdr: number }
    >();
    for (const tx of periodTransactions) {
      const ym = tx.transactionDate.slice(0, 7);
      const bucket = map.get(ym) ?? {
        ym,
        incomeIdr: 0,
        expenseIdr: 0,
        cashInIdr: 0,
        cashOutIdr: 0,
      };
      if (isProfitLossTransaction(tx)) {
        if (tx.type === 'income') bucket.incomeIdr += tx.amountIdr;
        else bucket.expenseIdr += tx.amountIdr;
      }
      const direction = getCashFlowDirection(tx);
      if (direction === 'in') bucket.cashInIdr += tx.amountIdr;
      if (direction === 'out') bucket.cashOutIdr += tx.amountIdr;
      map.set(ym, bucket);
    }
    return [...map.values()].sort((a, b) => a.ym.localeCompare(b.ym));
  }, [periodTransactions]);

  const maxChartVal = Math.max(
    1_000_000,
    ...monthlySeries.flatMap((m) => [m.cashInIdr, m.cashOutIdr])
  );

  const activeLands = lands.filter((l) => !l.archived);
  const totalHa = (activeLands.reduce((s, l) => s + l.areaSqm, 0) / 10000)
    .toFixed(2)
    .replace('.', ',');
  const landScopeLabel =
    activeLands.length > 0
      ? `${activeLands.length} Lahan (${totalHa} Ha), ${profile.commodity}`
      : `Belum ada lahan terdaftar (${profile.commodity})`;

  const locationLabel = `${profile.villageName}, ${profile.district}, ${profile.regency}, ${profile.province}`;
  const printedAtLabel = formatDateDmy(new Date().toISOString().slice(0, 10));

  const pdfPayload: FarmReportPdfPayload = useMemo(
    () => ({
      ownerName: profile.fullName,
      locationLabel,
      landScopeLabel,
      periodLabel,
      printedAtLabel,
      monthlyRows: monthlySeries.map((m) => ({
        month: formatYmLabel(m.ym),
        incomeIdr: m.incomeIdr,
        expenseIdr: m.expenseIdr,
        cashInIdr: m.cashInIdr,
        cashOutIdr: m.cashOutIdr,
      })),
      activeDebtIdr,
      overdueDebtCount,
      receivableIdr,
      cashBalanceIdr: allNetCashIdr,
      totalAssetsIdr,
      activeDaysCount: health.activeDaysCount,
      activeCycleCostIdr,
      activeCycleCount,
      cyclesCount: cycles.length,
      notes: ownerNotes.trim() || undefined,
    }),
    [
      profile.fullName,
      locationLabel,
      landScopeLabel,
      periodLabel,
      printedAtLabel,
      monthlySeries,
      activeDebtIdr,
      overdueDebtCount,
      receivableIdr,
      allNetCashIdr,
      totalAssetsIdr,
      health.activeDaysCount,
      activeCycleCostIdr,
      activeCycleCount,
      cycles.length,
      ownerNotes,
    ]
  );

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      if (isOffline) {
        const { pdf } = await import('@react-pdf/renderer');
        const blob = await pdf(<FarmReportDocument report={pdfPayload} health={health} />).toBlob();
        triggerBlobDownload(blob, 'Laporan-Usaha-UMKM-Sakti.pdf');
        showToast('PDF Laporan Usaha UMKM berhasil diunduh dari perangkat.');
        return;
      }

      const res = await fetch('/api/reports/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pdfPayload),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        showToast(errJson.error ?? 'Gagal menyusun PDF laporan usaha.', 'error');
        return;
      }

      const blob = await res.blob();
      triggerBlobDownload(blob, 'Laporan-Usaha-UMKM-Sakti.pdf');
      showToast('PDF Laporan Keuangan Usaha UMKM berhasil diunduh.');
    } catch {
      showToast('Gagal mengekspor PDF. Coba lagi.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (!isHydrated) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Skeleton className="mb-2 h-3 w-40" />
            <Skeleton className="h-8 w-80 max-w-full" />
            <Skeleton className="mt-2 h-4 w-72 max-w-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-48 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-3 rounded-[22px] border-2 border-line bg-white p-5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-[24px] border-2 border-line bg-white p-6">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header Toolbar */}
      <div className="print-hide mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Evaluasi Usaha Mandiri
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Laporan Usaha &amp; Kesehatan Keuangan
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            Ringkasan Laba Rugi, Arus Kas, Posisi Kasbon/Aset standar UMKM untuk keputusan usahamu sendiri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPdf}
            className="btn-tactile btn-tactile-primary btn-tactile-sm"
          >
            {exporting ? (
              <ButtonSpinner className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            )}
            {exporting ? 'Menyusun PDF...' : 'Unduh PDF'}
          </button>
        </div>
      </div>

      {/* Filter Periode */}
      <div className="print-hide mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-line bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12px] font-extrabold text-muted">Periode Evaluasi:</span>
          {(
            [
              { id: '3m', label: '3 Bulan Terakhir' },
              { id: 'current', label: 'Bulan Ini' },
              { id: 'all', label: 'Semua Catatan' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriodKey(item.id)}
              className={`rounded-xl px-3.5 py-1.5 text-[13px] font-extrabold transition ${
                periodKey === item.id
                  ? 'bg-brand text-white shadow-[0_2px_0_var(--color-brand-dark)]'
                  : 'border border-line bg-cream text-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <span className="text-[12px] font-bold text-muted">
          {periodTransactions.length} transaksi pada periode terpilih
        </span>
      </div>

      {/* Indikator Kesehatan Usaha */}
      <section className="print-hide mb-6" aria-label="Indikator Kesehatan Usaha">
        <div className="grid grid-cols-3 gap-4 max-[1279px]:grid-cols-1">
          {/* Card 1: Status Untung/Rugi */}
          <article className="flex flex-col justify-between rounded-[22px] border-2 border-line bg-white p-5">
            <div>
              <div className="mb-3 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.15px] whitespace-nowrap text-muted uppercase">
                  <TrendingUp className="h-3.5 w-3.5 flex-none text-brand-dark" strokeWidth={2.25} aria-hidden="true" />
                  Status Usaha
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-black whitespace-nowrap ${toneBadgeClass(
                    health.profitTone
                  )}`}
                >
                  {health.profitStatusLabel}
                </span>
              </div>
              {health.profitStatus === 'masa_tanam' && (
                <small className="block text-[11px] font-extrabold tracking-[0.4px] text-muted uppercase">
                  Modal Sementara
                </small>
              )}
              <b
                className={`block text-[26px] font-black tracking-[-0.6px] tabular-nums ${
                  health.profitStatus === 'masa_tanam'
                    ? 'text-gold-ink'
                    : health.netProfitIdr >= 0
                      ? 'text-brand-dark'
                      : 'text-[#b42318]'
                }`}
              >
                {health.profitStatus === 'masa_tanam'
                  ? formatIdr(health.temporaryCapitalIdr)
                  : health.netProfitIdr >= 0
                    ? `+${formatIdr(health.netProfitIdr)}`
                    : formatIdr(health.netProfitIdr)}
              </b>
              <p className="mt-2 mb-0 text-[13px] leading-[1.55] text-muted">
                {health.profitSummary}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[12px] font-bold text-muted tabular-nums">
              <span>Pendapatan: {formatIdr(health.totalIncomeIdr)}</span>
              <span>Biaya: {formatIdr(health.totalExpenseIdr)}</span>
            </div>
          </article>

          {/* Card 2: Rasio Biaya vs Pendapatan */}
          <article className="flex flex-col justify-between rounded-[22px] border-2 border-line bg-white p-5">
            <div>
              <div className="mb-3 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.15px] whitespace-nowrap text-muted uppercase">
                  <Sprout className="h-3.5 w-3.5 flex-none text-brand-dark" strokeWidth={2.25} aria-hidden="true" />
                  Rasio Biaya / Pendapatan
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-black whitespace-nowrap ${toneBadgeClass(
                    health.expenseRatioTone
                  )}`}
                >
                  {health.expenseRatioPct !== null ? `${health.expenseRatioPct}%` : 'Belum Ada'}
                </span>
              </div>
              <b className="block text-[26px] font-black tracking-[-0.6px] text-ink tabular-nums">
                {health.expenseRatioPct !== null ? `${health.expenseRatioPct}% Biaya` : 'Menunggu Panen'}
              </b>
              <p className="mt-2 mb-0 text-[13px] leading-[1.55] text-muted">
                {health.expenseRatioLabel}
              </p>
            </div>
            <div className="mt-4 border-t border-line pt-3 text-[12px] font-bold text-muted">
              Keaktifan catat: {health.activeDaysCount} hari berbeda
            </div>
          </article>

          {/* Card 3: Peringatan Beban Kasbon */}
          <article className="flex flex-col justify-between rounded-[22px] border-2 border-line bg-white p-5">
            <div>
              <div className="mb-3 flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.15px] whitespace-nowrap text-muted uppercase">
                  {health.debtBurdenTone === 'alert' ? (
                    <AlertTriangle className="h-3.5 w-3.5 flex-none text-[#b42318]" strokeWidth={2.25} aria-hidden="true" />
                  ) : (
                    <Landmark className="h-3.5 w-3.5 flex-none text-brand-dark" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  Beban Kasbon &amp; Utang
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-black whitespace-nowrap ${toneBadgeClass(
                    health.debtBurdenTone
                  )}`}
                >
                  {health.debtBurdenLabel}
                </span>
              </div>
              <b className="block text-[26px] font-black tracking-[-0.6px] text-ink tabular-nums">
                {formatIdr(health.activeDebtIdr)}
              </b>
              <p className="mt-2 mb-0 text-[13px] leading-[1.55] text-muted">
                {health.debtBurdenNote}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[12px] font-bold text-muted tabular-nums">
              <span>Piutang: {formatIdr(health.receivableIdr)}</span>
              <span>Aset: {formatIdr(health.totalAssetsIdr)}</span>
            </div>
          </article>
        </div>

        {/* Catatan Keputusan Usaha */}
        <div className="mt-4 rounded-[22px] border-2 border-line bg-brand-tint/45 p-5">
          <div className="mb-2 flex items-center gap-2 text-[13px] font-black text-brand-deep">
            <CheckCircle2 className="h-4 w-4 text-brand-dark" strokeWidth={2.25} aria-hidden="true" />
            Catatan Keputusan Usaha
          </div>
          <ul className="m-0 list-disc space-y-1.5 pl-5 text-[13px] font-bold text-ink">
            {health.actionTips.map((tip, idx) => (
              <li key={idx}>{tip}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Grafik Arus Kas Bulanan */}
      <section className="print-hide mb-6 rounded-[24px] border-2 border-line bg-white p-[22px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-[17px] font-black tracking-[-0.3px] text-ink">
              Arus Kas Bulanan ({periodLabel})
            </h2>
            <p className="mt-0.5 mb-0 text-[12px] font-bold text-muted">
              Uang tunai yang benar-benar masuk dan keluar per bulan, termasuk pinjaman dan pelunasan pokok.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-extrabold text-muted">
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded bg-brand" aria-hidden="true" /> Kas Masuk
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="h-3 w-3 rounded bg-[#e05252]" aria-hidden="true" /> Kas Keluar
            </span>
          </div>
        </div>

        {monthlySeries.length === 0 ? (
          <EmptyState
            icon={<FileText className="h-6 w-6" strokeWidth={2.25} />}
            title="Belum ada transaksi di periode ini"
            description="Catat pemasukan panen atau pengeluaran modal agar grafik arus kas dan laporan UMKM terisi otomatis."
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] items-end gap-4 pt-3">
            {monthlySeries.map((m) => {
              const inH = Math.max(8, Math.round((m.cashInIdr / maxChartVal) * 140));
              const outH = Math.max(8, Math.round((m.cashOutIdr / maxChartVal) * 140));
              return (
                <div key={m.ym} className="flex flex-col items-center gap-2">
                  <div className="flex h-[148px] items-end gap-2">
                    <div
                      className="w-7 rounded-t-lg bg-brand transition-all"
                      style={{ height: `${inH}px` }}
                      title={`Kas Masuk: ${formatIdr(m.cashInIdr)}`}
                    />
                    <div
                      className="w-7 rounded-t-lg bg-[#e05252] transition-all"
                      style={{ height: `${outH}px` }}
                      title={`Kas Keluar: ${formatIdr(m.cashOutIdr)}`}
                    />
                  </div>
                  <strong className="text-[12px] font-extrabold text-ink">
                    {formatYmLabel(m.ym)}
                  </strong>
                  <small className="text-[11px] font-bold text-muted tabular-nums">
                    {formatIdr(m.cashInIdr - m.cashOutIdr)}
                  </small>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Catatan Tambahan untuk PDF */}
      <div className="print-hide mb-5 rounded-[22px] border-2 border-line bg-white p-5">
        <label htmlFor="ownerNotesInput" className="mb-1.5 block text-[13px] font-black text-ink">
          Catatan Tambahan Pemilik Usaha (Opsional, ikut tercetak di PDF)
        </label>
        <input
          id="ownerNotesInput"
          type="text"
          maxLength={400}
          value={ownerNotes}
          onChange={(e) => setOwnerNotes(e.target.value)}
          placeholder="Contoh: Fokus efisiensi pupuk urea pada siklus tanam berikutnya..."
          className="h-11 w-full rounded-xl border-2 border-line bg-[#f9fbf9] px-3.5 text-[14px] font-bold text-ink outline-none focus:border-brand"
        />
      </div>

      {/* Pratinjau Lembar Laporan Keuangan Usaha Standar UMKM */}
      <section
        className="print-sheet rounded-[24px] border-2 border-line bg-white p-8 shadow-[0_14px_34px_rgba(31,69,42,0.06)] max-[760px]:p-5"
        aria-label="Pratinjau Laporan Keuangan Usaha Standar UMKM"
      >
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
          <div>
            <span className="text-[11px] font-black tracking-[1px] text-brand-dark uppercase">
              SAKTI · CATATAN USAHA TANI
            </span>
            <h2 className="mt-1 mb-0.5 text-[22px] font-black tracking-[-0.5px] text-ink">
              LAPORAN KEUANGAN USAHA STANDAR UMKM
            </h2>
            <p className="m-0 text-[13px] font-bold text-muted">
              Laba Rugi, Arus Kas &amp; Posisi Kasbon/Aset
            </p>
          </div>
          <div className="text-right max-[640px]:text-left">
            <span className="inline-block rounded-lg border border-[#b7ddb9] bg-brand-pale px-3 py-1 text-[12px] font-black text-brand-dark">
              {periodLabel}
            </span>
            <div className="mt-1.5 text-[12px] font-bold text-muted">
              Dicetak: {printedAtLabel}
            </div>
          </div>
        </header>

        {/* 1. Identitas */}
        <div className="mt-5">
          <h3 className="mb-2.5 border-b border-line pb-1.5 text-[13px] font-black tracking-[0.4px] text-ink uppercase">
            1. Identitas Usaha &amp; Cakupan Catatan
          </h3>
          <div className="grid grid-cols-2 gap-3 max-[720px]:grid-cols-1">
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted uppercase">Pemilik Usaha</small>
              <strong className="text-[14px] font-black text-ink">{profile.fullName}</strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted uppercase">Lokasi Usaha</small>
              <strong className="text-[14px] font-black text-ink">{locationLabel}</strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted uppercase">Lahan &amp; Siklus</small>
              <strong className="text-[14px] font-black text-ink">
                {landScopeLabel} · {cycles.length} Siklus
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted uppercase">Keaktifan Catat</small>
              <strong className="text-[14px] font-black text-ink">
                {health.activeDaysCount} Hari Transaksi
              </strong>
            </div>
          </div>
        </div>

        {/* 2. Laba Rugi & Arus Kas */}
        <div className="mt-6">
          <h3 className="mb-2.5 border-b border-line pb-1.5 text-[13px] font-black tracking-[0.4px] text-ink uppercase">
            2. Laporan Laba Rugi &amp; Arus Kas Bulanan
          </h3>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="bg-brand-pale/65 text-ink">
                <tr>
                  <th className="px-3.5 py-2.5 font-black">Periode / Bulan</th>
                  <th className="px-3.5 py-2.5 text-right font-black">Pendapatan (Laba Rugi)</th>
                  <th className="px-3.5 py-2.5 text-right font-black">Biaya (Laba Rugi)</th>
                  <th className="px-3.5 py-2.5 text-right font-black">Laba Operasional</th>
                  <th className="px-3.5 py-2.5 text-right font-black">Kas Masuk</th>
                  <th className="px-3.5 py-2.5 text-right font-black">Kas Keluar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {monthlySeries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3.5 py-4 text-center font-bold text-muted">
                      Belum ada transaksi tercatat pada periode ini.
                    </td>
                  </tr>
                ) : (
                  monthlySeries.map((row) => {
                    const net = row.incomeIdr - row.expenseIdr;
                    return (
                      <tr key={row.ym}>
                        <td className="px-3.5 py-2.5 font-bold text-ink">{formatYmLabel(row.ym)}</td>
                        <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                          {formatIdr(row.incomeIdr)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                          {formatIdr(row.expenseIdr)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-black tabular-nums ${
                            net >= 0 ? 'text-brand-dark' : 'text-[#b42318]'
                          }`}
                        >
                          {net >= 0 ? `+${formatIdr(net)}` : formatIdr(net)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                          {formatIdr(row.cashInIdr)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold tabular-nums text-ink">
                          {formatIdr(row.cashOutIdr)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="border-t-2 border-line bg-[#f9fbf9]">
                <tr>
                  <td className="px-3.5 py-2.5 font-black text-ink">Total Periode</td>
                  <td className="px-3.5 py-2.5 text-right font-black tabular-nums text-ink">
                    {formatIdr(health.totalIncomeIdr)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-black tabular-nums text-ink">
                    {formatIdr(health.totalExpenseIdr)}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-black tabular-nums ${
                      health.netProfitIdr >= 0 ? 'text-brand-dark' : 'text-[#b42318]'
                    }`}
                  >
                    {health.netProfitIdr >= 0
                      ? `+${formatIdr(health.netProfitIdr)}`
                      : formatIdr(health.netProfitIdr)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-black tabular-nums text-ink">
                    {formatIdr(health.totalCashInIdr)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-black tabular-nums text-ink">
                    {formatIdr(health.totalCashOutIdr)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* 3. Posisi Kas, Kasbon & Aset */}
        <div className="mt-6">
          <h3 className="mb-2.5 border-b border-line pb-1.5 text-[13px] font-black tracking-[0.4px] text-ink uppercase">
            3. Posisi Kas, Kasbon &amp; Aset Usaha
          </h3>
          <div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[520px]:grid-cols-1">
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted">Saldo Arus Kas</small>
              <strong className="mt-1 block text-[15px] font-black tabular-nums text-ink">
                {formatIdr(health.netCashIdr)}
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted">Piutang Pembeli</small>
              <strong className="mt-1 block text-[15px] font-black tabular-nums text-ink">
                {formatIdr(health.receivableIdr)}
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted">Sisa Kasbon / Utang</small>
              <strong className="mt-1 block text-[15px] font-black tabular-nums text-ink">
                {formatIdr(health.activeDebtIdr)}
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-[#f9fbf9] p-3">
              <small className="block text-[11px] font-bold text-muted">Total Nilai Aset</small>
              <strong className="mt-1 block text-[15px] font-black tabular-nums text-ink">
                {formatIdr(health.totalAssetsIdr)}
              </strong>
            </div>
          </div>
        </div>

        {/* 4. Ringkasan Kesehatan Usaha */}
        <div className="mt-6">
          <h3 className="mb-2.5 border-b border-line pb-1.5 text-[13px] font-black tracking-[0.4px] text-ink uppercase">
            4. Ringkasan Kesehatan Usaha
          </h3>
          <div className="space-y-2.5 rounded-xl border border-line bg-[#f9fbf9] p-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
              <strong className="text-ink">Status Usaha</strong>
              <span className="font-black text-brand-dark">{health.profitStatusLabel}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
              <strong className="text-ink">Rasio Biaya vs Pendapatan</strong>
              <span className="font-black text-ink">
                {health.expenseRatioPct !== null ? `${health.expenseRatioPct}%` : 'Belum terhitung'}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
              <strong className="text-ink">Peringatan Beban Kasbon</strong>
              <span className="font-black text-ink">{health.debtBurdenLabel}</span>
            </div>
            {ownerNotes.trim() && (
              <div className="pt-1 text-muted">
                <strong className="text-ink">Catatan Pemilik Usaha:</strong> {ownerNotes.trim()}
              </div>
            )}
          </div>
        </div>

        <footer className="mt-6 border-t border-line pt-3 text-[11.5px] leading-[1.5] text-muted">
          Laporan Keuangan Usaha Standar UMKM ini disusun secara mandiri dari pembukuan harian di
          aplikasi Sakti untuk membantu petani mengevaluasi usaha dan mengambil keputusan sendiri.
        </footer>
      </section>
    </div>
  );
}
