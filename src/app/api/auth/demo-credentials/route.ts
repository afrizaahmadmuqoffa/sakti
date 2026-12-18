import { NextResponse } from 'next/server';
import { DEMO_ACCOUNT } from '@/lib/demo-account';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';

export async function GET(request: Request) {
  const rl = checkRateLimit(`auth-demo-credentials:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan kredensial demo. Coba lagi sebentar.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(rl.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    );
  }

  return NextResponse.json(DEMO_ACCOUNT, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
