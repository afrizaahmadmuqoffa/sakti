import { NextResponse } from 'next/server';
import { runSeed } from '@/db/seed';
import { isDatabaseConfigured } from '@/db';

export async function POST(request: Request) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get('authorization') ?? '';
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!expectedSecret || expectedSecret.includes('random-cron-secret-string') || bearer !== expectedSecret) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      mode: 'demo-sandbox',
      message: 'Database belum dikonfigurasi; tidak ada data server yang perlu di-reset.',
    });
  }

  try {
    const result = await runSeed();
    return NextResponse.json({ ok: true, mode: 'database', result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Gagal me-reset data demo.' },
      { status: 500 }
    );
  }
}
