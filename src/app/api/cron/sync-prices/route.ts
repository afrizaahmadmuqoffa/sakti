import { NextResponse } from 'next/server';
import { getHybridCommodityPrices } from '@/lib/prices/hybrid';

const DEFAULT_SYNC_PROVINCES = [
  'Jawa Tengah',
  'Jawa Timur',
  'Jawa Barat',
  'Sulawesi Selatan',
  'Sumatera Utara',
  'Lampung',
  'Nusa Tenggara Barat',
];

export async function POST(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!expectedSecret || expectedSecret.includes('random-cron-secret-string') || bearer !== expectedSecret) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const singleProvince = searchParams.get('province')?.trim();
  const targets = singleProvince ? [singleProvince] : DEFAULT_SYNC_PROVINCES;

  const summary = await Promise.all(
    targets.map(async (province) => {
      const prices = await getHybridCommodityPrices(province, { forceRefresh: true });
      const liveCount = prices.filter((p) => !p.isFallbackData).length;
      return {
        province,
        count: prices.length,
        liveCount,
        latestDate: prices[0]?.recordedDate ?? null,
      };
    })
  );

  return NextResponse.json({ ok: true, synced: summary });
}
