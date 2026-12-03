import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

/** The welcome email steps (0193), in the order they go out. */
export const WELCOME_STEPS = [
  'first_jar',
  'fresh_jar',
  'publish',
  'people',
  'first_week',
  'story_start',
  'story_back',
  'story_why',
  'story_mission',
] as const;

const Status = z.object({
  from: z.string().nullable(),
  cap: z.number(),
  sent_today: z.number(),
  existing: z.boolean(),
  existing_per_day: z.number(),
  existing_started: z.number(),
  existing_waiting: z.number(),
  steps: z.record(z.string(), z.object({ sent: z.number(), skipped: z.number() })),
});
export type WelcomeStatus = z.infer<typeof Status>;

export type WelcomeResult =
  | { result: 'on' | 'off' | 'existing_on' | 'existing_off' }
  | { result: 'test_sent'; sent: number }
  | { result: 'not_founder' | 'email_not_configured' | 'send_failed' | 'unknown' };

/** Whether welcome emails are on, the daily cap and what each step did (mod_welcome_emails, 0193; moderators). */
export async function loadWelcomeEmails(client: SupabaseClient): Promise<WelcomeStatus> {
  const { data, error } = await client.rpc('mod_welcome_emails');
  if (error) throw new Error(error.message);
  return Status.parse(data);
}
