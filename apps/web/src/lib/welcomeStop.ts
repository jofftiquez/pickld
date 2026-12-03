import { z } from 'zod';

import { env } from './env';

// Stopping the welcome emails (0193) from the link in one: welcome_email_stop(token) with the anon key. The token
// is the secret; it belongs to one member and does nothing else.

const token = z.uuid();

/** The token from a stop link, or null if it isn't one. */
export function stopToken(raw: unknown): string | null {
  return token.safeParse(typeof raw === 'string' ? raw.trim() : raw).data ?? null;
}

/** True when the token belonged to someone and their emails are now off. */
export async function stopWelcomeEmails(t: string): Promise<boolean> {
  const config = env();
  if (!config) return false;
  const res = await fetch(`${config.SUPABASE_URL}/rest/v1/rpc/welcome_email_stop`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: config.SUPABASE_ANON_KEY,
      authorization: `Bearer ${config.SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ p_token: t }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`welcome_email_stop answered ${res.status}`);
  return (await res.json()) === true;
}
