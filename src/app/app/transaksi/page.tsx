'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CloudUpload,
  FolderOpen,
  History,
  Plus,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge, TransactionIcon } from '@/components/app/AppIcons';
import { DateInputDmy } from '@/components/shared/DateInputDmy';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import { formatDateDmy, formatIdr, parseIdrInput } from '@/lib/calculations';
import type { TransactionIconKey, TransactionItem } from '@/lib/demo-data';

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

interface CategoryOption {
  code: string;
  label: string;
  iconKey: TransactionIconKey;
}

const CATEGORY_OPTIONS: Record<TransactionItem['type'], CategoryOption[]> = {
  income: [
    { code: 'REVENUE_HARVEST', label: 'Jual Hasil Panen', iconKey: 'wheat' },
    { code: 'REVENUE_OTHER', label: 'Pemasukan Lainnya', iconKey: 'coins' },
  ],
  expense: [
    { code: 'COGS_SEED', label: 'Beli Bibit / Benih', iconKey: 'seedling' },
    { code: 'COGS_FERTILIZER', label: 'Beli Pupuk', iconKey: 'fertilizer' },
    { code: 'COGS_PESTICIDE', label: 'Pestisida & Obat', iconKey: 'fertilizer' },
    { code: 'COGS_LABOR', label: 'Upah Buruh Tani', iconKey: 'labor' },
    { code: 'OPEX_RENT', label: 'Sewa Lahan', iconKey: 'receipt' },
    { code: 'OPEX_TRANSPORT', label: 'Ongkos Angkut', iconKey: 'receipt' },
    { code: 'OPEX_OTHER', label: 'Lainnya', iconKey: 'receipt' },
    { code: 'ASSET_PURCHASE', label: 'Beli Alat Usaha', iconKey: 'receipt' },
    { code: 'DEBT_PAYMENT', label: 'Pelunasan Kasbon', iconKey: 'receipt' },
  ],
};

const UNIT_OPTIONS = [
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'sak', label: 'Sak / Karung' },
  { value: 'liter', label: 'Liter' },
  { value: 'hari_kerja', label: 'Hari Kerja (HOK)' },
  { value: 'unit', label: 'Unit / Paket' },
] as const;

function resolveCategoryOptions(
  type: TransactionItem['type'],
  currentCode?: string
): CategoryOption[] {
  const base = CATEGORY_OPTIONS[type];
  if (!currentCode || base.some((option) => option.code === currentCode)) return base;
  const current = [...CATEGORY_OPTIONS.income, ...CATEGORY_OPTIONS.expense].find(
    (option) => option.code === currentCode
  );
  return current ? [...base, current] : base;
}

function monthKeyFromIsoDate(isoDate: string): string {
  const month = isoDate.slice(5, 7);
  if (month === '10') return 'okt';
  if (month === '11') return 'nov';
  if (month === '12') return 'des';
  return isoDate.slice(0, 7);
}

export default function BukuTaniPage() {
  const {
    isHydrated,
    transactions,
    lands,
    cycles,
    pendingMediaItems,
    updateTransaction,
    deleteTransaction,
    showToast,
  } = useSaktiApp();
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<'all' | 'des' | 'nov' | 'okt'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [landFilter, setLandFilter] = useState('all');

  const [editingTx, setEditingTx] = useState<TransactionItem | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmountRaw, setEditAmountRaw] = useState('');
  const [editCycleId, setEditCycleId] = useState('');
  const [editCategory, setEditCategory] = useState('OPEX_OTHER');
  const [editVolume, setEditVolume] = useState('');
  const [editUnit, setEditUnit] = useState('unit');
  const [editDate, setEditDate] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<TransactionItem | null>(null);

  useEffect(() => {
    if (!editingTx && !deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingTx(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingTx, deleteTarget]);

  const periodTx =
    monthFilter === 'all'
      ? transactions
      : transactions.filter((t) => t.monthKey === monthFilter);
  const totalIn = periodTx
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amountIdr, 0);
  const totalOut = periodTx
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amountIdr, 0);
  const netCash = totalIn - totalOut;

  const filtered = periodTx.filter((item) => {
    const q = search.trim().toLowerCase();
    const matchType = typeFilter === 'all' || item.type === typeFilter;
    const matchLand = landFilter === 'all' || item.landName === landFilter;
    const matchQuery =
      !q ||
      item.description.toLowerCase().includes(q) ||
      item.landName.toLowerCase().includes(q) ||
      item.cycleLabel.toLowerCase().includes(q);
    return matchType && matchLand && matchQuery;
  });

  const openEdit = (tx: TransactionItem) => {
    setEditingTx(tx);
    setEditDesc(tx.description);
    setEditAmountRaw(tx.amountIdr.toLocaleString('id-ID'));
    const categoryOptions = resolveCategoryOptions(tx.type, tx.categoryCode);
    setEditCategory(
      tx.categoryCode && categoryOptions.some((option) => option.code === tx.categoryCode)
        ? tx.categoryCode
        : tx.type === 'income'
          ? 'REVENUE_HARVEST'
          : 'OPEX_OTHER'
    );
    setEditVolume(tx.quantity != null ? String(tx.quantity) : '');
    setEditUnit(tx.unit ?? 'unit');
    setEditDate(
      /^\d{4}-\d{2}-\d{2}$/.test(tx.isoDate ?? '')
        ? (tx.isoDate as string)
        : /^\d{4}-\d{2}-\d{2}$/.test(tx.dateLabel)
          ? tx.dateLabel
          : new Date().toISOString().slice(0, 10)
    );
    const matchedCycle =
      (tx.cropCycleId ? cycles.find((c) => c.id === tx.cropCycleId) : undefined) ??
      cycles.find(
        (c) =>
          tx.cycleLabel === `${c.landName} - ${c.name}` ||
          tx.cycleLabel === `${c.landName}, ${c.name}`
      );
    setEditCycleId(matchedCycle?.id ?? '');
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    const parsed = parseIdrInput(editAmountRaw);
    if (!editDesc.trim() || parsed <= 0) {
      showToast('Isi catatan transaksi dan harga lebih dari Rp 0.', 'error');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      showToast('Tanggal transaksi tidak valid.', 'error');
      return;
    }
    const parsedVolume = editVolume.trim() ? parseFloat(editVolume) : null;
    if (parsedVolume !== null && (!Number.isFinite(parsedVolume) || parsedVolume <= 0)) {
      showToast('Volume transaksi harus lebih besar dari 0 jika diisi.', 'error');
      return;
    }
    const categoryOptions = resolveCategoryOptions(editingTx.type, editingTx.categoryCode);
    const selectedCategory =
      categoryOptions.find((option) => option.code === editCategory) ??
      categoryOptions[0];
    const chosenCycle = editCycleId ? cycles.find((c) => c.id === editCycleId) : undefined;
    const matchedLand = chosenCycle
      ? lands.find((l) => l.name === chosenCycle.landName && !l.archived)
      : undefined;
    updateTransaction(editingTx.id, {
      description: editDesc.trim(),
      amountIdr: parsed,
      dateLabel: editDate,
      isoDate: editDate,
      monthKey: monthKeyFromIsoDate(editDate),
      categoryCode: selectedCategory.code,
      iconKey: selectedCategory.iconKey,
      quantity: parsedVolume,
      unit: editUnit || null,
      cropCycleId: chosenCycle?.id,
      landId: matchedLand?.id,
      landName: chosenCycle ? chosenCycle.landName : 'Arus Kas Umum',
      cycleLabel: chosenCycle
        ? `${chosenCycle.landName} - ${chosenCycle.name}`
        : 'Arus Kas Umum (Tanpa Siklus)',
    });
    setEditingTx(null);
    showToast('Perubahan transaksi disimpan ke Buku Tani.');
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteTransaction(deleteTarget.id);
    showToast(`Catatan "${deleteTarget.description}" dihapus (soft-delete sinkronisasi).`);
    setDeleteTarget(null);
  };

  const activeLands = lands.filter((l) => !l.archived);
  const editCategoryOptions = editingTx
    ? resolveCategoryOptions(editingTx.type, editingTx.categoryCode)
    : CATEGORY_OPTIONS.expense;
  const editUnitOptions: readonly { value: string; label: string }[] =
    editUnit && !UNIT_OPTIONS.some((option) => option.value === editUnit)
      ? [...UNIT_OPTIONS, { value: editUnit, label: editUnit }]
      : UNIT_OPTIONS;

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat Buku Tani">
        <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-11 w-40 rounded-[14px]" />
        </div>
        <div className="mb-[18px] grid grid-cols-3 gap-[14px] max-[760px]:grid-cols-1">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rounded-[18px] border-2 border-line bg-white px-[18px] py-[15px]">
              <Skeleton className="mb-2 h-3.5 w-28" />
              <Skeleton className="h-7 w-36" />
            </div>
          ))}
        </div>
        <div className="mb-4 grid grid-cols-[1.3fr_0.8fr_0.8fr_0.9fr] gap-[10px] max-[900px]:grid-cols-2 max-[760px]:grid-cols-1">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-[13px]" />
          ))}
        </div>
        <div className="grid gap-[10px]">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="flex items-center justify-between gap-4 rounded-2xl border-2 border-line bg-white px-4 py-[14px]"
            >
              <div className="flex items-center gap-[14px]">
                <Skeleton className="h-11 w-11 rounded-[13px]" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
              <Skeleton className="h-5 w-24" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Catatan Arus Kas
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Buku Tani
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            Semua uang masuk dan uang keluar usahamu dalam bahasa sehari-hari.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <Link href="/app/catat" className="btn-tactile btn-tactile-primary btn-tactile-sm">
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Catat Transaksi
          </Link>
        </div>
      </div>

      {/* Summary Strip */}
      <section
        className="mb-[18px] grid grid-cols-3 gap-[14px] max-[760px]:grid-cols-1 max-[760px]:gap-[10px]"
        aria-label="Ringkasan periode"
      >
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-[15px]">
          <small className="block text-[12px] font-extrabold text-muted">Total Uang Masuk</small>
          <b className="mt-[5px] block text-[21px] font-black tracking-[-0.5px] text-ink tabular-nums">
            {formatIdr(totalIn)}
          </b>
        </div>
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-[15px]">
          <small className="block text-[12px] font-extrabold text-muted">Total Uang Keluar</small>
          <b className="mt-[5px] block text-[21px] font-black tracking-[-0.5px] text-ink tabular-nums">
            {formatIdr(totalOut)}
          </b>
        </div>
        <div className={`rounded-[18px] border-2 px-[18px] py-[15px] ${netCash > 0 ? 'border-[#b7deb9] bg-[#f3faf4]' : netCash < 0 ? 'border-[#f4bcbc] bg-[#fff5f5]' : 'border-line bg-white'}`}>
          <small className="block text-[12px] font-extrabold text-muted">Arus Kas Bersih</small>
          <b className={`mt-[5px] block text-[21px] font-black tracking-[-0.5px] tabular-nums ${netCash > 0 ? 'text-brand-dark' : netCash < 0 ? 'text-[#b42318]' : 'text-ink'}`}>
            {formatIdr(netCash, { signed: true })}
          </b>
        </div>
      </section>

      {/* Antrean AI / Offline */}
      {pendingMediaItems.length > 0 && (
        <section
          className="mb-[18px] rounded-[18px] border-2 border-gold-border bg-gold-soft px-[18px] py-4"
          aria-label="Antrean sinkronisasi dan konfirmasi"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 inline-flex items-center gap-2 text-[15px] font-black text-ink">
              <History className="h-4 w-4 text-gold-ink" strokeWidth={2.25} aria-hidden="true" /> Antrean AI
              &amp; Sinkronisasi ({pendingMediaItems.length})
            </h2>
            <MethodBadge label="Menunggu tindakanmu" tone="gold" />
          </div>

          <div className="grid gap-[10px]">
            {pendingMediaItems.map((item) => (
              <div
                key={item.id ?? item.createdAt}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border-[1.5px] border-[#f0d78e] bg-white px-[14px] py-3"
              >
                <div>
                  <b className="block text-[14px] font-extrabold text-ink">
                    {item.aiResult?.description ??
                      (item.type === 'media_receipt' ? 'Foto Nota Tersimpan Lokal' : 'Rekaman Suara Lokal')}
                  </b>
                  <small className="mt-0.5 block text-[12px] font-bold text-muted">
                    {item.status === 'needs_confirmation'
                      ? 'Selesai dibaca AI, perlu pemeriksaan singkat sebelum masuk Buku Tani'
                      : 'Tersimpan aman di perangkat (IndexedDB), diproses otomatis saat sinyal stabil'}
                  </small>
                </div>
                {item.status === 'needs_confirmation' ? (
                  <Link href="/app/catat?mode=confirm" className="btn-tactile btn-tactile-gold btn-tactile-sm">
                    <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Periksa 1-Klik
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-[5px] rounded-full border border-info-border bg-info-soft px-[10px] py-1 text-[11px] font-extrabold text-info">
                    <CloudUpload className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Antrean Lokal
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="mb-4 grid grid-cols-[1.3fr_0.8fr_0.8fr_0.9fr] gap-[10px] max-[900px]:grid-cols-2 max-[760px]:grid-cols-1">
        <div>
          <label htmlFor="txSearch" className="sr-only">
            Cari transaksi
          </label>
          <input
            id="txSearch"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari transaksi (contoh: pupuk, gabah, upah)..."
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="monthFilter" className="sr-only">
            Filter bulan
          </label>
          <select
            id="monthFilter"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value as 'all' | 'des' | 'nov' | 'okt')}
            className={INPUT_CLASS}
          >
            <option value="all">Semua Bulan</option>
            <option value="des">Desember 2026</option>
            <option value="nov">November 2026</option>
            <option value="okt">Oktober 2026</option>
          </select>
        </div>
        <div>
          <label htmlFor="typeFilter" className="sr-only">
            Filter jenis transaksi
          </label>
          <select
            id="typeFilter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'income' | 'expense')}
            className={INPUT_CLASS}
          >
            <option value="all">Semua Jenis</option>
            <option value="income">Uang Masuk</option>
            <option value="expense">Uang Keluar</option>
          </select>
        </div>
        <div>
          <label htmlFor="landFilter" className="sr-only">
            Filter lahan
          </label>
          <select
            id="landFilter"
            value={landFilter}
            onChange={(e) => setLandFilter(e.target.value)}
            className={INPUT_CLASS}
          >
            <option value="all">Semua Lahan</option>
            {activeLands.map((land) => (
              <option key={land.id} value={land.name}>
                {land.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Transaction List */}
      {filtered.length > 0 ? (
        <div className="grid gap-[10px]">
          {filtered.map((tx) => (
            <article
              key={tx.id}
              className="grid grid-cols-[44px_1fr_auto_auto] items-center gap-[14px] rounded-2xl border-2 border-line bg-white px-4 py-[14px] transition hover:border-[#c5dcc7] max-[760px]:grid-cols-[40px_1fr] max-[760px]:gap-[10px]"
            >
              <span
                className={`grid h-11 w-11 place-items-center rounded-[13px] ${
                  tx.type === 'income' ? 'bg-brand-pale text-brand-dark' : 'bg-[#f3f6f3] text-ink'
                }`}
              >
                <TransactionIcon iconKey={tx.iconKey} className="h-[18px] w-[18px]" />
              </span>

              <div>
                <b className="block text-[15px] font-extrabold text-ink">{tx.description}</b>
                <div className="mt-1 flex flex-wrap items-center gap-[6px] text-[12px] font-bold text-muted">
                  <span className="tabular-nums">{formatDateDmy(tx.dateLabel)}</span>
                  <span aria-hidden="true">|</span>
                  <span>{tx.cycleLabel}</span>
                  <MethodBadge label={tx.methodLabel} tone={tx.methodTone} />
                </div>
              </div>

              <div
                className={`text-right text-[15px] font-black whitespace-nowrap tabular-nums max-[760px]:col-start-2 max-[760px]:text-left ${
                  tx.type === 'income' ? 'text-brand-dark' : 'text-ink'
                }`}
              >
                {tx.type === 'income' ? '+' : '-'}
                {formatIdr(tx.amountIdr)}
              </div>

              <div className="flex gap-[6px] max-[760px]:col-start-2">
                <button
                  type="button"
                  onClick={() => openEdit(tx)}
                  aria-label={`Edit ${tx.description}`}
                  className="grid h-11 w-11 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-brand hover:bg-brand-pale hover:text-brand-dark"
                >
                  <SquarePen className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(tx)}
                  aria-label={`Hapus ${tx.description}`}
                  className="grid h-11 w-11 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-danger-border hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" strokeWidth={2.25} />}
          title={
            transactions.length === 0
              ? 'Belum ada catatan transaksi'
              : 'Tidak ada catatan yang cocok'
          }
          description={
            transactions.length === 0
              ? 'Mulai catat pemasukan panen atau pengeluaran modal kebun untuk memantau arus kas.'
              : 'Ubah kata kunci pencarian atau reset filter di atas untuk melihat catatan lainnya.'
          }
        />
      )}

      {/* Edit Modal */}
      {editingTx && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="editTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTx(null);
          }}
        >
          <div className="sheet-animate max-h-[calc(100vh-36px)] w-[min(480px,100%)] overflow-y-auto rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="editTitle" className="m-0 text-[18px] font-black text-ink">
                Edit Catatan Transaksi
              </h2>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                aria-label="Tutup modal edit"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-[14px] grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="editNominal" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Harga / Nominal (Rp)
                </label>
                <input
                  id="editNominal"
                  type="text"
                  inputMode="numeric"
                  value={editAmountRaw}
                  onChange={(e) => setEditAmountRaw(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="editDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Transaksi
                </label>
                <DateInputDmy
                  id="editDate"
                  value={editDate}
                  onChange={setEditDate}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="editCategory" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Kategori
              </label>
              <select
                id="editCategory"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className={INPUT_CLASS}
              >
                {editCategoryOptions.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-[14px] grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="editVolume" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Volume (Opsional)
                </label>
                <input
                  id="editVolume"
                  type="number"
                  step="0.1"
                  min="0"
                  value={editVolume}
                  onChange={(e) => setEditVolume(e.target.value)}
                  placeholder="Contoh: 3 atau 1000"
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="editUnit" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Satuan
                </label>
                <select
                  id="editUnit"
                  value={editUnit}
                  onChange={(e) => setEditUnit(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {editUnitOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="editDesc" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Catatan Transaksi
              </label>
              <input
                id="editDesc"
                type="text"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                placeholder="Contoh: Beli pupuk urea 3 sak di Toko Makmur"
                className={INPUT_CLASS}
              />
            </div>

            <div className="mb-0">
              <label htmlFor="editCycle" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Lahan / Siklus Tanam
              </label>
              <select
                id="editCycle"
                value={editCycleId}
                onChange={(e) => setEditCycleId(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="">Arus Kas Umum (Tanpa Siklus)</option>
                {cycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.landName} - {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button type="button" onClick={handleSaveEdit} className="btn-tactile btn-tactile-primary flex-1">
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deleteTxTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="sheet-animate w-[min(460px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="deleteTxTitle" className="m-0 text-[18px] font-black text-ink">
                Hapus Catatan Transaksi?
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup konfirmasi hapus"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-[18px] text-[13.5px] leading-[1.6] font-bold text-muted">
              Catatan <b className="font-extrabold text-ink">&ldquo;{deleteTarget.description}&rdquo;</b>{' '}
              sebesar{' '}
              <b className="font-extrabold text-ink tabular-nums">{formatIdr(deleteTarget.amountIdr)}</b> akan
              dihapus dari Buku Tani. Catatan lain tetap aman.
            </p>

            <div className="flex gap-[10px]">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="btn-tactile btn-tactile-danger flex-1"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Ya, Hapus Catatan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
