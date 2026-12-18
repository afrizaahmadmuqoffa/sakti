import { NextResponse } from 'next/server';
import {
  extractTransactionFromTranscript,
  parseVoiceWithFallback,
} from '@/lib/ai/router';
import { detectAudioMagicBytes, MAX_MEDIA_BYTES } from '@/lib/security/magic-bytes';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { getSessionContext } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit(`ai:voice:${session.userId}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan catat suara. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    let body: { transcript?: unknown };
    try {
      body = (await request.json()) as { transcript?: unknown };
    } catch {
      return NextResponse.json({ error: 'JSON tidak valid.' }, { status: 400 });
    }

    const transcript = typeof body.transcript === 'string' ? body.transcript.trim() : '';
    if (transcript.length < 3 || transcript.length > 1000) {
      return NextResponse.json(
        { error: 'Transkrip suara harus 3 hingga 1000 karakter.' },
        { status: 400 }
      );
    }

    const data = await extractTransactionFromTranscript(transcript);
    if (!data) {
      return NextResponse.json({
        ok: false,
        provider: 'manual-fallback',
        fallbackManual: true,
        data: null,
        errors: ['Nominal transaksi tidak ditemukan pada transkrip.'],
      });
    }
    return NextResponse.json({
      ok: true,
      provider: 'transcript-extraction',
      fallbackManual: false,
      data,
      errors: [],
    });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Permintaan suara tidak valid.' }, { status: 400 });
  }

  const transcriptHintRaw = formData.get('transcript');
  const transcriptHint =
    typeof transcriptHintRaw === 'string' ? transcriptHintRaw.trim() : '';

  // Use the visible/edited transcript directly when already available
  if (transcriptHint.length >= 3 && transcriptHint.length <= 1000) {
    const data = await extractTransactionFromTranscript(transcriptHint);
    if (!data) {
      return NextResponse.json({
        ok: false,
        provider: 'manual-fallback',
        fallbackManual: true,
        data: null,
        errors: ['Nominal transaksi tidak ditemukan pada transkrip.'],
      });
    }
    return NextResponse.json({
      ok: true,
      provider: 'web-speech-transcript',
      fallbackManual: false,
      data,
      errors: [],
    });
  }

  const audioFile = formData.get('audio') ?? formData.get('file');
  if (!(audioFile instanceof File) || audioFile.size === 0) {
    return NextResponse.json({ error: 'File rekaman suara wajib dikirim.' }, { status: 400 });
  }

  if (audioFile.size > MAX_MEDIA_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran rekaman suara melebihi batas maksimal 5MB.' },
      { status: 413 }
    );
  }

  const bytes = new Uint8Array(await audioFile.arrayBuffer());
  const detectedMime = detectAudioMagicBytes(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      { error: 'Format audio tidak valid (gunakan WebM, OGG, MP4/M4A, MP3, atau WAV).' },
      { status: 400 }
    );
  }

  const result = await parseVoiceWithFallback(bytes, detectedMime);
  if (!result.ok && result.errors.length > 0) {
    console.error('[parse-voice] AI providers failed:', result.errors);
  }
  return NextResponse.json(result);
}
