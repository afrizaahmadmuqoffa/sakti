import type { CommodityPriceItemDto } from './hybrid';

export interface BapanasItemRaw {
  id?: number;
  name?: string;
  satuan?: string;
  today?: number | null;
  yesterday?: number | null;
  yesterday_date?: string | null;
}

interface CommodityMapping {
  bapanasId: number;
  commodityCode: string;
  commodityName: string;
}

export const BAPANAS_COMMODITY_MAP: CommodityMapping[] = [
  { bapanasId: 2, commodityCode: 'gabah_gkp', commodityName: 'Gabah Kering Panen (GKP)' },
  { bapanasId: 4, commodityCode: 'gabah_gkg', commodityName: 'Gabah Kering Giling (GKG)' },
  { bapanasId: 5, commodityCode: 'beras_medium', commodityName: 'Beras Medium' },
  { bapanasId: 10, commodityCode: 'cabai_merah', commodityName: 'Cabai Merah Keriting' },
  { bapanasId: 11, commodityCode: 'cabai_rawit', commodityName: 'Cabai Rawit Merah' },
  { bapanasId: 9, commodityCode: 'bawang_merah', commodityName: 'Bawang Merah' },
  { bapanasId: 7, commodityCode: 'jagung_pipilan', commodityName: 'Jagung Pipilan Kering' },
  { bapanasId: 8, commodityCode: 'kedelai', commodityName: 'Kedelai Lokal' },
];

// Official Bapanas province IDs aligned with Kemendagri province names
const BAPANAS_PROVINCE_IDS: Record<string, number> = {
  aceh: 1,
  'sumatera utara': 2,
  'sumatera barat': 3,
  riau: 4,
  jambi: 5,
  'sumatera selatan': 6,
  bengkulu: 7,
  lampung: 8,
  'kepulauan bangka belitung': 9,
  'kepulauan riau': 10,
  'dki jakarta': 11,
  'jawa barat': 12,
  'jawa tengah': 13,
  'di yogyakarta': 14,
  'd i yogyakarta': 14,
  'daerah istimewa yogyakarta': 14,
  'jawa timur': 15,
  banten: 16,
  bali: 17,
  'nusa tenggara barat': 18,
  'nusa tenggara timur': 19,
  'kalimantan barat': 20,
  'kalimantan tengah': 21,
  'kalimantan selatan': 22,
  'kalimantan timur': 23,
  'kalimantan utara': 24,
  'sulawesi utara': 25,
  'sulawesi tengah': 26,
  'sulawesi selatan': 27,
  'sulawesi tenggara': 28,
  gorontalo: 29,
  'sulawesi barat': 30,
  maluku: 31,
  'maluku utara': 32,
  'papua barat': 33,
  papua: 34,
  'papua barat daya': 35,
  'papua pegunungan': 36,
  'papua tengah': 37,
  'papua selatan': 38,
};

export function resolveBapanasProvinceId(provinceName: string): number | null {
  const key = provinceName
    .toLowerCase()
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return BAPANAS_PROVINCE_IDS[key] ?? null;
}

export function getJakartaTodayIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function parseBapanasDate(ddmmyyyy: string | null | undefined, fallbackIso: string): string {
  if (!ddmmyyyy) return fallbackIso;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(ddmmyyyy.trim());
  if (!match) return fallbackIso;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export function parseBapanasPrices(options: {
  provinceName: string;
  provinceItems: BapanasItemRaw[];
  nationalItems: BapanasItemRaw[];
  todayIso?: string;
}): CommodityPriceItemDto[] {
  const todayIso = options.todayIso ?? getJakartaTodayIso();
  const provById = new Map<number, BapanasItemRaw>();
  for (const item of options.provinceItems) {
    if (typeof item.id === 'number') provById.set(item.id, item);
  }
  const natById = new Map<number, BapanasItemRaw>();
  for (const item of options.nationalItems) {
    if (typeof item.id === 'number') natById.set(item.id, item);
  }

  const results: CommodityPriceItemDto[] = [];

  for (const mapping of BAPANAS_COMMODITY_MAP) {
    const prov = provById.get(mapping.bapanasId);
    const nat = natById.get(mapping.bapanasId);

    const provToday = typeof prov?.today === 'number' && prov.today > 0 ? Math.round(prov.today) : 0;
    const provYesterday =
      typeof prov?.yesterday === 'number' && prov.yesterday > 0 ? Math.round(prov.yesterday) : 0;

    if (provToday > 0) {
      results.push({
        commodityCode: mapping.commodityCode,
        commodityName: mapping.commodityName,
        provinceName: options.provinceName,
        pricePerKgIdr: provToday,
        previousPriceIdr: provYesterday > 0 ? provYesterday : null,
        sourceLabel: 'Panel Harga Pangan Bapanas (Produsen)',
        isFallbackData: false,
        recordedDate: todayIso,
      });
      continue;
    }

    if (provYesterday > 0) {
      results.push({
        commodityCode: mapping.commodityCode,
        commodityName: mapping.commodityName,
        provinceName: options.provinceName,
        pricePerKgIdr: provYesterday,
        previousPriceIdr: null,
        sourceLabel: 'Panel Harga Pangan Bapanas (Produsen)',
        isFallbackData: false,
        recordedDate: parseBapanasDate(prov?.yesterday_date, todayIso),
      });
      continue;
    }

    const natToday = typeof nat?.today === 'number' && nat.today > 0 ? Math.round(nat.today) : 0;
    const natYesterday =
      typeof nat?.yesterday === 'number' && nat.yesterday > 0 ? Math.round(nat.yesterday) : 0;

    if (natToday > 0 || natYesterday > 0) {
      results.push({
        commodityCode: mapping.commodityCode,
        commodityName: mapping.commodityName,
        provinceName: options.provinceName,
        pricePerKgIdr: natToday > 0 ? natToday : natYesterday,
        previousPriceIdr: natToday > 0 && natYesterday > 0 ? natYesterday : null,
        sourceLabel: 'Panel Harga Pangan Bapanas (Rata-rata Nasional)',
        isFallbackData: false,
        recordedDate:
          natToday > 0 ? todayIso : parseBapanasDate(nat?.yesterday_date, todayIso),
      });
    }
  }

  return results;
}

async function fetchBapanasEndpoint(provinceId: number | ''): Promise<BapanasItemRaw[]> {
  const baseUrl =
    process.env.FOOD_PRICE_API_URL ??
    'https://api-panelhargav2.badanpangan.go.id/api/front/harga-pangan-informasi';
  const url = `${baseUrl}?province_id=${provinceId}&city_id=&level_harga_id=1`;
  const headers: Record<string, string> = {
    'User-Agent': 'SaktiTani/1.0',
    Accept: 'application/json',
  };
  if (process.env.FOOD_PRICE_API_KEY) {
    headers['x-api-key'] = process.env.FOOD_PRICE_API_KEY;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      headers,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: BapanasItemRaw[] };
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveBapanasPrices(
  provinceName: string
): Promise<CommodityPriceItemDto[]> {
  const provinceId = resolveBapanasProvinceId(provinceName);
  const [provinceItems, nationalItems] = await Promise.all([
    provinceId ? fetchBapanasEndpoint(provinceId) : Promise.resolve([]),
    fetchBapanasEndpoint(''),
  ]);
  return parseBapanasPrices({
    provinceName,
    provinceItems,
    nationalItems,
  });
}
