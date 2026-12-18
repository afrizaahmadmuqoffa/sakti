import { NextResponse } from 'next/server';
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

  const email = process.env.DEMO_ACCOUNT_EMAIL?.trim();
  const password = process.env.DEMO_ACCOUNT_PASSWORD;
  if (!email || !password) {
    return NextResponse.json(
      { error: 'Akun demo belum dikonfigurasi.' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { email, password },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
