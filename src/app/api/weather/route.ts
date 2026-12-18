import { NextResponse } from 'next/server';
import { getSessionContext } from '@/lib/supabase/server';
import { ADM4_REGEX } from '@/lib/validators/schemas';
import { getWeatherByAdm4 } from '@/lib/weather/bmkg';

export async function GET(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const adm4 = (searchParams.get('adm4') ?? '33.14.09.2001').trim();
  if (!ADM4_REGEX.test(adm4)) {
    return NextResponse.json(
      { error: 'Format kode ADM4 tidak valid (contoh: 33.14.09.2001).' },
      { status: 400 }
    );
  }

  const weather = await getWeatherByAdm4(adm4);
  return NextResponse.json({ ok: true, weather });
}
