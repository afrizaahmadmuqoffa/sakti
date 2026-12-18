'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Check,
  CircleCheck,
  CircleX,
  CloudSun,
  Handshake,
  History,
  Pen,
  RefreshCw,
  Scale,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useSaktiApp } from '@/components/app/SaktiAppProvider';
import { MethodBadge } from '@/components/app/AppIcons';
import { ButtonSpinner, Skeleton } from '@/components/shared/Skeleton';
import {
  calculateSafeSellPrice,
  evaluateMiddlemanOffer,
  formatDateDmy,
  formatIdr,
  type OfferEvaluationResult,
} from '@/lib/calculations';
import { COMMODITY_PRICES } from '@/lib/demo-data';
import { getOfflineDb } from '@/lib/offline/db';
import type { WeatherResponsePayload } from '@/lib/weather/bmkg';
import type { CommodityPriceItemDto } from '@/lib/prices/hybrid';
import type { AiWeatherAdviceOutput } from '@/lib/validators/schemas';

type TabKey = 'cuaca' | 'harga';
type CalcCycleKey = string; // 'manual' or cycle.id

const WEATHER_ADVICE_CACHE_PREFIX = 'weather_advice:';
const WEATHER_ADVICE_TTL_MS = 3 * 60 * 60 * 1000;

function isAiWeatherProvider(provider?: string | null): boolean {
  return Boolean(provider?.includes('gemini'));
}

interface CachedWeatherAdvice {
  data: AiWeatherAdviceOutput;
  provider: string;
  fingerprint: string;
  cachedAt: number;
}

function buildWeatherAdviceFingerprint(
  weather: WeatherResponsePayload,
  commodity: string
): string {
  const hourly = weather.hourly
    .slice(0, 5)
    .map((s) => `${s.timeLabel}:${s.tempC}:${s.humidityPct}:${s.condition}:${s.isRain ? 1 : 0}`)
    .join('|');
  const daily = weather.daily
    .slice(0, 3)
    .map((d) => `${d.dayLabel}:${d.summary}:${d.tempRange}`)
    .join('|');
  return [
    weather.adm4,
    commodity,
    weather.fetchedAt.slice(0, 10),
    weather.currentTempC,
    weather.currentSummary,
    hourly,
    daily,
  ].join('#');
}

const INPUT_CLASS =
  'min-h-12 w-full rounded-[13px] border-2 border-line bg-[#fbfdfb] px-[14px] py-[10px] text-[15px] font-bold text-ink focus:border-brand focus:bg-white focus:shadow-[0_0_0_3px_rgba(46,164,79,0.15)] focus:outline-none';

function subscribeHash(callback: () => void) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getHashSnapshot(): string {
  return window.location.hash;
}

function findReferenceMarketPrice(
  label: string,
  priceRows: CommodityPriceItemDto[] | null
): number | null {
  if (!priceRows || priceRows.length === 0) return null;
  const lower = label.toLowerCase();
  const code = lower.includes('cabai rawit')
    ? 'cabai_rawit'
    : lower.includes('cabai')
      ? 'cabai_merah'
      : lower.includes('bawang')
        ? 'bawang_merah'
        : lower.includes('jagung')
          ? 'jagung_pipilan'
          : lower.includes('kedelai')
            ? 'kedelai'
            : lower.includes('gkg')
              ? 'gabah_gkg'
              : lower.includes('beras')
                ? 'beras_medium'
                : lower.includes('padi') || lower.includes('gabah') || lower.includes('gkp')
                  ? 'gabah_gkp'
                  : null;
  if (!code) return null;
  return priceRows.find((p) => p.commodityCode === code)?.pricePerKgIdr ?? null;
}

export default function PasarCuacaPage() {
  const { isOffline, profile, cycles, showToast } = useSaktiApp();
  const urlHash = useSyncExternalStore(subscribeHash, getHashSnapshot, () => '');
  const [tabOverride, setTabOverride] = useState<TabKey | null>(null);
  const activeTab: TabKey = tabOverride ?? (urlHash === '#harga' ? 'harga' : 'cuaca');

  // Live API + Dexie cached weather & commodity prices
  const [weatherData, setWeatherData] = useState<WeatherResponsePayload | null>(null);
  const [priceRows, setPriceRows] = useState<CommodityPriceItemDto[] | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [pricesLoading, setPricesLoading] = useState(true);
  const [refreshingPrices, setRefreshingPrices] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<AiWeatherAdviceOutput | null>(null);
  const [aiAdviceLoading, setAiAdviceLoading] = useState(true);

  const defaultMarketFromApi =
    findReferenceMarketPrice(profile.commodity, priceRows) ??
    priceRows?.[0]?.pricePerKgIdr ??
    null;

  const eligibleCycles = cycles
    .map((c) => {
      const kg = c.status === 'harvested' ? c.actualKg : c.estimatedKg;
      if (!kg || kg <= 0 || c.totalCostIdr <= 0) return null;
      const hpp = Math.ceil(c.totalCostIdr / kg);
      const market =
        findReferenceMarketPrice(c.name, priceRows) ??
        defaultMarketFromApi ??
        Math.round(hpp * 1.3);
      return {
        id: c.id,
        label: `${c.name} (HPP ${formatIdr(hpp)}/kg, ${kg.toLocaleString('id-ID')} kg)`,
        hpp,
        kg,
        market,
        presets: [
          Math.max(100, Math.round(hpp * 0.9)),
          Math.round(hpp * 1.08),
          Math.round(hpp * 1.25),
        ],
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Calculator state
  const [cycleKey, setCycleKey] = useState<CalcCycleKey>('manual');
  const [manualHpp, setManualHpp] = useState('5000');
  const [manualKg, setManualKg] = useState('800');
  const [manualMarketOverride, setManualMarketOverride] = useState<string | null>(null);
  const [marginPct, setMarginPct] = useState(15);
  const [offerVal, setOfferVal] = useState('6000');
  const [verdict, setVerdict] = useState<OfferEvaluationResult | null>(null);

  const manualMarket =
    manualMarketOverride ?? (defaultMarketFromApi ? String(defaultMarketFromApi) : '6500');

  useEffect(() => {
    let active = true;
    const db = getOfflineDb();

    const loadMarketAndWeather = async () => {
      const weatherCacheKey = `weather:${profile.adm4}`;
      const priceCacheKey = `prices:${profile.province}`;

      if (isOffline) {
        if (db) {
          const [cachedW, cachedP] = await Promise.all([
            db.cache.get(weatherCacheKey),
            db.cache.get(priceCacheKey),
          ]);
          if (active && cachedW?.value) setWeatherData(cachedW.value as WeatherResponsePayload);
          if (active && cachedP?.value) setPriceRows(cachedP.value as CommodityPriceItemDto[]);
        }
        if (active) {
          setWeatherLoading(false);
          setPricesLoading(false);
        }
        return;
      }

      try {
        const [wRes, pRes] = await Promise.all([
          fetch(`/api/weather?adm4=${encodeURIComponent(profile.adm4)}`),
          fetch(`/api/prices?province=${encodeURIComponent(profile.province)}`),
        ]);
        if (wRes.ok) {
          const wJson = (await wRes.json()) as { weather?: WeatherResponsePayload };
          if (active && wJson.weather) {
            setWeatherData(wJson.weather);
            if (db) {
              void db.cache.put({ key: weatherCacheKey, value: wJson.weather, cachedAt: Date.now() });
            }
          }
        }
        if (pRes.ok) {
          const pJson = (await pRes.json()) as { prices?: CommodityPriceItemDto[] };
          if (active && Array.isArray(pJson.prices)) {
            setPriceRows(pJson.prices);
            if (db) {
              void db.cache.put({ key: priceCacheKey, value: pJson.prices, cachedAt: Date.now() });
            }
          }
        }
      } catch {
        if (db) {
          const [cachedW, cachedP] = await Promise.all([
            db.cache.get(weatherCacheKey),
            db.cache.get(priceCacheKey),
          ]);
          if (active && cachedW?.value) setWeatherData(cachedW.value as WeatherResponsePayload);
          if (active && cachedP?.value) setPriceRows(cachedP.value as CommodityPriceItemDto[]);
        }
      } finally {
        if (active) {
          setWeatherLoading(false);
          setPricesLoading(false);
        }
      }
    };

    void loadMarketAndWeather();
    return () => {
      active = false;
    };
  }, [isOffline, profile.adm4, profile.province]);

  useEffect(() => {
    let active = true;
    if (!weatherData) return;
    const db = getOfflineDb();
    const cacheKey = `${WEATHER_ADVICE_CACHE_PREFIX}${profile.adm4}`;
    const fingerprint = buildWeatherAdviceFingerprint(weatherData, profile.commodity);

    const loadWeatherAdvice = async () => {
      let cachedAdvice: CachedWeatherAdvice | null = null;
      if (db) {
        const cached = await db.cache.get(cacheKey);
        if (cached?.value) cachedAdvice = cached.value as CachedWeatherAdvice;
      }
      if (!active) return;

      const cachedAiAdvice =
        cachedAdvice?.data && isAiWeatherProvider(cachedAdvice.provider)
          ? cachedAdvice
          : null;

      if (isOffline) {
        setAiAdvice(cachedAiAdvice?.data ?? null);
        setAiAdviceLoading(false);
        return;
      }

      if (
        cachedAiAdvice?.data &&
        cachedAiAdvice.fingerprint === fingerprint &&
        Date.now() - cachedAiAdvice.cachedAt < WEATHER_ADVICE_TTL_MS
      ) {
        setAiAdvice(cachedAiAdvice.data);
        setAiAdviceLoading(false);
        return;
      }

      setAiAdvice(null);
      if (weatherData.isCachedFallback) {
        setAiAdviceLoading(false);
        return;
      }

      setAiAdviceLoading(true);
      try {
        const res = await fetch('/api/ai/weather-advice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            adm4: profile.adm4,
            commodity: profile.commodity,
            villageName: profile.villageName,
            regency: profile.regency,
          }),
        });
        if (!active) return;
        if (!res.ok) {
          setAiAdviceLoading(false);
          return;
        }
        const json = (await res.json()) as {
          data?: AiWeatherAdviceOutput;
          provider?: string;
        };
        if (!json.data || !isAiWeatherProvider(json.provider)) {
          setAiAdvice(null);
          setAiAdviceLoading(false);
          return;
        }
        setAiAdvice(json.data);
        setAiAdviceLoading(false);
        if (db) {
          const cachedAt = Date.now();
          void db.cache.put({
            key: cacheKey,
            value: {
              data: json.data,
              provider: json.provider ?? 'ai',
              fingerprint,
              cachedAt,
            } satisfies CachedWeatherAdvice,
            cachedAt,
          });
        }
      } catch {
        if (active) {
          setAiAdvice(null);
          setAiAdviceLoading(false);
        }
      }
    };

    void loadWeatherAdvice();
    return () => {
      active = false;
    };
  }, [
    isOffline,
    profile.adm4,
    profile.commodity,
    profile.regency,
    profile.villageName,
    weatherData,
  ]);

  useEffect(() => {
    if (!verdict) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVerdict(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [verdict]);

  const selectedCyclePreset = eligibleCycles.find((c) => c.id === cycleKey);
  const activeData = selectedCyclePreset
    ? {
        hpp: selectedCyclePreset.hpp,
        kg: selectedCyclePreset.kg,
        market: selectedCyclePreset.market,
        presets: selectedCyclePreset.presets,
      }
    : {
        hpp: Math.max(1, Number(manualHpp) || 0),
        kg: Math.max(1, Number(manualKg) || 0),
        market: Math.max(1, Number(manualMarket) || 0),
        presets: [
          Math.max(100, Math.round((Number(manualHpp) || 5000) * 0.9)),
          Math.round((Number(manualHpp) || 5000) * 1.07),
          Math.round((Number(manualMarket) || 6500) * 0.96),
        ],
      };

  const safePrice = calculateSafeSellPrice(activeData.hpp, marginPct);

  const handleCycleChange = (next: CalcCycleKey) => {
    setCycleKey(next);
    const target = eligibleCycles.find((c) => c.id === next);
    const nextPresets = target
      ? target.presets
      : [
          Math.max(100, Math.round((Number(manualHpp) || 5000) * 0.9)),
          Math.round((Number(manualHpp) || 5000) * 1.07),
          Math.round((Number(manualMarket) || 6500) * 0.96),
        ];
    setOfferVal(String(nextPresets[2]));
  };

  const handleEvaluate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const offer = Math.max(0, Number(offerVal) || 0);
    if (offer <= 0) {
      showToast('Masukkan harga tawaran tengkulak lebih besar dari Rp 0.', 'error');
      return;
    }
    setVerdict(
      evaluateMiddlemanOffer({
        offer,
        hpp: activeData.hpp,
        kg: activeData.kg,
        market: activeData.market,
        marginPercent: marginPct,
      })
    );
  };

  const handleRefreshPrices = async () => {
    if (isOffline) {
      showToast('Sedang offline; tidak bisa mengambil harga terbaru dari server.', 'error');
      return;
    }
    setRefreshingPrices(true);
    try {
      const res = await fetch(
        `/api/prices?province=${encodeURIComponent(profile.province)}&refresh=1`
      );
      if (!res.ok) throw new Error('Gagal memuat');
      const pJson = (await res.json()) as { prices?: CommodityPriceItemDto[] };
      if (Array.isArray(pJson.prices)) {
        setPriceRows(pJson.prices);
        const db = getOfflineDb();
        if (db) {
          void db.cache.put({
            key: `prices:${profile.province}`,
            value: pJson.prices,
            cachedAt: Date.now(),
          });
        }
        const isLive = pJson.prices.some((p) => !p.isFallbackData);
        showToast(
          isLive
            ? `Harga komoditas ${profile.province} diperbarui dari Panel Harga Bapanas.`
            : `Memakai data referensi daerah karena Panel Harga Bapanas sedang tidak merespons.`
        );
      }
    } catch {
      showToast('Gagal memperbarui harga komoditas saat ini.', 'error');
    } finally {
      setRefreshingPrices(false);
    }
  };

  const verdictStyle =
    verdict?.kind === 'loss'
      ? 'border-danger-border bg-danger-soft text-danger'
      : verdict?.kind === 'thin'
        ? 'border-gold-border bg-gold-soft text-gold-ink'
        : verdict?.kind === 'nego'
          ? 'border-info-border bg-info-soft text-[#075985]'
          : 'border-brand-border bg-brand-pale text-brand-dark';

  return (
    <div>
      {/* Header */}
      <div className="mb-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="mb-[6px] inline-flex items-center gap-2 text-[11px] font-black tracking-[0.9px] text-brand-dark uppercase">
            <i className="block h-[3px] w-[18px] rounded-[5px] bg-gold" aria-hidden="true" /> Keputusan Harian
            Lapangan
          </span>
          <h1 className="m-0 text-[clamp(24px,2.8vw,31px)] leading-[1.15] font-black tracking-[-1px] text-ink">
            Cuaca BMKG &amp; Harga Pasar
          </h1>
          <p className="mt-[5px] mb-0 text-[14px] leading-[1.55] text-muted">
            {profile.villageName}, {profile.regency} | Cek prakiraan cuaca dan uji tawaran harga tengkulak.
          </p>
        </div>

      </div>

      {/* Offline Cache Notice */}
      {isOffline && (
        <div
          role="status"
          className="mb-4 flex items-center gap-[9px] rounded-[14px] border-[1.5px] border-gold-border bg-gold-soft px-[15px] py-3 text-[13px] font-extrabold text-gold-ink"
        >
          <History className="h-4 w-4 flex-none" strokeWidth={2.25} aria-hidden="true" />
          Menampilkan prakiraan cuaca &amp; harga tersimpan lokal per 13 Des 2026, 08:00 WIB (Mode Offline).
        </div>
      )}

      {/* Tabs */}
      <div
        className="mb-5 inline-flex max-w-full flex-wrap gap-[6px] rounded-[15px] bg-[#e9efe8] p-[5px]"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cuaca'}
          onClick={() => setTabOverride('cuaca')}
          className={`inline-flex min-h-11 items-center gap-[7px] rounded-[11px] px-4 text-[13px] font-extrabold whitespace-nowrap transition ${
            activeTab === 'cuaca'
              ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.08)]'
              : 'bg-transparent text-muted hover:text-ink'
          }`}
        >
          <CloudSun
            className={`h-4 w-4 ${activeTab === 'cuaca' ? 'text-brand' : ''}`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          Cuaca Tani
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'harga'}
          onClick={() => setTabOverride('harga')}
          className={`inline-flex min-h-11 items-center gap-[7px] rounded-[11px] px-4 text-[13px] font-extrabold whitespace-nowrap transition ${
            activeTab === 'harga'
              ? 'bg-white text-ink shadow-[0_2px_8px_rgba(31,69,42,0.08)]'
              : 'bg-transparent text-muted hover:text-ink'
          }`}
        >
          <Scale
            className={`h-4 w-4 ${activeTab === 'harga' ? 'text-brand' : ''}`}
            strokeWidth={2.25}
            aria-hidden="true"
          />
          Cek Harga Tengkulak
        </button>
      </div>

      {/* TAB 1: CUACA BMKG */}
      {activeTab === 'cuaca' && (
        weatherLoading && !weatherData ? (
          <section aria-busy="true" aria-label="Memuat prakiraan cuaca BMKG">
            <div className="mb-[18px] rounded-[22px] bg-brand-deep/90 px-7 py-6">
              <Skeleton className="mb-3 h-6 w-44 rounded-full bg-white/15" />
              <Skeleton className="mb-2 h-6 w-72 bg-white/20" />
              <Skeleton className="h-12 w-full max-w-[560px] bg-white/15" />
            </div>
            <div className="mb-[18px] grid grid-cols-5 gap-[10px] max-[900px]:grid-cols-3 max-[560px]:grid-cols-2">
              {[0, 1, 2, 3, 4].map((slot) => (
                <div key={slot} className="rounded-2xl border-2 border-line bg-white px-[10px] py-[14px]">
                  <Skeleton className="mx-auto mb-3 h-3.5 w-16" />
                  <Skeleton className="mx-auto mb-2 h-8 w-8 rounded-full" />
                  <Skeleton className="mx-auto mb-2 h-5 w-12" />
                  <Skeleton className="mx-auto h-3 w-20" />
                </div>
              ))}
            </div>
            <div className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
              <div className="mb-[14px] flex items-center justify-between">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-6 w-28 rounded-full" />
              </div>
              <div className="grid gap-[10px]">
                {[0, 1, 2].map((d) => (
                  <Skeleton key={d} className="h-12 w-full rounded-[14px]" />
                ))}
              </div>
            </div>
          </section>
        ) : (
        <section>
          {aiAdviceLoading ? (
            <div
              className="relative mb-[18px] min-h-[175px] overflow-hidden rounded-[22px] bg-brand-deep px-7 py-6 text-white"
              aria-busy="true"
            >
              <div className="relative z-[2] self-center space-y-3">
                <Skeleton className="h-5 w-44 rounded-full bg-white/20" />
                <Skeleton className="h-7 w-3/4 max-w-[520px] bg-white/20" />
                <Skeleton className="h-4 w-full max-w-[560px] bg-white/15" />
              </div>
            </div>
          ) : aiAdvice ? (
            <div className="relative mb-[18px] grid min-h-[175px] grid-cols-[1fr_220px] items-stretch gap-[18px] overflow-hidden rounded-[22px] bg-brand-deep px-7 py-6 text-white max-[760px]:grid-cols-1">
              <div className="relative z-[2] self-center">
                <span className="inline-flex items-center gap-[5px] rounded-full border border-[#f0d48a] bg-gold-soft px-[10px] py-1 text-[11px] font-extrabold text-gold-ink">
                  <TriangleAlert className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" /> Peringatan
                  Aktivitas Tani
                </span>
                <h2 className="mt-2 mb-[6px] text-[20px] font-black">{aiAdvice.headline}</h2>
                <p className="m-0 text-[14px] leading-[1.6] text-white/85">{aiAdvice.body}</p>
              </div>

              <div className="relative min-h-[130px] self-stretch max-[760px]:hidden" aria-hidden="true">
                <Image
                  src="/images/sakti-weather.webp"
                  alt=""
                  width={235}
                  height={235}
                  className="pointer-events-none absolute -top-3 -right-2 h-auto w-[235px] object-contain drop-shadow-[0_12px_16px_rgba(6,35,17,0.26)]"
                />
              </div>
            </div>
          ) : null}

          {/* 3-hour forecast */}
          <div className="mb-[18px] grid grid-cols-5 gap-[10px] max-[900px]:grid-cols-3 max-[560px]:grid-cols-2">
            {(weatherData?.hourly && weatherData.hourly.length > 0
              ? weatherData.hourly.slice(0, 5)
              : [
                  { timeLabel: '09.00 WIB', tempC: 28, humidityPct: 75, condition: 'Memuat BMKG...', isRain: false },
                  { timeLabel: '12.00 WIB', tempC: 30, humidityPct: 70, condition: 'Memuat BMKG...', isRain: false },
                  { timeLabel: '15.00 WIB', tempC: 28, humidityPct: 80, condition: 'Memuat BMKG...', isRain: false },
                  { timeLabel: '18.00 WIB', tempC: 26, humidityPct: 84, condition: 'Memuat BMKG...', isRain: false },
                  { timeLabel: '21.00 WIB', tempC: 25, humidityPct: 86, condition: 'Memuat BMKG...', isRain: false },
                ]
            ).map((slot) => (
              <div
                key={slot.timeLabel}
                className={`rounded-2xl border-2 px-[10px] py-[14px] text-center ${
                  slot.isRain ? 'border-[#93c5fd] bg-[#f4f9ff]' : 'border-line bg-white'
                }`}
              >
                <small
                  className={`block text-[12px] font-extrabold ${
                    slot.isRain ? 'text-info' : 'text-muted'
                  }`}
                >
                  {slot.timeLabel}
                </small>
                <CloudSun
                  className={`mx-auto mt-2 mb-[6px] h-8 w-8 ${
                    slot.isRain ? 'text-info' : 'text-brand'
                  }`}
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
                <b className="block text-[18px] font-black tabular-nums">{slot.tempC}&deg;C</b>
                <span
                  className={`mt-0.5 block text-[11px] font-bold ${
                    slot.isRain ? 'text-info' : 'text-muted'
                  }`}
                >
                  {slot.condition} ({slot.humidityPct}%)
                </span>
              </div>
            ))}
          </div>

          <section className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
                Prakiraan 3 Hari ke Depan
              </h2>
              <MethodBadge label={`ADM4: ${profile.adm4}`} tone="green" />
            </div>

            <div className="grid gap-[10px]">
              {(weatherData?.daily && weatherData.daily.length > 0
                ? weatherData.daily
                : [
                    { dayLabel: 'Hari Ini', summary: 'Menarik prakiraan BMKG...', tempRange: '-' },
                    { dayLabel: 'Besok', summary: 'Menarik prakiraan BMKG...', tempRange: '-' },
                    { dayLabel: 'Lusa', summary: 'Menarik prakiraan BMKG...', tempRange: '-' },
                  ]
              ).map((day) => (
                <div
                  key={day.dayLabel}
                  className="grid grid-cols-[120px_1fr_auto] items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-[#fbfdfb] px-4 py-[13px] text-[13px] font-bold max-[760px]:grid-cols-1 max-[760px]:gap-1"
                >
                  <b>{day.dayLabel}</b>
                  <span>{day.summary}</span>
                  <span className="tabular-nums">{day.tempRange}</span>
                </div>
              ))}
            </div>

            <div className="mt-[14px] flex flex-wrap items-center justify-between gap-[10px] text-[12px] font-bold text-muted">
              <span>
                Sumber data: <b>BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)</b>
              </span>
              <span>
                Diperbarui:{' '}
                {weatherData?.fetchedAt
                  ? new Date(weatherData.fetchedAt).toLocaleString('id-ID')
                  : 'Menghubungi BMKG...'}
              </span>
            </div>
          </section>
        </section>
        )
      )}

      {/* TAB 2: HARGA & ANTI-TENGKULAK */}
      {activeTab === 'harga' && (
        <section>
          <section className="mb-5 rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-3">
              <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
                Kalkulator Negosiasi Anti-Tengkulak
              </h2>
            </div>

            <form onSubmit={handleEvaluate} noValidate>
              <div className="grid grid-cols-2 items-start gap-[14px] max-[760px]:grid-cols-1">
                <div>
                  <label htmlFor="cycleSelect" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                    Pilih Siklus Tanam Anda
                  </label>
                  <select
                    id="cycleSelect"
                    value={selectedCyclePreset ? cycleKey : 'manual'}
                    onChange={(e) => handleCycleChange(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {eligibleCycles.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                    <option value="manual">Input Modal Manual (Tanpa Siklus)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="offerInput" className="mb-[6px] block text-[13px] font-extrabold text-ink">
                    Harga Tawaran Tengkulak (Rp / kg)
                  </label>
                  <input
                    id="offerInput"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={offerVal}
                    onChange={(e) => setOfferVal(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
              </div>

              {cycleKey === 'manual' && (
                <div className="mt-[14px] grid grid-cols-3 gap-[10px] rounded-[14px] border-[1.5px] border-[#c9e0cc] bg-[#f5f9f5] p-[13px] max-[760px]:grid-cols-1">
                  <div>
                    <label htmlFor="manualHppInput" className="mb-[6px] block text-[11.5px] font-extrabold text-ink">
                      Modal HPP (Rp/kg)
                    </label>
                    <input
                      id="manualHppInput"
                      type="number"
                      min="1"
                      step="1"
                      value={manualHpp}
                      onChange={(e) => setManualHpp(e.target.value)}
                      className="min-h-[44px] w-full rounded-[13px] border-2 border-line bg-white px-[11px] py-2 text-[14px] font-bold text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="manualKgInput" className="mb-[6px] block text-[11.5px] font-extrabold text-ink">
                      Berat Panen (kg)
                    </label>
                    <input
                      id="manualKgInput"
                      type="number"
                      min="1"
                      step="any"
                      value={manualKg}
                      onChange={(e) => setManualKg(e.target.value)}
                      className="min-h-[44px] w-full rounded-[13px] border-2 border-line bg-white px-[11px] py-2 text-[14px] font-bold text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="manualMarketInput"
                      className="mb-[6px] block text-[11.5px] font-extrabold text-ink"
                    >
                      Harga Pasar (Rp/kg)
                    </label>
                    <input
                      id="manualMarketInput"
                      type="number"
                      min="1"
                      step="1"
                      value={manualMarket}
                      onChange={(e) => setManualMarketOverride(e.target.value)}
                      className="min-h-[44px] w-full rounded-[13px] border-2 border-line bg-white px-[11px] py-2 text-[14px] font-bold text-ink tabular-nums"
                    />
                  </div>
                </div>
              )}

              {/* Benchmarks */}
              <div className="my-4 grid grid-cols-3 gap-[10px] max-[760px]:grid-cols-1">
                <div className="rounded-[14px] border-[1.5px] border-line bg-canvas p-3">
                  <small className="block text-[11px] font-extrabold text-muted">HPP Modal Anda</small>
                  <b className="mt-[3px] block text-[15px] font-black tabular-nums">
                    {formatIdr(activeData.hpp)}/kg
                  </b>
                </div>
                <div className="rounded-[14px] border-[1.5px] border-[#b7deb9] bg-brand-pale p-3">
                  <small className="block text-[11px] font-extrabold text-muted">
                    Batas Aman (+{marginPct}%)
                  </small>
                  <b className="mt-[3px] block text-[15px] font-black text-brand-dark tabular-nums">
                    {formatIdr(safePrice)}/kg
                  </b>
                </div>
                <div className="rounded-[14px] border-[1.5px] border-line bg-canvas p-3">
                  <small className="block text-[11px] font-extrabold text-muted">
                    Harga Pasar {profile.regency || profile.province}
                  </small>
                  <b className="mt-[3px] block text-[15px] font-black tabular-nums">
                    {formatIdr(activeData.market)}/kg
                  </b>
                </div>
              </div>

              {/* Margin Slider */}
              <div className="mb-4 rounded-[14px] border-[1.5px] border-line bg-[#fbfdfb] px-[14px] py-3">
                <div className="mb-[6px] flex items-center justify-between gap-[10px] text-[12.5px] font-extrabold">
                  <label htmlFor="marginSlider">Target Margin Jual Aman</label>
                  <MethodBadge label={`+${marginPct}%`} tone="green" />
                </div>
                <input
                  id="marginSlider"
                  type="range"
                  min="5"
                  max="40"
                  step="1"
                  value={marginPct}
                  onChange={(e) => setMarginPct(Number(e.target.value))}
                  aria-label="Geser target margin aman dalam persen"
                  className="w-full accent-brand"
                />
              </div>

              <button type="submit" className="btn-tactile btn-tactile-primary w-full">
                <Scale className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Cek Kelayakan Tawaran
              </button>
            </form>
          </section>

          {/* Harga Referensi Komoditas */}
          <section className="rounded-[20px] border-2 border-line bg-white px-[22px] py-5">
            <div className="mb-[14px] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="m-0 text-[16px] font-black tracking-[-0.3px] text-ink">
                  Harga Referensi Komoditas ({profile.province})
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <MethodBadge
                  label={
                    priceRows?.some((p) => !p.isFallbackData)
                      ? `Panel Harga Bapanas (${formatDateDmy(priceRows.find((p) => !p.isFallbackData)?.recordedDate ?? 'Terkini')})`
                      : 'Referensi Daerah (Cadangan)'
                  }
                  tone={priceRows?.some((p) => !p.isFallbackData) ? 'green' : 'neutral'}
                />
                <button
                  type="button"
                  onClick={handleRefreshPrices}
                  disabled={isOffline || refreshingPrices}
                  aria-busy={refreshingPrices}
                  className="btn-tactile btn-tactile-outline btn-tactile-sm"
                >
                  {refreshingPrices ? (
                    <ButtonSpinner />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                  )}
                  <span>{refreshingPrices ? 'Memperbarui...' : 'Perbarui Harga'}</span>
                </button>
              </div>
            </div>

            {pricesLoading && !priceRows ? (
              <div className="grid grid-cols-2 gap-[10px] max-[900px]:grid-cols-1" aria-busy="true">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between gap-[10px] rounded-[14px] border-[1.5px] border-line bg-[#fbfdfb] px-[15px] py-[13px]"
                  >
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                    <div className="space-y-1.5 text-right">
                      <Skeleton className="ml-auto h-4 w-24" />
                      <Skeleton className="ml-auto h-5 w-14 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
            <div className="grid grid-cols-2 gap-[10px] max-[900px]:grid-cols-1">
              {(priceRows && priceRows.length > 0
                ? priceRows.map((p) => {
                    const prev = p.previousPriceIdr ?? p.pricePerKgIdr;
                    const diffPct = prev > 0 ? ((p.pricePerKgIdr - prev) / prev) * 100 : 0;
                    const deltaTone: 'green' | 'gold' | 'red' =
                      diffPct > 0.3 ? 'green' : diffPct < -0.3 ? 'red' : 'gold';
                    const deltaText =
                      Math.abs(diffPct) < 0.3
                        ? 'Stabil'
                        : `${diffPct > 0 ? '+' : ''}${diffPct.toFixed(1).replace('.', ',')}%`;
                    return {
                      name: p.commodityName,
                      updatedAt: `Update ${formatDateDmy(p.recordedDate)} · ${p.sourceLabel}`,
                      priceText: `${formatIdr(p.pricePerKgIdr)}/kg`,
                      deltaText,
                      deltaTone,
                    };
                  })
                : COMMODITY_PRICES
              ).map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-[10px] rounded-[14px] border-[1.5px] border-line bg-[#fbfdfb] px-[15px] py-[13px]"
                >
                  <div>
                    <b className="block text-[14px] font-black text-ink">{item.name}</b>
                    <small className="block text-[11px] font-bold text-muted">{item.updatedAt}</small>
                  </div>
                  <div className="text-right">
                    <b className="block text-[14px] font-black text-ink tabular-nums">{item.priceText}</b>
                    <MethodBadge label={item.deltaText} tone={item.deltaTone} />
                  </div>
                </div>
              ))}
            </div>
            )}
          </section>
        </section>
      )}

      {/* Modal Hasil Kalkulator */}
      {verdict && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[rgba(15,36,22,0.52)] p-[18px] backdrop-blur-[4px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="verdictModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setVerdict(null);
          }}
        >
          <div className="sheet-animate w-[min(540px,100%)] rounded-[22px] border-2 border-line bg-white p-6 shadow-[0_24px_60px_rgba(10,30,15,0.25)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="verdictModalTitle" className="m-0 text-[18px] font-black text-ink">
                Hasil Analisis Tawaran
              </h2>
              <button
                type="button"
                onClick={() => setVerdict(null)}
                aria-label="Tutup hasil analisis"
                className="grid h-11 w-11 place-items-center rounded-[11px] border-[1.5px] border-line bg-canvas text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" />
              </button>
            </div>

            <section className={`rounded-[18px] border-2 p-5 ${verdictStyle}`} aria-live="polite">
              <span className="inline-flex items-center gap-[6px] rounded-full bg-white px-3 py-[5px] text-[12px] font-black uppercase">
                {verdict.kind === 'loss' && (
                  <CircleX className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                )}
                {verdict.kind === 'thin' && (
                  <TriangleAlert className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                )}
                {verdict.kind === 'nego' && (
                  <Handshake className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                )}
                {verdict.kind === 'good' && (
                  <CircleCheck className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
                )}
                {verdict.badgeText}
              </span>

              <h3 className="mt-3 mb-[6px] text-[21px] font-black tracking-[-0.5px]">{verdict.title}</h3>
              <p className="mb-[14px] text-[13.5px] leading-[1.55] font-bold">{verdict.description}</p>

              <div className="mb-[10px] grid grid-cols-3 gap-2 max-[760px]:grid-cols-1">
                <div className="rounded-xl bg-white/80 px-[11px] py-[10px]">
                  <small className="block text-[10.5px] font-extrabold text-muted">Tawaran Diuji</small>
                  <b className="mt-0.5 block text-[13.5px] font-black text-ink tabular-nums">
                    {formatIdr(Number(offerVal))}/kg
                  </b>
                </div>
                <div className="rounded-xl bg-white/80 px-[11px] py-[10px]">
                  <small className="block text-[10.5px] font-extrabold text-muted">HPP Modal</small>
                  <b className="mt-0.5 block text-[13.5px] font-black text-ink tabular-nums">
                    {formatIdr(activeData.hpp)}/kg
                  </b>
                </div>
                <div className="rounded-xl bg-white/80 px-[11px] py-[10px]">
                  <small className="block text-[10.5px] font-extrabold text-muted">
                    Batas Aman (+{marginPct}%)
                  </small>
                  <b className="mt-0.5 block text-[13.5px] font-black text-ink tabular-nums">
                    {formatIdr(verdict.safePrice)}/kg
                  </b>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-[10px] rounded-[14px] bg-white/90 p-[13px] max-[760px]:grid-cols-1">
                <div>
                  <small className="block text-[11px] font-extrabold text-muted">Estimasi Uang Diterima</small>
                  <b className="mt-0.5 block text-[16px] font-black text-ink tabular-nums">
                    {formatIdr(verdict.revenue)}
                  </b>
                </div>
                <div>
                  <small className="block text-[11px] font-extrabold text-muted">Untung / Rugi Bersih</small>
                  <b className="mt-0.5 block text-[16px] font-black text-ink tabular-nums">
                    {formatIdr(verdict.netProfit, { signed: true })}
                  </b>
                </div>
              </div>
            </section>

            <div className="mt-4 flex flex-wrap gap-[10px]">
              <button
                type="button"
                onClick={() => setVerdict(null)}
                className="btn-tactile btn-tactile-outline flex-1"
              >
                <Pen className="h-4 w-4" strokeWidth={2.25} aria-hidden="true" /> Hitung Tawaran Lain
              </button>
              {verdict.canRecordHarvest && (
                <Link href="/app/catat?mode=manual" className="btn-tactile btn-tactile-primary flex-1">
                  <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" /> Catat Jual Panen
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
