import { NextResponse } from 'next/server';
import { generateOperationalRecommendation } from '@/lib/ai/router';
import { getHybridCommodityPrices } from '@/lib/prices/hybrid';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getSessionContext } from '@/lib/supabase/server';
import { aiRecommendationInputSchema } from '@/lib/validators/schemas';

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit(`ai:recommendation:${session.userId}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan analisa AI. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const parsed = aiRecommendationInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Data ringkasan usaha tidak valid.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  let marketPrices: Array<{ commodityName: string; pricePerKgIdr: number; provinceName: string }> = [];
  try {
    const prices = await getHybridCommodityPrices(input.profile.province);
    marketPrices = prices.slice(0, 6).map((p) => ({
      commodityName: p.commodityName,
      pricePerKgIdr: p.pricePerKgIdr,
      provinceName: p.provinceName,
    }));
  } catch {
    marketPrices = [];
  }

  const result = await generateOperationalRecommendation(input, marketPrices);
  if (result.errors.length > 0) {
    console.warn('[ai-recommendation] fallback used:', result.errors);
  }

  return NextResponse.json({
    ok: true,
    provider: result.provider,
    data: result.data,
    generatedAt: new Date().toISOString(),
  });
}
