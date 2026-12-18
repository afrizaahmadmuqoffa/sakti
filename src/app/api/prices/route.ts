import { NextResponse } from 'next/server';
import { getSessionContext } from '@/lib/supabase/server';
import { getHybridCommodityPrices } from '@/lib/prices/hybrid';

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const province = (searchParams.get('province') ?? 'Jawa Tengah').trim();
  const forceRefresh = searchParams.get('refresh') === '1';

  const prices = await getHybridCommodityPrices(province, { forceRefresh });
  return NextResponse.json({ ok: true, province, prices });
}
