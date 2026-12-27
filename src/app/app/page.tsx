'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Bell,
  CircleCheck,
  Coins,
  Lightbulb,
  Plus,
  RefreshCw,
  FileText,
  Sprout,
  TrendingDown,
  TrendingUp,
  Umbrella,
  Wallet,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge, TransactionIcon } from '@/components/app/AppIcons';
import { EmptyState } from '@/components/shared/EmptyState';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import {
  evaluateFarmHealth,
  getCashFlowDirection,
  isProfitLossTransaction,
} from '@/lib/accounting/engine';
import {
  calculateHppPerKg,
  calculateSafeSellPrice,
  formatDateDmy,
  formatIdr,
  parseDmyToIso,
} from '@/lib/calculations';
import { getOfflineDb } from '@/lib/offline/db';
import type { AiRecommendationInput, AiRecommendationOutput } from '@/lib/validators/schemas';
import type { WeatherResponsePayload } from '@/lib/weather/bmkg';

const AI_REC_CACHE_KEY = 'ai_recommendation:latest';
const AI_REC_TTL_MS = 6 * 60 * 60 * 1000;

function isAiRecommendationProvider(provider?: string | null): boolean {
  return Boolean(provider?.includes('gemini'));
}

interface CachedAiRecommendation {
  fingerprint: string;
  data: AiRecommendationOutput;
  provider: string;
  cachedAt: number;
}

export default function BerandaPage() {
  const { isOffline, isHydrated, profile, transactions, cycles, debts, assets, setQuickSheetOpen } =
    useSaktiApp();
  const [weather, setWeather] = useState<WeatherResponsePayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [aiRec, setAiRec] = useState<AiRecommendationOutput | null>(null);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiUnavailable, setAiUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    const db = getOfflineDb();
    const cacheKey = `weather:${profile.adm4}`;

    const loadWeather = async () => {
      if (isOffline) {
        if (db) {
          const cached = await db.cache.get(cacheKey);
          if (active && cached?.value) setWeather(cached.value as WeatherResponsePayload);
        }
        if (active) setWeatherLoading(false);
        return;
      }
      try {
        const res = await fetch(`/api/weather?adm4=${encodeURIComponent(profile.adm4)}`);
        if (res.ok) {
          const json = (await res.json()) as { weather?: WeatherResponsePayload };
          if (active && json.weather) {
            setWeather(json.weather);
            if (db) void db.cache.put({ key: cacheKey, value: json.weather, cachedAt: Date.now() });
          }
        }
      } catch {
        if (db) {
          const cached = await db.cache.get(cacheKey);
          if (active && cached?.value) setWeather(cached.value as WeatherResponsePayload);
        }
      } finally {
        if (active) setWeatherLoading(false);
      }
    };

    void loadWeather();
    return () => {
      active = false;
    };
  }, [isOffline, profile.adm4]);

  const totalIncome = transactions
    .filter((t) => isProfitLossTransaction(t) && t.type === 'income')
    .reduce((acc, t) => acc + t.amountIdr, 0);
  const totalExpense = transactions
    .filter((t) => isProfitLossTransaction(t) && t.type === 'expense')
    .reduce((acc, t) => acc + t.amountIdr, 0);
  const netProfit = totalIncome - totalExpense;
  const cashBalance = transactions.reduce((sum, t) => {
    const direction = getCashFlowDirection(t);
    if (direction === 'in') return sum + t.amountIdr;
    if (direction === 'out') return sum - t.amountIdr;
    return sum;
  }, 0);

  const activeCycleCount = cycles.filter((c) => c.status === 'active').length;
  const activeCycleCostIdr = cycles
    .filter((c) => c.status === 'active')
    .reduce((sum, c) => sum + c.totalCostIdr, 0);
  const isMasaTanam = activeCycleCount > 0 && totalIncome === 0;

  const incomeCount = transactions.filter(
    (t) => isProfitLossTransaction(t) && t.type === 'income'
  ).length;
  const expenseCount = transactions.filter(
    (t) => isProfitLossTransaction(t) && t.type === 'expense'
  ).length;

  const urgentDebt = debts.find((d) => d.type === 'payable' && d.totalAmountIdr - d.paidAmountIdr > 0);
  const urgentRemaining = urgentDebt ? urgentDebt.totalAmountIdr - urgentDebt.paidAmountIdr : 0;
  const shortRegency = profile.regency.replace(/^Kab\.\s*/i, '');

  const recommendationInput = useMemo<AiRecommendationInput>(() => {
    const activePayableIdr = debts
      .filter((d) => d.type === 'payable' && d.totalAmountIdr > d.paidAmountIdr)
      .reduce((sum, d) => sum + (d.totalAmountIdr - d.paidAmountIdr), 0);
    const overdueDebtCount = debts.filter(
      (d) => d.type === 'payable' && d.totalAmountIdr > d.paidAmountIdr && d.urgency === 'overdue'
    ).length;
    const receivableIdr = debts
      .filter((d) => d.type === 'receivable' && d.totalAmountIdr > d.paidAmountIdr)
      .reduce((sum, d) => sum + (d.totalAmountIdr - d.paidAmountIdr), 0);
    const totalAssetsIdr = assets.reduce((sum, a) => sum + a.valueIdr, 0);

    const health = evaluateFarmHealth({
      transactions: transactions.map((t) => ({
        type: t.type,
        amountIdr: t.amountIdr,
        transactionDate: t.isoDate ?? parseDmyToIso(t.dateLabel) ?? t.dateLabel,
        categoryCode: t.categoryCode,
        cashFlowEffect: t.cashFlowEffect,
      })),
      activeDebtIdr: activePayableIdr,
      overdueDebtCount,
      receivableIdr,
      cashBalanceIdr: cashBalance,
      activeCycleCostIdr,
      activeCycleCount,
      totalAssetsIdr,
    });

    const expenseByLabel = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const key = tx.description.trim().slice(0, 80) || 'Pengeluaran Lainnya';
      expenseByLabel.set(key, (expenseByLabel.get(key) ?? 0) + tx.amountIdr);
    }
    const topExpenses = [...expenseByLabel.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, amountIdr]) => ({ label, amountIdr }));

    const nextRainSlot = weather?.hourly.find((h) => h.isRain);

    return {
      profile: {
        fullName: profile.fullName,
        commodity: profile.commodity,
        province: profile.province,
        regency: profile.regency,
        villageName: profile.villageName,
      },
      summary: {
        totalIncomeIdr: health.totalIncomeIdr,
        totalExpenseIdr: health.totalExpenseIdr,
        netProfitIdr: health.netProfitIdr,
        expenseRatioPct: health.expenseRatioPct,
        profitStatusLabel: health.profitStatusLabel,
        netCashIdr: health.netCashIdr,
        temporaryCapitalIdr: health.temporaryCapitalIdr,
        activeDaysCount: health.activeDaysCount,
        totalAssetsIdr,
        txCount: transactions.length,
      },
      topExpenses,
      cycles: cycles.slice(0, 6).map((c) => {
        const w = c.status === 'harvested' ? c.actualKg : c.estimatedKg;
        const hpp = w && c.totalCostIdr > 0 ? calculateHppPerKg(c.totalCostIdr, w) : null;
        return {
          name: c.name,
          landName: c.landName,
          status: c.status,
          totalCostIdr: c.totalCostIdr,
          revenueIdr: c.revenueIdr,
          weightKg: w && w > 0 ? w : null,
          hppPerKg: hpp,
          safeSellPrice: hpp ? calculateSafeSellPrice(hpp, 15) : null,
        };
      }),
      debts: debts
        .filter((d) => d.totalAmountIdr > d.paidAmountIdr)
        .slice(0, 8)
        .map((d) => ({
          type: d.type,
          counterparty: d.counterparty,
          remainingIdr: d.totalAmountIdr - d.paidAmountIdr,
          dueDateLabel: formatDateDmy(d.dueDateLabel),
          urgency: d.urgency,
        })),
      weather: weather
        ? {
            condition: weather.currentSummary,
            tempC: weather.currentTempC,
            adviceTitle: weather.adviceTitle,
            adviceBody: weather.adviceBody,
            nextRainLabel: nextRainSlot
              ? `${nextRainSlot.condition} sekitar ${nextRainSlot.timeLabel}`
              : null,
          }
        : null,
    };
  }, [
    activeCycleCostIdr,
    activeCycleCount,
    assets,
    cashBalance,
    cycles,
    debts,
    profile,
    transactions,
    weather,
  ]);

  const recommendationFingerprint = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const cycleSig = recommendationInput.cycles
      .map((c) => `${c.name}:${c.status}:${c.totalCostIdr}:${c.revenueIdr}:${c.weightKg ?? 0}`)
      .join('|');
    const debtSig = recommendationInput.debts
      .map((d) => `${d.type}:${d.remainingIdr}:${d.urgency}`)
      .join('|');
    return [
      todayKey,
      profile.adm4,
      profile.commodity,
      recommendationInput.summary.txCount,
      recommendationInput.summary.totalIncomeIdr,
      recommendationInput.summary.totalExpenseIdr,
      recommendationInput.summary.netCashIdr ?? 0,
      recommendationInput.summary.totalAssetsIdr,
      cycleSig,
      debtSig,
      recommendationInput.weather?.condition ?? 'none',
    ].join('#');
  }, [profile.adm4, profile.commodity, recommendationInput]);

  const fetchAiRecommendation = useCallback(
    async (force: boolean) => {
      const db = getOfflineDb();
      if (!force && db) {
        const cached = await db.cache.get(AI_REC_CACHE_KEY);
        const val = cached?.value as CachedAiRecommendation | undefined;
        if (
          val?.data &&
          isAiRecommendationProvider(val.provider) &&
          (isOffline || (val.fingerprint === recommendationFingerprint && Date.now() - val.cachedAt < AI_REC_TTL_MS))
        ) {
          setAiRec(val.data);
          setAiProvider(val.provider);
          setAiUnavailable(false);
          return;
        }
      }

      if (isOffline) {
        setAiUnavailable(true);
        return;
      }

      setAiLoading(true);
      setAiUnavailable(false);
      try {
        const res = await fetch('/api/ai/recommendation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(recommendationInput),
        });
        if (!res.ok) {
          setAiUnavailable(true);
          return;
        }
        const json = (await res.json()) as {
          data?: AiRecommendationOutput;
          provider?: string;
        };
        if (!json.data || !isAiRecommendationProvider(json.provider)) {
          setAiUnavailable(true);
          return;
        }
        setAiRec(json.data);
        setAiProvider(json.provider ?? 'ai');
        setAiUnavailable(false);
        if (db) {
          void db.cache.put({
            key: AI_REC_CACHE_KEY,
            value: {
              fingerprint: recommendationFingerprint,
              data: json.data,
              provider: json.provider ?? 'ai',
              cachedAt: Date.now(),
            } satisfies CachedAiRecommendation,
            cachedAt: Date.now(),
          });
        }
      } catch {
        setAiUnavailable(true);
      } finally {
        setAiLoading(false);
      }
    },
    [isOffline, recommendationFingerprint, recommendationInput]
  );

  useEffect(() => {
    if (!isHydrated || weatherLoading) return;
    const timer = window.setTimeout(() => {
      void fetchAiRecommendation(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchAiRecommendation, isHydrated, weatherLoading]);

  if (!isHydrated) {
    return (
      <div aria-busy="true" aria-label="Memuat ringkasan beranda">
        <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>

        <div className="mb-5 rounded-3xl bg-brand-deep/90 px-[30px] py-[26px] max-[760px]:p-5">
          <Skeleton className="mb-3 h-6 w-48 rounded-full bg-white/15" />
          <Skeleton className="mb-3 h-7 w-72 bg-white/20" />
          <Skeleton className="mb-4 h-16 w-full max-w-[540px] rounded-[15px] bg-white/15" />
          <div className="flex flex-wrap gap-3">
            <Skeleton className="h-12 w-40 rounded-[14px] bg-white/20" />
            <Skeleton className="h-12 w-48 rounded-[14px] bg-white/15" />
          </div>
        </div>

        <div className="mb-5 grid grid-cols-4 gap-[14px] max-[980px]:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
              <div className="mb-3 flex items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-[34px] w-[34px] rounded-[11px]" />
              </div>
              <Skeleton className="mb-2 h-7 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          ))}
        </div>

        <div className="mb-[18px] grid grid-cols-2 gap-[18px] max-[980px]:grid-cols-1">
          {[0, 1].map((idx) => (
            <div key={idx} className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
              <div className="mb-4 flex items-center justify-between">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-20" />
              </div>
              <Skeleton className="mb-3 h-20 w-full rounded-2xl" />
              <Skeleton className="h-12 w-full rounded-[13px]" />
            </div>
          ))}
        </div>

        <div className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <div className="mb-4 flex items-center justify-between">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="space-y-3">
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Page Header */}
      <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Ringkasan Usaha
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Halo, {profile.fullName}
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            {profile.villageName}, {shortRegency} | Komoditas: {profile.commodity}
          </p>
        </div>

      </div>

      {/* Banner Sapaan Maskot */}
      <section
        className="relative mb-5 grid grid-cols-[1fr_300px] items-stretch gap-5 overflow-hidden rounded-3xl bg-brand-deep px-[30px] py-[26px] text-white max-[900px]:grid-cols-[1fr_240px] max-[760px]:grid-cols-1 max-[760px]:p-5"
        aria-label="Sapaan Sakti"
      >
        <svg
          className="pointer-events-none absolute inset-0 z-0 h-full w-full"
          viewBox="0 0 900 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M260 260C440 255 560 175 720 170c75-2 130-15 180-28v118H260z" fill="#258346" />
        </svg>

        <div className="relative z-[2] self-center">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-[7px] rounded-full border border-white/[0.18] bg-white/[0.12] px-[11px] py-[5px] text-[11px] font-black tracking-[0.5px] text-[#f5c85d] uppercase">
              <Lightbulb className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Rekomendasi Sakti Hari Ini
            </span>
            {!isOffline && (
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void fetchAiRecommendation(true)}
                aria-label="Perbarui analisa AI hari ini"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.2] bg-white/[0.08] px-2.5 py-[4px] text-[11px] font-extrabold text-[#dcf2e0] transition hover:bg-white/[0.16] disabled:opacity-65"
              >
                {aiLoading ? (
                  <ButtonSpinner className="h-3 w-3" />
                ) : (
                  <RefreshCw className="h-3 w-3" strokeWidth={2.25} aria-hidden="true" />
                )}
                <span>{aiLoading ? 'Menganalisa...' : 'Perbarui'}</span>
              </button>
            )}
            {aiProvider && aiProvider.includes('gemini') && !aiLoading && (
              <span className="text-[11px] font-bold text-[#bfe6c7]">Analisa AI Aktif</span>
            )}
          </div>

          {aiLoading && !aiRec ? (
            <div className="mt-3 space-y-2.5">
              <Skeleton className="h-7 w-72 max-w-full bg-white/20" />
              <Skeleton className="h-24 w-full max-w-[560px] rounded-[15px] bg-white/15" />
            </div>
          ) : aiRec ? (
            <>
              <h2 className="mt-3 mb-2 text-[clamp(20px,2.3vw,26px)] leading-[1.2] font-black tracking-[-0.6px]">
                {aiRec.headline}
              </h2>
              <div className="m-0 max-w-[570px] rounded-[15px] border border-white/[0.18] bg-white/[0.12] px-[15px] py-3 text-[13.5px] leading-[1.58] font-bold text-[#eef7ef]">
                <p className="m-0">{aiRec.summary}</p>
                <ul className="mt-2 mb-0 list-disc space-y-1 pl-4 text-[12.5px] font-bold text-[#f9f4df]">
                  {aiRec.focusPoints.map((point, idx) => (
                    <li key={idx}>{point}</li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="mt-3 max-w-[570px] rounded-[15px] border border-white/[0.18] bg-white/[0.12] px-[15px] py-3 text-[13.5px] leading-[1.58] font-bold text-[#eef7ef]">
              <p className="m-0">
                {aiUnavailable
                  ? 'Rekomendasi AI belum tersedia. Coba perbarui analisa.'
                  : 'Menyiapkan rekomendasi AI...'}
              </p>
            </div>
          )}

          <div className="mt-[18px] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setQuickSheetOpen(true)}
              className="btn-tactile btn-tactile-gold"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Catat Transaksi
            </button>
            <Link
              href="/app/laporan"
              className="btn-tactile border-[1.5px] border-white/[0.28] bg-white/[0.12] text-white hover:-translate-y-0.5 hover:border-white/45 hover:bg-white/20"
            >
              <FileText className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />{' '}
              Cek Laporan Usaha
            </Link>
          </div>
        </div>

        <div className="relative z-[1] min-h-[205px] self-stretch max-[760px]:hidden" aria-hidden="true">
          <Image
            src="/images/sakti-recomendation.webp"
            alt=""
            width={320}
            height={370}
            preload
            fetchPriority="high"
            className="pointer-events-none absolute top-[35px] -right-4 h-auto w-[320px] max-w-none -scale-x-100 object-contain object-top drop-shadow-[0_14px_18px_rgba(6,35,17,0.26)] max-[900px]:top-[40px] max-[900px]:-right-5 max-[900px]:w-[275px]"
          />
        </div>
      </section>

      {/* 4 KPI Utama */}
      <section
        className="mb-5 grid grid-cols-4 gap-[14px] max-[980px]:grid-cols-2"
        aria-label="Ringkasan kas dan laba rugi"
      >
        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <div className="mb-[10px] flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold text-muted">Saldo Kas Usaha</span>
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-[#f4f6f4] text-muted">
              <Wallet className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
          </div>
          <div className="text-[22px] font-black tracking-[-0.6px] text-ink tabular-nums max-[760px]:text-[19px]">
            {formatIdr(cashBalance)}
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-[12px] font-bold text-muted">
            <CircleCheck className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />Kas nyata, termasuk pembiayaan
          </div>
        </div>

        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <div className="mb-[10px] flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold text-muted">Pendapatan Usaha</span>
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-brand-pale text-brand-dark">
              <TrendingUp className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
          </div>
          <div className="text-[22px] font-black tracking-[-0.6px] text-ink tabular-nums max-[760px]:text-[19px]">
            {formatIdr(totalIncome)}
          </div>
          <div className="mt-1 text-[12px] font-bold text-muted">{incomeCount} transaksi pendapatan</div>
        </div>

        <div className="rounded-[18px] border-2 border-line bg-white px-[18px] py-4">
          <div className="mb-[10px] flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold text-muted">Biaya Usaha</span>
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[11px] bg-danger-soft text-danger">
              <TrendingDown className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
          </div>
          <div className="text-[22px] font-black tracking-[-0.6px] text-ink tabular-nums max-[760px]:text-[19px]">
            {formatIdr(totalExpense)}
          </div>
          <div className="mt-1 text-[12px] font-bold text-muted">{expenseCount} transaksi biaya</div>
        </div>

        <div className={`rounded-[18px] border-2 px-[18px] py-4 ${isMasaTanam ? 'border-gold-border bg-gradient-to-br from-gold-soft to-white' : netProfit > 0 ? 'border-[#b7deb9] bg-gradient-to-br from-[#f3faf4] to-white' : netProfit < 0 ? 'border-[#f4bcbc] bg-gradient-to-br from-[#fff5f5] to-white' : 'border-line bg-white'}`}>
          <div className="mb-[10px] flex items-center justify-between gap-2">
            <span className="text-[12px] font-extrabold text-muted">
              {isMasaTanam ? 'Status Usaha' : 'Laba Bersih Usaha'}
            </span>
            <span className={`grid h-[34px] w-[34px] place-items-center rounded-[11px] ${isMasaTanam ? 'bg-gold-soft text-gold-ink' : netProfit > 0 ? 'bg-brand-pale text-brand-dark' : netProfit < 0 ? 'bg-[#fdecec] text-[#b42318]' : 'bg-gold-soft text-gold-ink'}`}>
              <Coins className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
            </span>
          </div>
          <div className={`text-[22px] font-black tracking-[-0.6px] tabular-nums max-[760px]:text-[19px] ${isMasaTanam ? 'text-gold-ink' : netProfit > 0 ? 'text-brand-dark' : netProfit < 0 ? 'text-[#b42318]' : 'text-ink'}`}>
            {isMasaTanam ? formatIdr(activeCycleCostIdr) : formatIdr(netProfit, { signed: true })}
          </div>
          <div className={`mt-1 text-[12px] font-bold ${isMasaTanam ? 'text-gold-ink' : netProfit > 0 ? 'text-brand-dark' : netProfit < 0 ? 'text-[#b42318]' : 'text-muted'}`}>
            {isMasaTanam
              ? 'Modal sementara · Masa Tanam'
              : `Margin ${totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1).replace('.', ',') : netProfit < 0 ? '-' + ((Math.abs(netProfit) / totalExpense) * 100).toFixed(1).replace('.', ',') : '0'}%`}
          </div>
        </div>
      </section>

      {/* Pengingat Prioritas Kasbon */}
      {urgentDebt && (
        <section
          className="mb-[18px] flex items-center justify-between gap-[14px] rounded-[18px] border-2 border-gold-border bg-gold-soft px-[18px] py-4 max-[760px]:flex-col max-[760px]:items-start"
          aria-label="Pengingat kasbon jatuh tempo"
        >
          <div className="flex items-start gap-[13px]">
            <span className="grid h-[42px] w-[42px] flex-none place-items-center rounded-[13px] border-[1.5px] border-[#f0d48a] bg-white text-gold-ink">
              <Bell className="h-[18px] w-[18px]" strokeWidth={2.25} aria-hidden="true" />
            </span>
            <div>
              <h3 className="mb-[3px] text-[15px] font-black text-ink">
                Kasbon Belum Lunas ({urgentDebt.dueBadgeText})
              </h3>
              <p className="m-0 text-[13px] leading-[1.45] font-bold text-[#635430]">
                Tagihan di <b>{urgentDebt.counterparty}</b> sisa{' '}
                <b className="tabular-nums">{formatIdr(urgentRemaining)}</b> (jatuh tempo{' '}
                {formatDateDmy(urgentDebt.dueDateLabel)}).
              </p>
            </div>
          </div>
          <Link
            href="/app/kasbon"
            className="btn-tactile btn-tactile-gold btn-tactile-sm max-[760px]:w-full"
          >
            Catat Bayar / Cicil <ArrowRight className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Cuaca Hari Ini & Modal per Kg Sejajar Horizontal */}
      <div className="mb-[18px] grid grid-cols-2 items-stretch gap-[18px] max-[980px]:grid-cols-1">
        <section className="flex flex-col rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <div className="mb-[14px] flex items-center justify-between gap-3">
            <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">Cuaca Desa Hari Ini</h2>
            <Link
              href="/app/pasar-cuaca"
              className="inline-flex items-center gap-[5px] text-[13px] font-extrabold text-brand-dark hover:underline"
            >
              Detail 3 Hari <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            </Link>
          </div>

          {weatherLoading && !weather ? (
            <div className="space-y-3" aria-busy="true">
              <div className="flex items-center gap-[14px] rounded-2xl border-[1.5px] border-[#dcebdc] bg-[#f3f8f1] p-[14px]">
                <Skeleton className="h-[54px] w-[54px] flex-none rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-3.5 w-48" />
                </div>
              </div>
              <Skeleton className="h-14 w-full rounded-[13px]" />
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center gap-[14px] rounded-2xl border-[1.5px] border-[#dcebdc] bg-[#f3f8f1] p-[14px]">
                <svg className="h-[54px] w-[54px] flex-none" viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="43" cy="22" r="8" fill="#fff8e1" stroke="#f5c85d" strokeWidth="2.5" />
                  <path
                    d="M43 7v2.8M55.2 22H58M51.6 13.4l1.7-1.7M34.4 13.4l-1.7-1.7M51.6 30.6l1.7 1.7"
                    stroke="#f5c85d"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M16 42h25a7 7 0 1 0-3.7-12.9A10.5 10.5 0 1 0 16.6 28 7 7 0 0 0 16 42z"
                    fill="#eaf7ee"
                    stroke="#2ea44f"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M18 47c2.2 3 2.7 4.4 2.7 5.8a2.7 2.7 0 0 1-5.4 0c0-1.4.5-2.8 2.7-5.8zM28.5 48.5c2.3 3.2 2.8 4.8 2.8 6.3a2.8 2.8 0 0 1-5.6 0c0-1.5.5-3.1 2.8-6.3zM39 47c2.2 3 2.7 4.4 2.7 5.8a2.7 2.7 0 0 1-5.4 0c0-1.4.5-2.8 2.7-5.8z"
                    fill="#4da3ee"
                  />
                </svg>
                <div>
                  <div className="text-[24px] leading-none font-black tabular-nums">
                    {weather ? `${weather.currentTempC}°C` : '-'}
                  </div>
                  <small className="mt-[3px] block text-[12px] font-bold text-muted">
                    {weather?.currentSummary ?? `Data cuaca ${profile.villageName} belum tersedia`}
                  </small>
                </div>
              </div>

              <div className="rounded-[13px] border-[1.5px] border-info-border bg-info-soft px-[14px] py-3 text-[13px] leading-[1.5] font-bold text-[#0c4a6e]">
                <Umbrella className="mr-1.5 inline h-4 w-4 align-text-bottom" strokeWidth={2.25} aria-hidden="true" />
                <b>Saran Aksi:</b>{' '}
                {weather?.adviceTitle ?? 'Pantau prakiraan cuaca BMKG sebelum menjadwalkan semprot atau panen.'}
              </div>
            </>
          )}

          <div className="mt-auto pt-3 text-[11px] font-bold text-muted">
            Sumber data: BMKG, {profile.villageName} ({profile.adm4})
          </div>
        </section>

        <section className="flex flex-col rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
          <div className="mb-[14px] flex items-center justify-between gap-3">
            <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
              Modal per Kg (Siklus Tanam)
            </h2>
            <Link
              href="/app/lahan"
              className="inline-flex items-center gap-[5px] text-[13px] font-extrabold text-brand-dark hover:underline"
            >
              Kelola <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
            </Link>
          </div>

          {cycles.length > 0 ? (
            <div className="grid gap-[10px]">
              {cycles.slice(0, 2).map((cycle) => {
                const weight = cycle.status === 'harvested' ? cycle.actualKg : cycle.estimatedKg;
                const hpp = weight ? calculateHppPerKg(cycle.totalCostIdr, weight) : null;
                return (
                  <div
                    key={cycle.id}
                    className="rounded-[15px] border-[1.5px] border-line bg-[#fbfdfb] p-[14px]"
                  >
                    <div className="mb-[6px] flex items-center justify-between gap-2">
                      <b className="text-[14px] font-black text-ink">{cycle.name}</b>
                      <MethodBadge
                        label={cycle.status === 'harvested' ? 'Selesai Panen' : 'Estimasi HPP'}
                        tone={cycle.status === 'harvested' ? 'green' : 'gold'}
                      />
                    </div>
                    <div className="flex justify-between gap-2 text-[12px] font-bold text-muted">
                      <span>
                        {cycle.landName} ({cycle.status === 'harvested' ? '' : 'Est. '}
                        {weight ? `${weight.toLocaleString('id-ID')} kg` : 'belum ada target'})
                      </span>
                      <strong className="text-ink tabular-nums">
                        {hpp !== null
                          ? `${cycle.status === 'harvested' ? 'HPP ' : '~'}${formatIdr(hpp)}/kg`
                          : 'HPP N/A'}
                      </strong>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState
              compact
              className="flex-1"
              icon={<Sprout className="h-5 w-5" strokeWidth={2.25} />}
              title="Belum ada siklus tanam aktif"
              description="Tambahkan lahan dan mulai siklus tanam untuk memantau modal per kg."
            />
          )}
        </section>
      </div>

      {/* Tabel Catatan Terakhir */}
      <section
        className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5"
        aria-label="Tabel catatan transaksi terakhir"
      >
        <div className="mb-[14px] flex items-center justify-between gap-3">
          <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
            Catatan Terakhir (Buku Tani)
          </h2>
          <Link
            href="/app/transaksi"
            className="inline-flex items-center gap-[5px] text-[13px] font-extrabold text-brand-dark hover:underline"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>

        {transactions.length > 0 ? (
          <div className="mt-1 w-full overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse">
              <thead>
                <tr className="bg-[#f6f9f6] text-left text-[11px] font-black tracking-[0.6px] text-muted uppercase">
                  <th className="rounded-l-[10px] border-b-[1.5px] border-line px-3 py-[10px]">Transaksi</th>
                  <th className="border-b-[1.5px] border-line px-3 py-[10px]">Tanggal</th>
                  <th className="border-b-[1.5px] border-line px-3 py-[10px]">Lahan / Kategori</th>
                  <th className="border-b-[1.5px] border-line px-3 py-[10px]">Metode</th>
                  <th className="rounded-r-[10px] border-b-[1.5px] border-line px-3 py-[10px] text-right">
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 4).map((tx, idx, arr) => (
                  <tr key={tx.id} className="hover:bg-[#fbfdfb]">
                    <td
                      className={`px-3 py-[13px] text-[13.5px] font-bold text-ink ${
                        idx < arr.length - 1 ? 'border-b border-[#edf2ec]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-[11px]">
                        <span
                          className={`grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] ${
                            tx.type === 'income'
                              ? 'bg-brand-pale text-brand-dark'
                              : 'bg-[#f3f6f3] text-ink'
                          }`}
                        >
                          <TransactionIcon iconKey={tx.iconKey} />
                        </span>
                        <b className="text-[14px] font-extrabold text-ink">{tx.description}</b>
                      </div>
                    </td>
                    <td
                      className={`px-3 py-[13px] text-[13px] font-bold whitespace-nowrap text-muted tabular-nums ${
                        idx < arr.length - 1 ? 'border-b border-[#edf2ec]' : ''
                      }`}
                    >
                      {formatDateDmy(tx.dateLabel)}
                    </td>
                    <td
                      className={`px-3 py-[13px] text-[13px] font-bold whitespace-nowrap text-muted ${
                        idx < arr.length - 1 ? 'border-b border-[#edf2ec]' : ''
                      }`}
                    >
                      {tx.landName}
                    </td>
                    <td
                      className={`px-3 py-[13px] ${
                        idx < arr.length - 1 ? 'border-b border-[#edf2ec]' : ''
                      }`}
                    >
                      <MethodBadge label={tx.methodLabel} tone={tx.methodTone} />
                    </td>
                    <td
                      className={`px-3 py-[13px] text-right text-[14px] font-black whitespace-nowrap tabular-nums ${
                        tx.type === 'income' ? 'text-brand-dark' : 'text-ink'
                      } ${idx < arr.length - 1 ? 'border-b border-[#edf2ec]' : ''}`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatIdr(tx.amountIdr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            compact
            icon={<Coins className="h-5 w-5" strokeWidth={2.25} />}
            title="Belum ada transaksi tercatat"
            description="Catat pembelian pupuk, bibit, upah, atau penjualan panen pertama Anda lewat tombol Catat Transaksi."
          />
        )}
      </section>
    </div>
  );
}
