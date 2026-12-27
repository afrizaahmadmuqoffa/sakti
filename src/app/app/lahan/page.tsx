'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Flag,
  Leaf,
  Plus,
  Scale,
  Sprout,
  SquarePen,
  Trash2,
  Wheat,
  X,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge } from '@/components/app/AppIcons';
import { EmptyState } from '@/components/shared/EmptyState';
import { DateInputDmy } from '@/components/shared/DateInputDmy';
import { Skeleton } from '@/components/shared/Skeleton';
import {
  calculateHppPerKg,
  calculateSafeSellPrice,
  convertAreaToSqm,
  formatDateDmy,
  formatIdr,
  parseIdrInput,
  type AreaUnit,
} from '@/lib/calculations';
import type { CropCycleItem, LandItem } from '@/lib/demo-data';

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

function formatAxisAmount(val: number): string {
  if (val === 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace('.0', '')} jt`;
  if (val >= 1_000) return `${Math.round(val / 1_000)} rb`;
  return String(val);
}

export default function LahanPage() {
  const {
    isHydrated,
    profile,
    lands,
    cycles,
    addLand,
    updateLand,
    archiveLand,
    addCycle,
    updateCycle,
    deleteCycle,
    closeCycleHarvest,
    addTransaction,
    showToast,
  } = useSaktiApp();

  const [landModalOpen, setLandModalOpen] = useState(false);
  const [editingLand, setEditingLand] = useState<LandItem | null>(null);
  const [cycleModalOpen, setCycleModalOpen] = useState(false);
  const [editingCycle, setEditingCycle] = useState<CropCycleItem | null>(null);
  const [harvestTarget, setHarvestTarget] = useState<CropCycleItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'land' | 'cycle';
    id: string;
    name: string;
  } | null>(null);

  // Add Land state
  const [newLandName, setNewLandName] = useState('');
  const [newLandArea, setNewLandArea] = useState('0.5');
  const [newLandUnit, setNewLandUnit] = useState<AreaUnit>('ha');
  const [newLandStatus, setNewLandStatus] = useState<'Milik Sendiri' | 'Sewa Tahunan' | 'Bagi Hasil'>(
    'Milik Sendiri'
  );
  const [newLandNote, setNewLandNote] = useState('');

  // Add Cycle state
  const activeLands = lands.filter((l) => !l.archived);
  const [cyLand, setCyLand] = useState(activeLands[0]?.name ?? '');
  const [cyCommodity, setCyCommodity] = useState('gabah_gkp');
  const [cyName, setCyName] = useState('');
  const [cyStart, setCyStart] = useState(new Date().toISOString().slice(0, 10));
  const [cyEstDate, setCyEstDate] = useState('');
  const [cyEstKg, setCyEstKg] = useState('');
  const [cyActualKg, setCyActualKg] = useState('');

  // Close Harvest state
  const [hvDate, setHvDate] = useState(new Date().toISOString().slice(0, 10));
  const [hvKg, setHvKg] = useState('');
  const [hvRevenue, setHvRevenue] = useState('');

  useEffect(() => {
    const anyOpen =
      landModalOpen || cycleModalOpen || Boolean(harvestTarget) || Boolean(deleteTarget);
    if (!anyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLandModalOpen(false);
        setEditingLand(null);
        setCycleModalOpen(false);
        setEditingCycle(null);
        setHarvestTarget(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [landModalOpen, cycleModalOpen, harvestTarget, deleteTarget]);

  const convertedSqm = convertAreaToSqm(parseFloat(newLandArea) || 0, newLandUnit);
  const convertedHaText = (convertedSqm / 10000).toLocaleString('id-ID', { maximumFractionDigits: 2 });

  const openNewLandModal = () => {
    setEditingLand(null);
    setNewLandName('');
    setNewLandArea('0.5');
    setNewLandUnit('ha');
    setNewLandStatus('Milik Sendiri');
    setNewLandNote('');
    setLandModalOpen(true);
  };

  const openEditLandModal = (land: LandItem) => {
    setEditingLand(land);
    setNewLandName(land.name);
    setNewLandUnit('ha');
    setNewLandArea(String(Number((land.areaSqm / 10000).toFixed(4))));
    setNewLandStatus(
      land.ownershipLabel.toLowerCase().includes('sewa')
        ? 'Sewa Tahunan'
        : land.ownershipLabel.toLowerCase().includes('bagi')
          ? 'Bagi Hasil'
          : 'Milik Sendiri'
    );
    setNewLandNote(land.locationNote);
    setLandModalOpen(true);
  };

  const openNewCycleModal = (land: LandItem) => {
    setEditingCycle(null);
    setCyLand(land.name);
    setCyCommodity('gabah_gkp');
    setCyName('');
    setCyStart(new Date().toISOString().slice(0, 10));
    setCyEstDate('');
    setCyEstKg('');
    setCyActualKg('');
    setCycleModalOpen(true);
  };

  const openEditCycleModal = (cycle: CropCycleItem) => {
    const startFromNote = /(\d{4}-\d{2}-\d{2})/.exec(cycle.periodNote)?.[1];
    setEditingCycle(cycle);
    setCyLand(cycle.landName);
    setCyCommodity(cycle.commodityCode ?? 'gabah_gkp');
    setCyName(cycle.name);
    setCyStart(cycle.startDateIso ?? startFromNote ?? new Date().toISOString().slice(0, 10));
    setCyEstDate(cycle.expectedHarvestDate ?? '');
    setCyEstKg(cycle.estimatedKg != null ? String(cycle.estimatedKg) : '');
    setCyActualKg(cycle.actualKg != null ? String(cycle.actualKg) : '');
    setCycleModalOpen(true);
  };

  const handleSaveLand = () => {
    const name = newLandName.trim() || 'Sawah Timur';
    if (convertedSqm <= 0) {
      showToast('Luas lahan wajib lebih besar dari 0.', 'error');
      return;
    }
    const ownershipTone = newLandStatus === 'Milik Sendiri' ? ('green' as const) : ('gold' as const);
    const locationNote = newLandNote.trim() || profile.villageName;

    if (editingLand) {
      updateLand(editingLand.id, {
        name,
        areaSqm: convertedSqm,
        ownershipLabel: newLandStatus,
        ownershipTone,
        locationNote,
      });
      setEditingLand(null);
      setLandModalOpen(false);
      showToast(`Lahan "${name}" diperbarui.`);
      return;
    }

    addLand({
      name,
      areaSqm: convertedSqm,
      ownershipLabel: newLandStatus,
      ownershipTone,
      locationNote,
      cycleBadge: 'Siap Tanam',
      cycleBadgeTone: 'neutral',
      iconKey: 'seedling',
    });
    setCyLand(name);
    setNewLandName('');
    setNewLandNote('');
    setLandModalOpen(false);
    showToast(`Lahan "${name}" (${convertedSqm.toLocaleString('id-ID')} m²) ditambahkan.`);
  };

  const handleSaveCycle = () => {
    const selectedLandName = cyLand || activeLands[0]?.name;
    if (!selectedLandName) {
      showToast('Tambahkan minimal satu lahan terlebih dahulu.', 'error');
      return;
    }
    const targetLand = activeLands.find((l) => l.name === selectedLandName);
    const name = cyName.trim() || 'Siklus Tanam Baru';
    if (cyEstDate && cyStart && cyEstDate < cyStart) {
      showToast('Perkiraan tanggal panen tidak boleh lebih awal dari tanggal tanam.', 'error');
      return;
    }
    const parsedKg = parseFloat(cyEstKg) || 0;
    const startIso = cyStart || new Date().toISOString().slice(0, 10);

    if (editingCycle) {
      const parsedActual = parseFloat(cyActualKg) || 0;
      if (editingCycle.status === 'harvested' && parsedActual <= 0) {
        showToast('Berat panen aktual wajib lebih besar dari 0 kg.', 'error');
        return;
      }
      updateCycle(editingCycle.id, {
        landId: targetLand?.id ?? editingCycle.landId,
        landName: selectedLandName,
        commodityCode: cyCommodity,
        name,
        startDateIso: startIso,
        expectedHarvestDate: cyEstDate || null,
        estimatedKg: parsedKg > 0 ? parsedKg : null,
        ...(editingCycle.status === 'harvested' ? { actualKg: parsedActual } : {}),
      });
      setEditingCycle(null);
      setCycleModalOpen(false);
      showToast(`Siklus "${name}" diperbarui.`);
      return;
    }

    addCycle(
      {
        name,
        landName: selectedLandName,
        periodNote: `${selectedLandName}, Tanam ${startIso}`,
        status: 'active',
        totalCostIdr: 0,
        revenueIdr: 0,
        estimatedKg: parsedKg > 0 ? parsedKg : null,
        actualKg: null,
        revenueLabel: 'Pendapatan',
      },
      {
        landId: targetLand?.id,
        commodityCode: cyCommodity,
        startDateIso: startIso,
      }
    );
    setCyName('');
    setCyEstKg('');
    setCycleModalOpen(false);
    showToast(`Siklus "${name}" di ${selectedLandName} berhasil dimulai.`);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'land') {
      archiveLand(deleteTarget.id);
      showToast(`Lahan "${deleteTarget.name}" dihapus dari daftar aktif.`);
    } else {
      deleteCycle(deleteTarget.id);
      showToast(`Siklus "${deleteTarget.name}" dihapus. Catatan transaksi tetap aman di Buku Tani.`);
    }
    setDeleteTarget(null);
  };

  const previewCost = harvestTarget?.totalCostIdr ?? 0;
  const parsedHvKg = parseFloat(hvKg) || 0;
  const previewHpp = calculateHppPerKg(previewCost, parsedHvKg);
  const previewSafe = previewHpp !== null ? calculateSafeSellPrice(previewHpp, 15) : null;

  const handleConfirmHarvest = () => {
    if (!harvestTarget) return;
    if (parsedHvKg <= 0 || previewHpp === null) {
      showToast('Berat panen aktual wajib lebih besar dari 0 kg.', 'error');
      return;
    }
    const parsedRev = parseIdrInput(hvRevenue);
    if (parsedRev > 0) {
      const targetLand = lands.find((l) => l.name === harvestTarget.landName && !l.archived);
      const iso = hvDate || new Date().toISOString().slice(0, 10);
      addTransaction(
        {
          description: `Jual Panen ${harvestTarget.name} (${parsedHvKg.toLocaleString('id-ID')} kg)`,
          amountIdr: parsedRev,
          type: 'income',
          dateLabel: iso,
          monthKey: iso.slice(0, 7),
          landName: harvestTarget.landName,
          cycleLabel: `${harvestTarget.landName} - ${harvestTarget.name}`,
          methodLabel: 'Manual',
          methodTone: 'green',
          iconKey: 'wheat',
        },
        {
          isoDate: iso,
          categoryCode: 'REVENUE_HARVEST',
          landId: targetLand?.id,
          cropCycleId: harvestTarget.id,
          quantity: parsedHvKg,
          unit: 'kg',
        }
      );
    }
    closeCycleHarvest(harvestTarget.id, parsedHvKg, hvDate);
    setHvRevenue('');
    setHarvestTarget(null);
    showToast(`Siklus ${harvestTarget.name} ditutup! HPP Final terkunci di ${formatIdr(previewHpp)}/kg.`);
  };

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat Lahan dan Siklus">
        <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-80" />
          </div>
          <div className="flex gap-[10px]">
            <Skeleton className="h-11 w-36 rounded-[14px]" />
            <Skeleton className="h-11 w-40 rounded-[14px]" />
          </div>
        </div>
        <div className="mb-[22px] grid grid-cols-2 gap-[14px] max-[860px]:grid-cols-1">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[20px] border-2 border-line bg-white px-5 py-[18px]">
              <div className="flex gap-[13px]">
                <Skeleton className="h-[46px] w-[46px] rounded-[14px]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="h-3.5 w-56" />
                  <div className="flex gap-2 pt-1">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 max-[860px]:grid-cols-1">
          {[0, 1].map((i) => (
            <div key={i} className="rounded-[22px] border-2 border-line bg-white px-[22px] py-5">
              <Skeleton className="mb-3 h-5 w-48" />
              <div className="mb-3 grid grid-cols-2 gap-3">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
              <Skeleton className="h-11 w-full rounded-xl" />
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
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Multi-Lahan &amp;
            HPP Otomatis
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Lahan &amp; Siklus Tanam
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            Pantau biaya per musim, modal per kilogram (HPP), dan bandingkan untung antar siklus.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[10px]">
          <button
            type="button"
            onClick={openNewLandModal}
            className="btn-tactile btn-tactile-primary btn-tactile-sm"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Tambah Lahan
          </button>
        </div>
      </div>

      {/* Daftar Lahan & Siklus Tanam */}
      {activeLands.length === 0 && cycles.length === 0 ? (
        <EmptyState
          className="mb-[22px]"
          icon={<Sprout className="h-6 w-6" strokeWidth={2.25} />}
          title="Belum ada lahan & siklus tanam"
          description="Tambahkan lahan pertanian lebih dulu, lalu mulai siklus tanam lewat tombol Mulai Siklus Baru di kartu lahan untuk memantau biaya serta HPP per kg."
        />
      ) : (
        <>
          {activeLands.length > 0 ? (
      <section
        className="mb-[22px] grid grid-cols-2 gap-[14px] max-[860px]:grid-cols-1"
        aria-label="Daftar lahan petani"
      >
        {activeLands.map((land) => {
          const haText = (land.areaSqm / 10000).toLocaleString('id-ID', { maximumFractionDigits: 2 });
          const isChili = land.iconKey === 'chili';
          const hasActiveCycle = cycles.some(
            (c) => c.landName === land.name && c.status === 'active'
          );
          return (
            <article
              key={land.id}
              className="flex flex-col gap-3 rounded-[20px] border-2 border-line bg-white px-5 py-[18px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-[13px]">
                  <span
                    className={`grid h-[46px] w-[46px] flex-none place-items-center rounded-[14px] ${
                      isChili ? 'bg-gold-soft text-gold-ink' : 'bg-brand-pale text-brand-dark'
                    }`}
                  >
                    {land.iconKey === 'wheat' && <Wheat className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />}
                    {land.iconKey === 'chili' && <Leaf className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />}
                    {land.iconKey === 'seedling' && (
                      <Sprout className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <h2 className="mb-[3px] text-[16px] font-black text-ink">{land.name}</h2>
                    <p className="m-0 text-[13px] font-bold text-muted">
                      Luas {haText} Ha ({land.areaSqm.toLocaleString('id-ID')} m&sup2;), {land.locationNote}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-[6px]">
                      <MethodBadge label={land.ownershipLabel} tone={land.ownershipTone} />
                      <MethodBadge
                        label={hasActiveCycle ? 'Masa Tanam' : land.cycleBadge}
                        tone={hasActiveCycle ? 'gold' : land.cycleBadgeTone}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-none items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Edit ${land.name}`}
                    onClick={() => openEditLandModal(land)}
                    className="grid h-10 w-10 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-brand hover:bg-brand-pale hover:text-brand-dark"
                  >
                    <SquarePen className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${land.name}`}
                    onClick={() => setDeleteTarget({ kind: 'land', id: land.id, name: land.name })}
                    className="grid h-10 w-10 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => openNewCycleModal(land)}
                  className="btn-tactile btn-tactile-primary btn-tactile-sm"
                >
                  <Sprout className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Mulai Siklus Baru
                </button>
              </div>
            </article>
          );
        })}
      </section>
      ) : (
        <EmptyState
          className="mb-[22px]"
          icon={<Sprout className="h-6 w-6" strokeWidth={2.25} />}
          title="Belum ada lahan terdaftar"
          description="Tambahkan lahan pertanian Anda (sawah, kebun, atau ladang) untuk memisahkan biaya dan hasil panen per lokasi."
        />
      )}

      {/* Daftar Siklus Tanam */}
      {cycles.length > 0 ? (
      <section
        className="mb-[22px] grid grid-cols-2 gap-4 max-[860px]:grid-cols-1"
        aria-label="Daftar siklus tanam"
      >
        {cycles.map((cycle) => {
          const isHarvested = cycle.status === 'harvested';
          const weight = isHarvested ? cycle.actualKg : cycle.estimatedKg;
          const hpp = weight ? calculateHppPerKg(cycle.totalCostIdr, weight) : null;
          const netProfit = cycle.revenueIdr - cycle.totalCostIdr;

          return (
            <article
              key={cycle.id}
              className={`flex flex-col gap-[14px] rounded-[22px] border-2 px-[22px] py-5 ${
                isHarvested
                  ? 'border-line bg-white'
                  : 'border-[#b7deb9] bg-gradient-to-b from-[#f6fbf6] via-white to-white'
              }`}
            >
              <div className="flex items-start justify-between gap-[10px]">
                <div>
                  <h2 className="mb-[3px] text-[17px] font-black text-ink">{cycle.name}</h2>
                  <small className="text-[12px] font-bold text-muted">{formatDateDmy(cycle.periodNote)}</small>
                </div>
                <div className="flex flex-none items-center gap-1.5">
                  <MethodBadge
                    label={isHarvested ? 'Selesai Panen' : 'Masa Tanam'}
                    tone={isHarvested ? 'green' : 'gold'}
                  />
                  <button
                    type="button"
                    aria-label={`Edit ${cycle.name}`}
                    onClick={() => openEditCycleModal(cycle)}
                    className="grid h-9 w-9 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-brand hover:bg-brand-pale hover:text-brand-dark"
                  >
                    <SquarePen className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${cycle.name}`}
                    onClick={() => setDeleteTarget({ kind: 'cycle', id: cycle.id, name: cycle.name })}
                    className="grid h-9 w-9 place-items-center rounded-[10px] border-[1.5px] border-line bg-[#fbfdfb] text-muted transition hover:border-danger hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {weight && hpp !== null ? (
                <div
                  className={`flex items-center justify-between gap-[10px] rounded-[15px] border-[1.5px] px-[15px] py-[13px] ${
                    isHarvested
                      ? 'border-[#c5e6cb] bg-brand-pale'
                      : 'border-[#f0d78e] bg-gold-soft'
                  }`}
                >
                  <div>
                    <small className="block text-[11px] font-extrabold tracking-[0.4px] text-muted uppercase">
                      {isHarvested ? 'HPP Modal Final (Terkunci)' : 'Estimasi HPP Modal'}
                    </small>
                    <b
                      className={`text-[20px] font-black tabular-nums ${
                        isHarvested ? 'text-brand-dark' : 'text-gold-ink'
                      }`}
                    >
                      {formatIdr(hpp)} / kg
                    </b>
                  </div>
                  <MethodBadge
                    label={`${isHarvested ? 'Panen' : 'Target'} ${weight.toLocaleString('id-ID')} kg`}
                    tone={isHarvested ? 'green' : 'gold'}
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-[10px] rounded-[15px] border-[1.5px] border-line bg-[#f3f6f3] px-[15px] py-[13px]">
                  <div>
                    <small className="block text-[11px] font-extrabold tracking-[0.4px] text-muted uppercase">
                      HPP Modal
                    </small>
                    <b className="text-[15px] font-black text-muted">
                      N/A: Isi target panen untuk estimasi
                    </b>
                  </div>
                  <MethodBadge label="Belum ada target" tone="neutral" />
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 rounded-[14px] border-[1.5px] border-line bg-canvas p-3">
                <div>
                  <small className="block text-[11px] font-bold text-muted">
                    {isHarvested ? 'Total Modal' : 'Modal Sementara'}
                  </small>
                  <b className="mt-0.5 block text-[13px] font-black tabular-nums">
                    {formatIdr(cycle.totalCostIdr)}
                  </b>
                </div>
                <div>
                  <small className="block text-[11px] font-bold text-muted">{cycle.revenueLabel}</small>
                  <b
                    className={`mt-0.5 block text-[13px] font-black tabular-nums ${
                      !isHarvested && cycle.revenueIdr > 0 ? 'text-brand-dark' : 'text-ink'
                    }`}
                  >
                    {formatIdr(cycle.revenueIdr)}
                  </b>
                </div>
                <div>
                  <small className="block text-[11px] font-bold text-muted">
                    {isHarvested ? 'Laba Bersih' : 'Status Lahan'}
                  </small>
                  <b
                    className={`mt-0.5 block text-[13px] font-black tabular-nums ${
                      isHarvested ? 'text-brand-dark' : 'text-gold-ink'
                    }`}
                  >
                    {isHarvested ? formatIdr(netProfit, { signed: true }) : 'Masa Tanam'}
                  </b>
                </div>
              </div>

              <div className={`mt-auto flex flex-wrap gap-2 ${!isHarvested ? 'justify-end' : ''}`}>
                {!isHarvested ? (
                  <>
                    <Link
                      href="/app/pasar-cuaca#harga"
                      className="btn-tactile btn-tactile-outline btn-tactile-sm"
                    >
                      Bandingkan Harga
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setHarvestTarget(cycle);
                        setHvKg(String(cycle.estimatedKg ?? 480));
                        setHvRevenue('');
                      }}
                      className="btn-tactile btn-tactile-primary btn-tactile-sm"
                    >
                      <Flag className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Tutup Panen
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/app/pasar-cuaca#harga"
                      className="btn-tactile btn-tactile-gold btn-tactile-sm"
                    >
                      <Scale className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Cek Tawaran
                      Tengkulak
                    </Link>
                    <Link href="/app/transaksi" className="btn-tactile btn-tactile-outline btn-tactile-sm">
                      Lihat Transaksi
                    </Link>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>
      ) : (
        <EmptyState
          className="mb-[22px]"
          icon={<Wheat className="h-6 w-6" strokeWidth={2.25} />}
          title="Belum ada siklus tanam"
          description="Mulai siklus tanam untuk menghitung otomatis modal produksi per kilogram (HPP) dan target harga jual aman."
        />
      )}
        </>
      )}

      {/* Grafik Perbandingan Antar Siklus */}
      {cycles.length > 0 && (() => {
        const chartCycles = cycles.slice(0, 4);
        const maxCycleAmount = Math.max(
          0,
          ...chartCycles.flatMap((c) => [
            c.totalCostIdr,
            c.revenueIdr,
            c.status === 'harvested' ? Math.max(0, c.revenueIdr - c.totalCostIdr) : 0,
          ])
        );
        const rawMax = maxCycleAmount > 0 ? maxCycleAmount : 3_000_000;
        const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
        const stepVal = Math.max(1, Math.ceil(rawMax / (3 * magnitude)) * magnitude);
        const maxChartVal = stepVal * 3;
        const toBarHeight = (val: number) =>
          val <= 0 ? 0 : Math.max(4, Math.round((val / maxChartVal) * 132));
        const slotWidth = 592 / chartCycles.length;

        return (
          <section
            className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5"
            aria-label="Grafik perbandingan performa siklus tanam"
          >
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
                Perbandingan Performa Antar Siklus Tanam
              </h2>
              <div className="flex flex-wrap gap-[14px] text-[12px] font-extrabold text-muted">
                <span className="inline-flex items-center gap-[6px]">
                  <i className="inline-block h-[11px] w-[11px] rounded-[3px] bg-[#a8c8ac]" aria-hidden="true" /> Modal
                </span>
                <span className="inline-flex items-center gap-[6px]">
                  <i className="inline-block h-[11px] w-[11px] rounded-[3px] bg-brand" aria-hidden="true" /> Pendapatan
                </span>
                <span className="inline-flex items-center gap-[6px]">
                  <i className="inline-block h-[11px] w-[11px] rounded-[3px] bg-gold" aria-hidden="true" /> Laba Bersih (Selesai Panen)
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto pt-2">
              <svg
                viewBox="0 0 680 220"
                className="block h-auto w-full min-w-[520px]"
                role="img"
                aria-label="Grafik batang perbandingan Modal, Pendapatan, dan Laba Bersih siklus panen"
              >
                <path d="M52 176h600M52 132h600M52 88h600M52 44h600" stroke="#e8efe7" strokeWidth="1.5" />
                <text x="44" y="180" textAnchor="end" fontSize="11" fontWeight="700" fill="#657368">
                  0
                </text>
                <text x="44" y="136" textAnchor="end" fontSize="11" fontWeight="700" fill="#657368">
                  {formatAxisAmount(stepVal)}
                </text>
                <text x="44" y="92" textAnchor="end" fontSize="11" fontWeight="700" fill="#657368">
                  {formatAxisAmount(stepVal * 2)}
                </text>
                <text x="44" y="48" textAnchor="end" fontSize="11" fontWeight="700" fill="#657368">
                  {formatAxisAmount(maxChartVal)}
                </text>

                {chartCycles.map((cycle, index) => {
                  const isHarvested = cycle.status === 'harvested';
                  const weight = isHarvested ? cycle.actualKg : cycle.estimatedKg;
                  const hpp = weight ? calculateHppPerKg(cycle.totalCostIdr, weight) : null;
                  const profit = isHarvested
                    ? Math.max(0, cycle.revenueIdr - cycle.totalCostIdr)
                    : 0;
                  const costH = toBarHeight(cycle.totalCostIdr);
                  const revH = toBarHeight(cycle.revenueIdr);
                  const profitH = toBarHeight(profit);
                  const centerX = Math.round(60 + slotWidth * (index + 0.5));
                  const shortName =
                    cycle.name.length > 22 ? `${cycle.name.slice(0, 20)}...` : cycle.name;
                  const subLabel =
                    hpp !== null
                      ? `${isHarvested ? 'HPP' : 'Est.'} ${formatIdr(hpp)}/kg`
                      : 'Belum ada target';
                  const subColor =
                    hpp !== null ? (isHarvested ? '#217a3b' : '#9a6a12') : '#657368';

                  return (
                    <g key={cycle.id}>
                      {costH > 0 && (
                        <rect
                          x={centerX - 54}
                          y={176 - costH}
                          width="32"
                          height={costH}
                          rx="6"
                          fill="#a8c8ac"
                        />
                      )}
                      {revH > 0 && (
                        <rect
                          x={centerX - 16}
                          y={176 - revH}
                          width="32"
                          height={revH}
                          rx="6"
                          fill="#2ea44f"
                          opacity={isHarvested ? 1 : 0.82}
                        />
                      )}
                      {profitH > 0 && (
                        <rect
                          x={centerX + 22}
                          y={176 - profitH}
                          width="32"
                          height={profitH}
                          rx="5"
                          fill="#f5b942"
                        />
                      )}
                      <text x={centerX} y="198" textAnchor="middle" fontSize="12" fontWeight="800" fill="#14251a">
                        {shortName}
                      </text>
                      <text x={centerX} y="213" textAnchor="middle" fontSize="11" fontWeight="700" fill={subColor}>
                        {subLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>
        );
      })()}

      {/* Modal 1: Tambah Lahan */}
      {landModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="landModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLandModalOpen(false);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="landModalTitle" className="m-0 text-[18px] font-black text-ink">
                {editingLand ? 'Edit Data Lahan' : 'Tambah Lahan Baru'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setLandModalOpen(false);
                  setEditingLand(null);
                }}
                aria-label="Tutup modal lahan"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="newLandName" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Nama Lahan
              </label>
              <input
                id="newLandName"
                value={newLandName}
                onChange={(e) => setNewLandName(e.target.value)}
                placeholder="Contoh: Sawah Timur"
                className={INPUT_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="newLandArea" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Luas Lahan
                </label>
                <input
                  id="newLandArea"
                  type="number"
                  step="any"
                  min="0.01"
                  value={newLandArea}
                  onChange={(e) => setNewLandArea(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="newLandUnit" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Satuan Luas
                </label>
                <select
                  id="newLandUnit"
                  value={newLandUnit}
                  onChange={(e) => setNewLandUnit(e.target.value as AreaUnit)}
                  className={INPUT_CLASS}
                >
                  <option value="ha">Hektare (Ha)</option>
                  <option value="sqm">Meter Persegi (m&sup2;)</option>
                  <option value="rante">Rante (400 m&sup2;)</option>
                </select>
              </div>
            </div>

            <p className="mt-[5px] mb-0 text-[12px] font-extrabold text-brand-dark tabular-nums">
              Tersimpan sebagai {convertedSqm.toLocaleString('id-ID')} m&sup2; ({convertedHaText} Ha)
            </p>

            <div className="mt-3 grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="newLandStatus" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Status Kepemilikan
                </label>
                <select
                  id="newLandStatus"
                  value={newLandStatus}
                  onChange={(e) =>
                    setNewLandStatus(e.target.value as 'Milik Sendiri' | 'Sewa Tahunan' | 'Bagi Hasil')
                  }
                  className={INPUT_CLASS}
                >
                  <option value="Milik Sendiri">Milik Sendiri</option>
                  <option value="Sewa Tahunan">Sewa</option>
                  <option value="Bagi Hasil">Bagi Hasil</option>
                </select>
              </div>
              <div>
                <label htmlFor="newLandNote" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Catatan Lokasi (Opsional)
                </label>
                <input
                  id="newLandNote"
                  value={newLandNote}
                  onChange={(e) => setNewLandNote(e.target.value)}
                  placeholder="Dekat saluran irigasi"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => {
                  setLandModalOpen(false);
                  setEditingLand(null);
                }}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button type="button" onClick={handleSaveLand} className="btn-tactile btn-tactile-primary flex-1">
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />{' '}
                {editingLand ? 'Simpan Perubahan Lahan' : 'Simpan Lahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Mulai Siklus Baru */}
      {cycleModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cycleModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCycleModalOpen(false);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="cycleModalTitle" className="m-0 text-[18px] font-black text-ink">
                {editingCycle ? 'Edit Siklus Tanam' : 'Mulai Siklus Tanam Baru'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCycleModalOpen(false);
                  setEditingCycle(null);
                }}
                aria-label="Tutup modal siklus"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <div className="mb-[14px]">
              <span className="mb-[6px] block text-[13px] font-extrabold text-ink">Lahan</span>
              <p className="m-0 flex min-h-12 w-full items-center rounded-[13px] border-2 border-line bg-[#f3f6f3] px-[14px] py-[10px] text-[15px] font-bold text-ink">
                {cyLand}
              </p>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="cyCommodity" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Komoditas
              </label>
              <select
                id="cyCommodity"
                value={cyCommodity}
                onChange={(e) => setCyCommodity(e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="gabah_gkp">Padi / Gabah GKP</option>
                <option value="cabai_merah">Cabai Merah Keriting</option>
                <option value="bawang_merah">Bawang Merah</option>
                <option value="jagung_pipilan">Jagung Pipilan</option>
                <option value="kedelai">Kedelai</option>
              </select>
            </div>

            <div className="mb-[14px]">
              <label htmlFor="cyName" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Nama Siklus Tanam
              </label>
              <input
                id="cyName"
                value={cyName}
                onChange={(e) => setCyName(e.target.value)}
                placeholder="Contoh: Padi IR64 MT 2 2026"
                className={INPUT_CLASS}
              />
            </div>

            <div className="mb-[14px] grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="cyStart" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Tanam
                </label>
                <DateInputDmy
                  id="cyStart"
                  value={cyStart}
                  onChange={setCyStart}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="cyEstDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Perkiraan Panen
                </label>
                <DateInputDmy
                  id="cyEstDate"
                  value={cyEstDate}
                  onChange={setCyEstDate}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="cyEstKg" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Target Berat Panen dalam Kg (Opsional)
              </label>
              <input
                id="cyEstKg"
                type="number"
                min="0"
                value={cyEstKg}
                onChange={(e) => setCyEstKg(e.target.value)}
                placeholder="Kosongkan jika belum tahu (HPP akan tampil N/A)"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            {editingCycle?.status === 'harvested' && (
              <div className="mt-3">
                <label htmlFor="cyActualKg" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Berat Panen Aktual Final (Kg)
                </label>
                <input
                  id="cyActualKg"
                  type="number"
                  min="1"
                  value={cyActualKg}
                  onChange={(e) => setCyActualKg(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            )}

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => {
                  setCycleModalOpen(false);
                  setEditingCycle(null);
                }}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button type="button" onClick={handleSaveCycle} className="btn-tactile btn-tactile-primary flex-1">
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />{' '}
                {editingCycle ? 'Simpan Perubahan Siklus' : 'Mulai Siklus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Tutup & Catat Panen Final */}
      {harvestTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="harvestModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHarvestTarget(null);
          }}
        >
          <div className="sheet-animate w-[min(480px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="harvestModalTitle" className="m-0 text-[18px] font-black text-ink">
                Tutup Siklus &amp; Catat Panen
              </h2>
              <button
                type="button"
                onClick={() => setHarvestTarget(null)}
                aria-label="Tutup modal panen"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <p className="mb-[14px] text-[13px] font-bold text-muted">
              Siklus <b>{harvestTarget.name}</b> (Total biaya produksi tercatat{' '}
              <b className="tabular-nums">{formatIdr(harvestTarget.totalCostIdr)}</b>). Masukkan bobot panen
              aktual untuk mengunci HPP final.
            </p>

            {harvestTarget.totalCostIdr === 0 && (
              <p className="mb-[14px] rounded-[12px] border border-gold-border bg-gold-soft px-3 py-2.5 text-[12px] leading-[1.5] font-bold text-gold-ink">
                Modal siklus ini masih Rp 0 karena belum ada pengeluaran yang ditautkan ke siklus ini. Anda
                bisa menautkan transaksi lama lewat tombol Edit di menu Buku Tani.
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
              <div>
                <label htmlFor="hvDate" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Tanggal Panen Aktual
                </label>
                <DateInputDmy
                  id="hvDate"
                  value={hvDate}
                  onChange={setHvDate}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="hvKg" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                  Total Berat Panen (Kg)
                </label>
                <input
                  id="hvKg"
                  type="number"
                  min="1"
                  value={hvKg}
                  onChange={(e) => setHvKg(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div className="mt-3">
              <label htmlFor="hvRevenue" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                Hasil Penjualan Panen (Rp, Opsional)
              </label>
              <input
                id="hvRevenue"
                type="text"
                inputMode="numeric"
                value={hvRevenue}
                onChange={(e) => setHvRevenue(e.target.value)}
                placeholder="Contoh: 12.000.000 (kosongkan jika sudah dicatat di Buku Tani)"
                className={`${INPUT_CLASS} tabular-nums`}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-[10px] rounded-[14px] border-[1.5px] border-[#b7deb9] bg-brand-pale px-[15px] py-[13px]">
              <div>
                <small className="block text-[11px] font-extrabold text-muted">Pratinjau HPP Modal Final</small>
                <b className="text-[19px] font-black text-brand-dark tabular-nums">
                  {previewHpp !== null ? `${formatIdr(previewHpp)} / kg` : 'N/A'}
                </b>
              </div>
              <MethodBadge
                label={previewSafe !== null ? `Aman (+15%): ${formatIdr(previewSafe)}/kg` : 'Isi berat panen > 0'}
                tone="green"
              />
            </div>

            <div className="mt-[18px] flex gap-[10px]">
              <button
                type="button"
                onClick={() => setHarvestTarget(null)}
                className="btn-tactile btn-tactile-outline"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmHarvest}
                className="btn-tactile btn-tactile-primary flex-1"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Kunci HPP Final
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Konfirmasi Hapus Lahan / Siklus */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delLahanTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="sheet-animate w-[min(460px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="delLahanTitle" className="m-0 text-[18px] font-black text-ink">
                {deleteTarget.kind === 'land' ? 'Hapus Lahan?' : 'Hapus Siklus Tanam?'}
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
              {deleteTarget.kind === 'land'
                ? `Lahan "${deleteTarget.name}" akan diarsipkan (soft delete) dari daftar lahan aktif. Riwayat transaksi di Buku Tani tetap aman.`
                : `Siklus "${deleteTarget.name}" akan dihapus dari daftar siklus. Catatan transaksi terkait tetap tersimpan aman di Buku Tani.`}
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
                <Trash2 className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />{' '}
                {deleteTarget.kind === 'land' ? 'Ya, Hapus Lahan' : 'Ya, Hapus Siklus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
