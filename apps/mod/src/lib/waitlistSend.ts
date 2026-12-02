import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { freshSupabase } from './supabase';
import { SEND_ERRORS, type SendResult } from './waitlist';

const Sent = z.object({ sent: z.number(), total: z.number() });

/**
 * Calls fn:waitlist-send (INV-09) as the founder's own session, then reloads `path`. The function and Postgres let
 * only founders send, and each person gets one working code at a time. Server actions only (freshSupabase).
 */
export async function sendInviteCodes(
  body: { count: number; resendExpired: boolean } | { emails: string[] } | { user: string },
  path: string,
): Promise<SendResult> {
  const { data, error } = await (await freshSupabase()).functions.invoke('waitlist-send', { body });
  revalidatePath(path);
  if (!error) {
    const sent = Sent.safeParse((data as { data?: unknown } | null)?.data).data;
    return sent ? { result: 'sent', ...sent } : { result: 'unknown' };
  }
  // A refusal comes back as a non-2xx answer with { error: { code, details? } }.
  const context = (error as { context?: unknown }).context;
  const reply = context instanceof Response ? await context.json().catch(() => null) : null;
  const failed = z.object({ error: z.object({ code: z.literal('send_failed'), details: Sent }) }).safeParse(reply).data;
  if (failed) return { result: 'send_failed', ...failed.error.details };
  const code = z.object({ error: z.object({ code: z.enum(SEND_ERRORS) }) }).safeParse(reply).data?.error.code;
  return { result: code ?? 'unknown' };
}
