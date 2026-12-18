import { NextResponse } from 'next/server';
import { resolveRegionHierarchy } from '@/lib/regions-server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const data = await resolveRegionHierarchy({
    provinceCode: searchParams.get('provinceCode') ?? undefined,
    regencyCode: searchParams.get('regencyCode') ?? undefined,
    districtCode: searchParams.get('districtCode') ?? undefined,
    adm4: searchParams.get('adm4') ?? undefined,
    province: searchParams.get('province') ?? undefined,
    regency: searchParams.get('regency') ?? undefined,
    district: searchParams.get('district') ?? undefined,
  });

  return NextResponse.json(
    { ok: true, ...data },
    {
      headers: {
        'Cache-Control': 'public, max-age=86400, s-maxage=86400',
      },
    }
  );
}
