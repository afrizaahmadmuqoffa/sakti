import { NextResponse } from 'next/server';
import { parseReceiptWithFallback } from '@/lib/ai/router';
import { detectImageMagicBytes, MAX_MEDIA_BYTES } from '@/lib/security/magic-bytes';
import { checkRateLimit } from '@/lib/security/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { getSessionContext } from '@/lib/supabase/server';

export async function POST(request: Request) {
  const session = await getSessionContext();
  if (!session.authenticated || !session.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rl = checkRateLimit(`ai:receipt:${session.userId}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Terlalu banyak permintaan scan nota. Coba lagi sebentar.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSeconds) } }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Permintaan harus berupa multipart/form-data.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'File gambar nota wajib diunggah.' }, { status: 400 });
  }

  if (file.size > MAX_MEDIA_BYTES) {
    return NextResponse.json(
      { error: 'Ukuran gambar melebihi batas maksimal 5MB.' },
      { status: 413 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMagicBytes(bytes);
  if (!detectedMime) {
    return NextResponse.json(
      { error: 'Format gambar tidak dikenali. Gunakan JPG, PNG, atau WebP asli.' },
      { status: 400 }
    );
  }

  const result = await parseReceiptWithFallback(bytes, detectedMime);
  if (!result.ok && result.errors.length > 0) {
    console.error('[parse-receipt] AI providers failed:', result.errors);
  }

  let receiptPath: string | null = null;
  if (!session.isDemo && session.mode === 'supabase') {
    const admin = createSupabaseAdminClient();
    if (admin) {
      const ext = detectedMime === 'image/png' ? 'png' : detectedMime === 'image/webp' ? 'webp' : 'jpg';
      const storagePath = `${session.userId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await admin.storage
        .from('receipts')
        .upload(storagePath, bytes, { contentType: detectedMime, upsert: false });
      if (!uploadError) {
        receiptPath = storagePath;
      }
    }
  }

  return NextResponse.json({
    ok: result.ok,
    provider: result.provider,
    fallbackManual: result.fallbackManual,
    data: result.data,
    receiptPath,
    errors: result.errors,
  });
}
