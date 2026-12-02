'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { AUDIENCES, LIMITS, SEND_ERRORS, type SendResult } from '~/lib/broadcasts';
import { freshSupabase } from '~/lib/supabase';

const NewBroadcast = z.union([
  z.object({
    channel: z.literal('email'),
    audience: z.enum(AUDIENCES.email),
    subject: z.string().trim().min(1).max(LIMITS.email.subject),
    body: z.string().trim().min(1).max(LIMITS.email.body),
  }),
  z.object({
    channel: z.literal('push'),
    audience: z.enum(AUDIENCES.push),
    subject: z.string().trim().min(1).max(LIMITS.push.subject),
    body: z.string().trim().min(1).max(LIMITS.push.body),
  }),
]);

/**
 * Sends an email or queues a push (0189) through fn:broadcast, as the moderator's own session: the function and
 * Postgres let only founders do it. Anything but a test to yourself needs the confirm box ticked.
 */
export async function sendBroadcast(_prev: SendResult | null, form: FormData): Promise<SendResult> {
  const parsed = NewBroadcast.safeParse({
    channel: form.get('channel'),
    audience: form.get('audience'),
    subject: form.get('subject'),
    body: form.get('body'),
  });
  if (!parsed.success) return { result: 'invalid_input' };
  if (parsed.data.audience !== 'me' && form.get('confirm') !== 'on') return { result: 'invalid_input' };
  return invoke(parsed.data);
}

/** Sends the rest of an email broadcast that stopped (often at the email service's daily limit). */
export async function continueBroadcast(_prev: SendResult | null, form: FormData): Promise<SendResult> {
  const id = z.uuid().safeParse(form.get('id'));
  if (!id.success) return { result: 'invalid_input' };
  return invoke({ broadcastId: id.data });
}

const Sent = z.object({
  channel: z.enum(['email', 'push']),
  sent: z.number(),
  left: z.number(),
  total: z.number().optional(),
});

async function invoke(body: object): Promise<SendResult> {
  const { data, error } = await (await freshSupabase()).functions.invoke('broadcast', { body });
  revalidatePath('/broadcast');
  if (!error) {
    const sent = Sent.safeParse((data as { data?: unknown } | null)?.data).data;
    return sent ? { result: 'sent', ...sent } : { result: 'unknown' };
  }
  // A refusal comes back as a non-2xx answer with { error: { code, details? } }.
  const context = (error as { context?: unknown }).context;
  const reply = context instanceof Response ? await context.json().catch(() => null) : null;
  const failed = z
    .object({ error: z.object({ code: z.literal('send_failed'), details: z.object({ sent: z.number() }) }) })
    .safeParse(reply).data;
  if (failed) return { result: 'send_failed', sent: failed.error.details.sent };
  const code = z.object({ error: z.object({ code: z.enum(SEND_ERRORS) }) }).safeParse(reply).data?.error.code;
  return { result: code ?? 'unknown' };
}
