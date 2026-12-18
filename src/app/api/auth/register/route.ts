import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { farmerProfiles } from '@/db/schema';
import { checkRateLimit, getClientIp } from '@/lib/security/rate-limit';
import { createSupabaseServerClient, DEMO_SANDBOX_COOKIE } from '@/lib/supabase/server';
import { identifierToAuthEmail, registerSchema } from '@/lib/validators/schemas';

export async function POST(request: Request) {
  const rl = checkRateLimit(`auth-register:${getClientIp(request)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan pendaftaran. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Format JSON tidak valid.' }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { email, normalizedPhone } = identifierToAuthEmail(d.contact);
  const supabase = await createSupabaseServerClient();

  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: d.password,
      options: {
        data: {
          full_name: d.fullName,
          phone_number: normalizedPhone ?? d.contact,
          province_name: d.provinceName,
          regency_name: d.regencyName,
          district_name: d.districtName,
          village_name: d.villageName,
          bmkg_adm4_code: d.bmkgAdm4Code,
          primary_commodity: d.primaryCommodity,
        },
      },
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message ?? 'Pendaftaran gagal. Pastikan kontak belum terdaftar.' },
        { status: 400 }
      );
    }

    const db = getDb();
    if (db) {
      try {
        await db
          .insert(farmerProfiles)
          .values({
            id: data.user.id,
            fullName: d.fullName,
            phoneNumber: normalizedPhone,
            villageName: d.villageName,
            districtName: d.districtName,
            regencyName: d.regencyName,
            provinceName: d.provinceName,
            bmkgAdm4Code: d.bmkgAdm4Code,
            primaryCommodity: d.primaryCommodity,
            isDemoAccount: false,
          })
          .onConflictDoNothing();
      } catch {
        // Proceed cleanly even if Postgres schema/seed is still pending
      }
    }

    const res = NextResponse.json({ ok: true, mode: 'supabase', userId: data.user.id });
    res.cookies.delete(DEMO_SANDBOX_COOKIE);
    return res;
  }

  const res = NextResponse.json({
    ok: true,
    mode: 'demo-sandbox',
    userId: '00000000-0000-4000-8000-000000000001',
    profile: {
      fullName: d.fullName,
      phone: normalizedPhone ?? d.contact,
      commodity: d.primaryCommodity,
      province: d.provinceName,
      regency: d.regencyName,
      district: d.districtName,
      villageName: d.villageName,
      adm4: d.bmkgAdm4Code,
    },
  });
  res.cookies.set(DEMO_SANDBOX_COOKIE, '1', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}
