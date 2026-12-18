import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { isSupabaseConfigured } from './env';

export async function createSupabaseServerClient() {
  if (!isSupabaseConfigured()) return null;

  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Safe to ignore when called from Server Components without mutable cookies
          }
        },
      },
    }
  );
}

export const DEMO_SANDBOX_COOKIE = 'sakti_demo_session';

export async function getSessionContext() {
  const cookieStore = await cookies();
  const isDemoCookie = cookieStore.get(DEMO_SANDBOX_COOKIE)?.value === '1';

  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const isDemo =
        user.email === (process.env.DEMO_ACCOUNT_EMAIL ?? 'demo.slamet@saktitani.id') ||
        Boolean(user.user_metadata?.is_demo);
      return {
        authenticated: true as const,
        userId: user.id,
        email: user.email ?? '',
        isDemo,
        mode: 'supabase' as const,
        userMetadata: (user.user_metadata ?? {}) as Record<string, unknown>,
      };
    }
  }

  if (isDemoCookie) {
    return {
      authenticated: true as const,
      userId: '00000000-0000-4000-8000-000000000001',
      email: process.env.DEMO_ACCOUNT_EMAIL ?? 'demo.slamet@saktitani.id',
      isDemo: true,
      mode: 'demo-sandbox' as const,
      userMetadata: {} as Record<string, unknown>,
    };
  }

  return {
    authenticated: false as const,
    userId: null,
    email: null,
    isDemo: false,
    mode: 'none' as const,
    userMetadata: {} as Record<string, unknown>,
  };
}
