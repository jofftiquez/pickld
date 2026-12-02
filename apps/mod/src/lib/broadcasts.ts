import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

export const CHANNELS = ['email', 'push'] as const;
export type Channel = (typeof CHANNELS)[number];
export const AUDIENCES = { email: ['members', 'waitlist', 'me'], push: ['members', 'me'] } as const;
export type Audience = 'members' | 'waitlist' | 'me';
/** The limits fn:broadcast and the broadcasts table (0189) check too. */
export const LIMITS = { email: { subject: 150, body: 10000 }, push: { subject: 60, body: 180 } } as const;

export const SEND_ERRORS = ['not_founder', 'no_profile', 'email_not_configured', 'invalid_input', 'unknown'] as const;
export type SendResult =
  | { result: 'sent'; channel: Channel; sent: number; left: number; total?: number }
  | { result: 'send_failed'; sent: number }
  | { result: (typeof SEND_ERRORS)[number] };

const Audiences = z.object({ email_members: z.number(), email_waitlist: z.number(), push_members: z.number() });
export type AudienceCounts = z.infer<typeof Audiences>;

/** How many people each audience reaches now (mod_broadcast_audiences, 0189; moderators). */
export async function loadAudiences(client: SupabaseClient): Promise<AudienceCounts> {
  const { data, error } = await client.rpc('mod_broadcast_audiences');
  if (error) throw new Error(error.message);
  return Audiences.parse(data);
}

const Broadcast = z.object({
  id: z.uuid(),
  channel: z.enum(CHANNELS),
  audience: z.enum(['members', 'waitlist', 'me']),
  subject: z.string(),
  created_at: z.string(),
  author: z.string().nullable(),
  total: z.number(),
  sent: z.number(),
  waiting: z.number(),
  skipped: z.number(),
});
export type Broadcast = z.infer<typeof Broadcast>;

/** The latest broadcasts, newest first, with how far each got (mod_broadcasts, 0189; moderators). */
export async function loadBroadcasts(client: SupabaseClient): Promise<Broadcast[]> {
  const { data, error } = await client.rpc('mod_broadcasts', { p_limit: 20 });
  if (error) throw new Error(error.message);
  return z.array(Broadcast).parse(data);
}
