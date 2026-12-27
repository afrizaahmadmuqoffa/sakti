import { getDb, isDatabaseConfigured } from './index';
import { accountingCategories, commodityPrices } from './schema';

export const ACCOUNTING_CATEGORY_SEED = [
  { code: 'REVENUE_HARVEST', displayName: 'Jual Hasil Panen', type: 'income' as const, isProductionCost: false, iconName: 'Wheat' },
  { code: 'REVENUE_OTHER', displayName: 'Pemasukan Lainnya', type: 'income' as const, isProductionCost: false, iconName: 'Coins' },
  { code: 'COGS_SEED', displayName: 'Beli Bibit / Benih', type: 'expense' as const, isProductionCost: true, iconName: 'Sprout' },
  { code: 'COGS_FERTILIZER', displayName: 'Beli Pupuk', type: 'expense' as const, isProductionCost: true, iconName: 'ShoppingBag' },
  { code: 'COGS_PESTICIDE', displayName: 'Pestisida & Obat', type: 'expense' as const, isProductionCost: true, iconName: 'SprayCan' },
  { code: 'COGS_LABOR', displayName: 'Upah Buruh Tani', type: 'expense' as const, isProductionCost: true, iconName: 'Users' },
  { code: 'OPEX_RENT', displayName: 'Bayar Sewa Lahan', type: 'expense' as const, isProductionCost: true, iconName: 'Home' },
  { code: 'OPEX_TRANSPORT', displayName: 'Ongkos Angkut', type: 'expense' as const, isProductionCost: false, iconName: 'Truck' },
  { code: 'OPEX_OTHER', displayName: 'Pengeluaran Lainnya', type: 'expense' as const, isProductionCost: false, iconName: 'Receipt' },
  { code: 'DEBT_PAYMENT', displayName: 'Pelunasan Kasbon', type: 'expense' as const, isProductionCost: false, iconName: 'Receipt' },
  { code: 'DEBT_PROCEEDS', displayName: 'Pinjaman Tunai Diterima', type: 'income' as const, isProductionCost: false, iconName: 'Coins' },
  { code: 'RECEIVABLE_COLLECTION', displayName: 'Terima Pelunasan Piutang', type: 'income' as const, isProductionCost: false, iconName: 'Coins' },
  { code: 'ASSET_PURCHASE', displayName: 'Beli Alat Usaha', type: 'expense' as const, isProductionCost: false, iconName: 'Tractor' },
];

export const COMMODITY_PRICE_SEED = [
  { commodityCode: 'gabah_gkp', commodityName: 'Gabah Kering Panen (GKP)', provinceName: 'Jawa Tengah', pricePerKgIdr: 6200, previousPriceIdr: 6050, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'gabah_gkg', commodityName: 'Gabah Kering Giling (GKG)', provinceName: 'Jawa Tengah', pricePerKgIdr: 7450, previousPriceIdr: 7350, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'beras_medium', commodityName: 'Beras Medium', provinceName: 'Jawa Tengah', pricePerKgIdr: 12500, previousPriceIdr: 12400, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'cabai_merah', commodityName: 'Cabai Merah Keriting', provinceName: 'Jawa Tengah', pricePerKgIdr: 28500, previousPriceIdr: 28500, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'cabai_rawit', commodityName: 'Cabai Rawit Merah', provinceName: 'Jawa Tengah', pricePerKgIdr: 36000, previousPriceIdr: 35000, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'bawang_merah', commodityName: 'Bawang Merah', provinceName: 'Jawa Tengah', pricePerKgIdr: 31000, previousPriceIdr: 31500, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'jagung_pipilan', commodityName: 'Jagung Pipilan Kering', provinceName: 'Jawa Tengah', pricePerKgIdr: 5400, previousPriceIdr: 5300, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
  { commodityCode: 'kedelai', commodityName: 'Kedelai Lokal', provinceName: 'Jawa Tengah', pricePerKgIdr: 10800, previousPriceIdr: 10800, sourceLabel: 'Panel Harga Pangan / Referensi Daerah', isFallbackData: true, recordedDate: '2026-12-13' },
];

export async function runSeed() {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL belum dikonfigurasi pada environment.');
  }
  const db = getDb()!;

  // 1. Seed Master Accounting Categories
  for (const cat of ACCOUNTING_CATEGORY_SEED) {
    await db
      .insert(accountingCategories)
      .values(cat)
      .onConflictDoUpdate({
        target: accountingCategories.code,
        set: {
          displayName: cat.displayName,
          type: cat.type,
          isProductionCost: cat.isProductionCost,
          iconName: cat.iconName,
        },
      });
  }

  // 2. Seed Commodity Prices if empty
  const existingPrices = await db.select({ id: commodityPrices.id }).from(commodityPrices).limit(1);
  if (existingPrices.length === 0) {
    await db.insert(commodityPrices).values(COMMODITY_PRICE_SEED);
  }

  return {
    categoriesSeeded: ACCOUNTING_CATEGORY_SEED.length,
    pricesSeeded: existingPrices.length === 0 ? COMMODITY_PRICE_SEED.length : 0,
  };
}

// Allow running directly via `npx tsx src/db/seed.ts`
if (typeof process !== 'undefined' && process.argv[1]?.endsWith('seed.ts')) {
  for (const file of ['.env', '.env.local']) {
    try {
      process.loadEnvFile?.(file);
    } catch {
      // Ignore missing env file
    }
  }
  runSeed()
    .then((res) => {
      console.log('Seed completed successfully:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
