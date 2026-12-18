import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { farmerProfiles } from '@/db/schema';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { createSupabaseServerClient, DEMO_SANDBOX_COOKIE } from '@/lib/supabase/server';
import { identifierToAuthEmail, loginSchema } from '@/lib/validators/schemas';

export async function POST(request: Request) {
  const rl = checkRateLimit(`auth-login:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak percobaan login. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Input login tidak valid.' },
      { status: 400 }
    );
  }

  const { identifier, password } = parsed.data;
  const { email } = identifierToAuthEmail(identifier);
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      return NextResponse.json(
        { error: 'Email/nomor HP atau kata sandi tidak sesuai.' },
        { status: 401 }
      );
    }

    const db = getDb();
    let profile = null;
    if (db) {
      try {
        const rows = await db
          .select()
          .from(farmerProfiles)
          .where(eq(farmerProfiles.id, data.user.id))
          .limit(1);
        profile = rows[0] ?? null;
      } catch {
        // Proceed with Supabase session even if DB schema push has not run yet
      }
    }

    const res = NextResponse.json({ ok: true, mode: 'supabase', userId: data.user.id, profile });
    res.cookies.delete(DEMO_SANDBOX_COOKIE);
    return res;
  }

  // Graceful local fallback when Supabase env is not configured yet
  const res = NextResponse.json({
    ok: true,
    mode: 'demo-sandbox',
    userId: '00000000-0000-4000-8000-000000000001',
    message: 'Supabase env belum diisi; masuk ke mode sandbox lokal.',
  });
  res.cookies.set(DEMO_SANDBOX_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
