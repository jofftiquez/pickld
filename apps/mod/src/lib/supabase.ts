import { createServerClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

import { env } from './env';

/** A Supabase client acting as the signed-in moderator; the session lives in cookies (@supabase/ssr). */
export async function supabase() {
  const jar = await cookies();
  const { SUPABASE_URL, SUPABASE_ANON_KEY } = env();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server Components can't set cookies; src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/**
 * The same client with a newly issued access token, for founder actions: Postgres reads `founder` from the token's
 * app_metadata, and a token issued before the flag was set doesn't carry it until it's refreshed. Only server
 * actions may call this, since they can save the rotated refresh token to the cookies.
 */
export async function freshSupabase() {
  const client = await supabase();
  await client.auth.refreshSession();
  return client;
}

/** Same check as public.is_moderator(): the role in app_metadata, which only the service role can set. */
export function isModerator(user: User | null): boolean {
  return user?.app_metadata?.role === 'moderator';
}
