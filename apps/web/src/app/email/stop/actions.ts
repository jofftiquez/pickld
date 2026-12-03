'use server';

import { redirect } from 'next/navigation';

import { stopToken, stopWelcomeEmails } from '~/lib/welcomeStop';

/** The Stop button on pickld.me/email/stop. */
export async function stopEmails(form: FormData): Promise<never> {
  const t = stopToken(form.get('t'));
  const stopped = t ? await stopWelcomeEmails(t) : false;
  redirect(`/email/stop?status=${stopped ? 'stopped' : 'invalid'}`);
}
