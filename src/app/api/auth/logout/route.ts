import { NextResponse } from 'next/server';
import { createSupabaseServerClient, DEMO_SANDBOX_COOKIE } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_SANDBOX_COOKIE);
  return res;
}
