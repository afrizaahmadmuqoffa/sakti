import { NextResponse } from 'next/server';
import { generateWeatherAdvice } from '@/lib/ai/router';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getSessionContext } from '@/lib/supabase/server';
import { aiWeatherAdviceInputSchema } from '@/lib/validators/schemas';
import { getWeatherByAdm4, type WeatherResponsePayload } from '@/lib/weather/bmkg';

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit(`ai:weather-advice:${session.userId}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan saran cuaca AI. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Payload JSON tidak valid.' }, { status: 400 });
  }

  const parsed = aiWeatherAdviceInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Data lokasi dan komoditas tidak valid.', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  let weather: WeatherResponsePayload;
  try {
    weather = await getWeatherByAdm4(input.adm4);
  } catch {
    return NextResponse.json(
      { error: 'Prakiraan cuaca BMKG belum bisa dimuat.' },
      { status: 502 }
    );
  }

  const result = await generateWeatherAdvice(weather, {
    commodity: input.commodity,
    villageName: input.villageName,
    regency: input.regency,
  });
  if (result.errors.length > 0) {
    console.warn('[ai-weather-advice] fallback used:', result.errors);
  }

  return NextResponse.json({
    ok: true,
    provider: result.provider,
    data: result.data,
    generatedAt: new Date().toISOString(),
  });
}
