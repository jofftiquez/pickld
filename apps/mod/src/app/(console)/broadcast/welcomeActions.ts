'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import type { WelcomeResult } from '~/lib/welcomeEmails';
import { freshSupabase } from '~/lib/supabase';

/** Turns welcome emails on for members who become active from now, or off (welcome_emails_set, 0192; founders). */
export async function setWelcomeEmails(_prev: WelcomeResult | null, form: FormData): Promise<WelcomeResult> {
  const on = form.get('on') === 'true';
  const { error } = await (await freshSupabase()).rpc('welcome_emails_set', { p_on: on });
  revalidatePath('/broadcast');
  if (error) return { result: error.code === '42501' ? 'not_founder' : 'unknown' };
  return { result: on ? 'on' : 'off' };
}

/** Lets members from before the start join a few a day, or stops adding them (welcome_existing_set, 0192). */
export async function setWelcomeExisting(_prev: WelcomeResult | null, form: FormData): Promise<WelcomeResult> {
  const on = form.get('on') === 'true';
  const { error } = await (await freshSupabase()).rpc('welcome_existing_set', { p_on: on });
  revalidatePath('/broadcast');
  if (error) return { result: error.code === '42501' ? 'not_founder' : 'unknown' };
  return { result: on ? 'existing_on' : 'existing_off' };
}

/** Sends every welcome email and variant to the founder, with sample numbers (fn:welcome-email { test: true }). */
export async function testWelcomeEmails(): Promise<WelcomeResult> {
  const { data, error } = await (await freshSupabase()).functions.invoke('welcome-email', { body: { test: true } });
  if (!error) {
    const sent = z.object({ data: z.object({ sent: z.number() }) }).safeParse(data).data?.data.sent;
    return sent === undefined ? { result: 'unknown' } : { result: 'test_sent', sent };
  }
  const context = (error as { context?: unknown }).context;
  const reply = context instanceof Response ? await context.json().catch(() => null) : null;
  const code = z
    .object({ error: z.object({ code: z.enum(['not_founder', 'email_not_configured', 'send_failed']) }) })
    .safeParse(reply).data?.error.code;
  return { result: code ?? 'unknown' };
}
