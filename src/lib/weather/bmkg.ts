export interface HourlyWeatherSlot {
  timeLabel: string;
  tempC: number;
  humidityPct: number;
  condition: string;
  isRain: boolean;
}

export interface DailyWeatherSummary {
  dayLabel: string;
  summary: string;
  tempRange: string;
}

export interface WeatherResponsePayload {
  adm4: string;
  locationLabel: string;
  fetchedAt: string;
  isCachedFallback: boolean;
  attribution: string;
  adviceTitle: string;
  adviceBody: string;
  currentTempC: number;
  currentSummary: string;
  hourly: HourlyWeatherSlot[];
  daily: DailyWeatherSummary[];
}

const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours per PRD 6.E

const globalWeatherCache = globalThis as unknown as {
  saktiWeatherCache?: Map<string, { expiresAt: number; data: WeatherResponsePayload }>;
};
const weatherCache = globalWeatherCache.saktiWeatherCache ?? new Map();
if (!globalWeatherCache.saktiWeatherCache) {
  globalWeatherCache.saktiWeatherCache = weatherCache;
}

export function buildFarmingAdvice(slots: HourlyWeatherSlot[]): {
  adviceTitle: string;
  adviceBody: string;
} {
  const rainSlot = slots.find((s) => s.isRain);
  const maxHumidity = slots.reduce((max, s) => Math.max(max, s.humidityPct), 0);

  if (rainSlot) {
    const hourNum = parseInt(rainSlot.timeLabel, 10);
    const cutoff = !Number.isNaN(hourNum) && hourNum >= 12 ? `${String(hourNum - 3).padStart(2, '0')}.00 WIB` : '12.00 WIB';
    const fungalNote =
      maxHumidity > 85
        ? ` Kelembapan malam mencapai ${maxHumidity}%, pantau jamur daun pada tanaman cabai.`
        : '';
    return {
      adviceTitle: `Selesaikan penyemprotan sebelum pukul ${cutoff}`,
      adviceBody: `Hujan diprediksi turun pukul ${rainSlot.timeLabel} (${rainSlot.condition}).${fungalNote}`,
    };
  }

  if (maxHumidity > 85) {
    return {
      adviceTitle: 'Waspadai kelembapan tinggi di lahan',
      adviceBody: `Kelembapan mencapai ${maxHumidity}%. Periksa sirkulasi udara tanaman dan pantau bercak/jamur daun.`,
    };
  }

  return {
    adviceTitle: 'Cuaca kondusif untuk aktivitas pemupukan dan perawatan',
    adviceBody: 'Tidak ada potensi hujan lebat dalam waktu dekat. Lanjutkan pemupukan atau penyemprotan sesuai jadwal.',
  };
}

export function fallbackWeatherForAdm4(adm4: string, locationLabel = 'Desa Karangmalang, Kab. Sragen'): WeatherResponsePayload {
  const hourly: HourlyWeatherSlot[] = [
    { timeLabel: '09.00 WIB', tempC: 28, humidityPct: 74, condition: 'Cerah Berawan', isRain: false },
    { timeLabel: '12.00 WIB', tempC: 31, humidityPct: 68, condition: 'Berawan, Aman Semprot', isRain: false },
    { timeLabel: '15.00 WIB', tempC: 27, humidityPct: 82, condition: 'Hujan Sedang', isRain: true },
    { timeLabel: '18.00 WIB', tempC: 25, humidityPct: 86, condition: 'Hujan Ringan', isRain: true },
    { timeLabel: '21.00 WIB', tempC: 24, humidityPct: 88, condition: 'Berawan (88% RH)', isRain: false },
  ];
  const advice = buildFarmingAdvice(hourly);

  return {
    adm4,
    locationLabel,
    fetchedAt: new Date().toISOString(),
    isCachedFallback: true,
    attribution: 'Sumber data: BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)',
    adviceTitle: advice.adviceTitle,
    adviceBody: advice.adviceBody,
    currentTempC: 29,
    currentSummary: 'Berawan -> Hujan Ringan 15.00 WIB, Kelembapan 82%',
    hourly,
    daily: [
      { dayLabel: 'Hari Ini', summary: 'Pagi cerah, hujan sedang mulai 15.00 WIB', tempRange: '24° - 31°C' },
      { dayLabel: 'Besok', summary: 'Cerah berawan sepanjang hari, ideal untuk pemupukan', tempRange: '25° - 32°C' },
      { dayLabel: 'Lusa', summary: 'Berawan tebal, potensi gerimis singkat sore hari', tempRange: '24° - 30°C' },
    ],
  };
}

interface BmkgRawEntry {
  local_datetime?: string;
  t?: number;
  hu?: number;
  weather_desc?: string;
}

export function parseBmkgApiResponse(
  adm4: string,
  json: unknown
): WeatherResponsePayload | null {
  try {
    const root = json as {
      lokasi?: { desa?: string; kec?: string; kotkab?: string };
      data?: Array<{ cuaca?: BmkgRawEntry[][] }>;
    };
    const cuacaDays = root?.data?.[0]?.cuaca;
    if (!Array.isArray(cuacaDays) || cuacaDays.length === 0) return null;

    const flat = cuacaDays.flat().filter((e) => e && typeof e.t === 'number');
    if (flat.length === 0) return null;

    const hourly: HourlyWeatherSlot[] = flat.slice(0, 5).map((entry) => {
      const timePart = (entry.local_datetime ?? '').split(' ')[1]?.slice(0, 5).replace(':', '.') ?? '09.00';
      const desc = entry.weather_desc ?? 'Berawan';
      const isRain = /hujan|petir/i.test(desc);
      return {
        timeLabel: `${timePart} WIB`,
        tempC: Math.round(entry.t ?? 28),
        humidityPct: Math.round(entry.hu ?? 75),
        condition: desc,
        isRain,
      };
    });

    const daily: DailyWeatherSummary[] = cuacaDays.slice(0, 3).map((dayEntries, idx) => {
      const temps = dayEntries.map((d) => d.t).filter((t): t is number => typeof t === 'number');
      const minT = temps.length ? Math.round(Math.min(...temps)) : 24;
      const maxT = temps.length ? Math.round(Math.max(...temps)) : 31;
      const midDesc = dayEntries[Math.floor(dayEntries.length / 2)]?.weather_desc ?? 'Berawan';
      const labels = ['Hari Ini', 'Besok', 'Lusa'];
      return {
        dayLabel: labels[idx] ?? `Hari +${idx}`,
        summary: midDesc,
        tempRange: `${minT}° - ${maxT}°C`,
      };
    });

    const loc = root.lokasi;
    const locationLabel = [loc?.desa, loc?.kotkab].filter(Boolean).join(', ') || `Wilayah ${adm4}`;
    const advice = buildFarmingAdvice(hourly);
    const first = hourly[0];

    return {
      adm4,
      locationLabel,
      fetchedAt: new Date().toISOString(),
      isCachedFallback: false,
      attribution: 'Sumber data: BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)',
      adviceTitle: advice.adviceTitle,
      adviceBody: advice.adviceBody,
      currentTempC: first.tempC,
      currentSummary: `${first.condition}, Kelembapan ${first.humidityPct}%`,
      hourly,
      daily,
    };
  } catch {
    return null;
  }
}

export async function getWeatherByAdm4(adm4: string): Promise<WeatherResponsePayload> {
  const cached = weatherCache.get(adm4);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`,
      { signal: controller.signal, next: { revalidate: 10800 } }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const parsed = parseBmkgApiResponse(adm4, json);
      if (parsed) {
        weatherCache.set(adm4, { expiresAt: Date.now() + CACHE_TTL_MS, data: parsed });
        return parsed;
      }
    }
  } catch {
    // Fall back safely to stale cache or seeded regional fallback
  }

  if (cached) {
    return { ...cached.data, isCachedFallback: true };
  }

  const fb = fallbackWeatherForAdm4(adm4);
  weatherCache.set(adm4, { expiresAt: Date.now() + 15 * 60 * 1000, data: fb });
  return fb;
}
