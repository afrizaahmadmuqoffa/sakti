import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { farmerProfiles } from '@/db/schema';
import { getSessionContext } from '@/lib/supabase/server';
import { normalizePhoneToE164, profileUpdateSchema } from '@/lib/validators/schemas';
import { EMPTY_PROFILE } from '@/lib/demo-data';

export async function GET() {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const db = getDb();
  if (db && session.mode === 'supabase') {
    try {
      const rows = await db
        .select()
        .from(farmerProfiles)
        .where(eq(farmerProfiles.id, session.userId))
        .limit(1);
      if (rows[0]) {
        return NextResponse.json({ ok: true, profile: rows[0] });
      }
    } catch {
      // Fallback to auth metadata
    }
  }

  const meta = session.userMetadata ?? {};
  return NextResponse.json({
    ok: true,
    profile: {
      id: session.userId,
      fullName: String(meta.full_name ?? EMPTY_PROFILE.fullName),
      phoneNumber: String(meta.phone_number ?? EMPTY_PROFILE.phone),
      villageName: String(meta.village_name ?? EMPTY_PROFILE.villageName),
      districtName: String(meta.district_name ?? EMPTY_PROFILE.district),
      regencyName: String(meta.regency_name ?? EMPTY_PROFILE.regency),
      provinceName: String(meta.province_name ?? EMPTY_PROFILE.province),
      bmkgAdm4Code: String(meta.bmkg_adm4_code ?? EMPTY_PROFILE.adm4),
      primaryCommodity: String(meta.primary_commodity ?? EMPTY_PROFILE.commodity),
      isDemoAccount: false,
    },
  });
}

export async function PATCH(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'JSON tidak valid.' }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  // Isolate multi-jury demo edits locally (PRD 12.3 Opsi A)
  if (session.isDemo) {
    return NextResponse.json({ ok: true, isolatedDemo: true, profile: d });
  }

  const db = getDb();
  if (db && session.mode === 'supabase') {
    const normalizedPhone = d.phoneNumber ? normalizePhoneToE164(d.phoneNumber) ?? d.phoneNumber : null;
    await db
      .update(farmerProfiles)
      .set({
        fullName: d.fullName,
        phoneNumber: normalizedPhone,
        primaryCommodity: d.primaryCommodity,
        provinceName: d.provinceName,
        regencyName: d.regencyName,
        districtName: d.districtName,
        villageName: d.villageName,
        bmkgAdm4Code: d.bmkgAdm4Code,
        updatedAt: new Date(),
      })
      .where(eq(farmerProfiles.id, session.userId));
  }

  return NextResponse.json({ ok: true, profile: d });
}
