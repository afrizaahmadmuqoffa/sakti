import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { commodityPrices } from '@/db/schema';
import { COMMODITY_PRICE_SEED } from '@/db/seed';
import { fetchLiveBapanasPrices } from './bapanas';

export interface CommodityPriceItemDto {
  commodityCode: string;
  commodityName: string;
  provinceName: string;
  pricePerKgIdr: number;
  previousPriceIdr: number | null;
  sourceLabel: string;
  isFallbackData: boolean;
  recordedDate: string;
}

const PRICE_CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

const globalPriceCache = globalThis as unknown as {
  saktiPriceCache?: Map<string, { expiresAt: number; prices: CommodityPriceItemDto[] }>;
};
const priceCache = globalPriceCache.saktiPriceCache ?? new Map();
if (!globalPriceCache.saktiPriceCache) {
  globalPriceCache.saktiPriceCache = priceCache;
}

function deduplicateLatestByCommodity(
  rows: Array<{
    commodityCode: string;
    commodityName: string;
    provinceName: string;
    pricePerKgIdr: number;
    previousPriceIdr: number | null;
    sourceLabel: string;
    isFallbackData: boolean;
    recordedDate: string;
  }>
): CommodityPriceItemDto[] {
  const seen = new Set<string>();
  const out: CommodityPriceItemDto[] = [];
  for (const r of rows) {
    if (seen.has(r.commodityCode)) continue;
    seen.add(r.commodityCode);
    out.push({
      commodityCode: r.commodityCode,
      commodityName: r.commodityName,
      provinceName: r.provinceName,
      pricePerKgIdr: r.pricePerKgIdr,
      previousPriceIdr: r.previousPriceIdr,
      sourceLabel: r.sourceLabel,
      isFallbackData: r.isFallbackData,
      recordedDate: r.recordedDate,
    });
  }
  return out;
}

async function persistProvincePrices(
  provinceName: string,
  items: CommodityPriceItemDto[]
): Promise<void> {
  const db = getDb();
  if (!db || items.length === 0) return;

  try {
    const dates = [...new Set(items.map((i) => i.recordedDate))];
    for (const recordedDate of dates) {
      await db
        .delete(commodityPrices)
        .where(
          and(
            eq(commodityPrices.provinceName, provinceName),
            eq(commodityPrices.recordedDate, recordedDate)
          )
        );
    }

    await db.insert(commodityPrices).values(
      items.map((item) => ({
        commodityCode: item.commodityCode,
        commodityName: item.commodityName,
        provinceName,
        pricePerKgIdr: item.pricePerKgIdr,
        previousPriceIdr: item.previousPriceIdr,
        sourceLabel: item.sourceLabel,
        isFallbackData: item.isFallbackData,
        recordedDate: item.recordedDate,
      }))
    );
  } catch {
    // Non-fatal: still return live prices even if DB write fails
  }
}

export async function getHybridCommodityPrices(
  provinceName = 'Jawa Tengah',
  options?: { forceRefresh?: boolean }
): Promise<CommodityPriceItemDto[]> {
  const cleanProvince = provinceName.trim() || 'Jawa Tengah';
  const cacheKey = cleanProvince.toLowerCase();
  const cached = priceCache.get(cacheKey);

  if (!options?.forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.prices;
  }

  const db = getDb();
  let dbRows: Array<{
    commodityCode: string;
    commodityName: string;
    provinceName: string;
    pricePerKgIdr: number;
    previousPriceIdr: number | null;
    sourceLabel: string;
    isFallbackData: boolean;
    recordedDate: string;
    fetchedAt: Date;
  }> = [];

  if (db) {
    try {
      dbRows = await db
        .select()
        .from(commodityPrices)
        .where(eq(commodityPrices.provinceName, cleanProvince))
        .orderBy(desc(commodityPrices.recordedDate), desc(commodityPrices.fetchedAt))
        .limit(40);
    } catch {
      dbRows = [];
    }
  }

  const newestFetch = dbRows[0]?.fetchedAt?.getTime() ?? 0;
  const hasFreshLiveDb =
    !options?.forceRefresh &&
    dbRows.length > 0 &&
    !dbRows[0].isFallbackData &&
    Date.now() - newestFetch < PRICE_CACHE_TTL_MS;

  if (hasFreshLiveDb) {
    const deduped = deduplicateLatestByCommodity(dbRows);
    priceCache.set(cacheKey, {
      expiresAt: newestFetch + PRICE_CACHE_TTL_MS,
      prices: deduped,
    });
    return deduped;
  }

  const livePrices = await fetchLiveBapanasPrices(cleanProvince);
  if (livePrices.length > 0) {
    await persistProvincePrices(cleanProvince, livePrices);
    priceCache.set(cacheKey, {
      expiresAt: Date.now() + PRICE_CACHE_TTL_MS,
      prices: livePrices,
    });
    return livePrices;
  }

  if (dbRows.length > 0) {
    const fallbackDb = deduplicateLatestByCommodity(dbRows);
    priceCache.set(cacheKey, {
      expiresAt: Date.now() + 15 * 60 * 1000,
      prices: fallbackDb,
    });
    return fallbackDb;
  }

  return COMMODITY_PRICE_SEED.map((item) => ({
    ...item,
    provinceName: cleanProvince,
  }));
}
