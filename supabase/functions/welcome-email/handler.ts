// fn:welcome-email (0193). Called every 15 minutes by a Supabase Cron job with the x-welcome-secret header
// (WELCOME_EMAIL_SECRET). welcome_email_take() settles the steps to skip and claims up to 100 that are due now
// within the day's cap; they go to Resend as one batch with an idempotency key made from the members and steps,
// so a retried batch isn't sent twice. If Resend refuses a batch, welcome_email_release() makes those steps due
// again for the next run (they drop 6 hours after their time) and the run stops.
//
// A founder can also send every email to themselves to check them: POST { test: true } with their own JWT. That
// uses sample numbers, records nothing and has a stop link that matches nobody.
//
// POST {}  (x-welcome-secret: …)                           → { data: { sent } }
// POST { test: true }  (Authorization: Bearer <founder JWT>) → { data: { sent } }
//   → { error: { code, message } }   400 invalid, 401 wrong secret or signed out, 403 not_founder, 405 method,
//                                    502 send_failed (details: { sent }), 503 email_not_configured
import { z } from '../_shared/deps.ts';
import { bearerToken, fail, ok, readJson } from '../_shared/http.ts';
import type { OutgoingEmail } from '../waitlist-send/handler.ts';
import { type Step, STEPS, welcomeEmail, type WelcomeFacts } from './email.ts';

/** A step claimed by welcome_email_take(). */
export interface Due {
  user_id: string;
  step: Step;
  email: string;
  name: string;
  token: string;
  moments: number;
  days: number;
  invites_unlocked: boolean;
  existing: boolean;
}

export type WelcomeEmailOut = OutgoingEmail & { reply_to: string; headers: Record<string, string> };

export interface WelcomeDeps {
  secret: () => string;
  take: (limit: number) => Promise<Due[]>;
  release: (users: string[], steps: Step[]) => Promise<void>;
  /** The founder's email and display name; null when signed out, false when not a founder. */
  founder: (jwt: string) => Promise<{ email: string; name: string } | null | false>;
  email: () => { apiKey: string; from: string } | null;
  send: (apiKey: string, emails: WelcomeEmailOut[], idempotencyKey: string) => Promise<void>;
  site: () => string;
}

export const BATCH = 100;
/** Batches per run; the daily cap (0193) keeps real runs far below this. */
export const MAX_BATCHES = 5;
/** The stop link in a test email: a token that belongs to nobody. */
export const TEST_TOKEN = '00000000-0000-0000-0000-000000000000';

const testInput = z.strictObject({ test: z.literal(true) });

/** Same-length strings compared without an early exit. */
function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function batchKey(rows: { user_id: string; step: string }[]): Promise<string> {
  const ids = rows.map((r) => `${r.user_id}:${r.step}`).sort().join(',');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ids));
  return 'welcome-' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Every email and variant, with sample numbers: the founder's test. */
function samples(name: string): { step: Step; facts: WelcomeFacts }[] {
  const posted = { name, moments: 11, days: 4, invitesUnlocked: true };
  const none = { name, moments: 0, days: 0, invitesUnlocked: false };
  return [
    { step: 'first_jar', facts: none },
    { step: 'first_jar', facts: { ...posted, moments: 1, days: 1 } },
    { step: 'first_jar', facts: { ...none, existing: true } },
    ...STEPS.filter((s) => s !== 'first_jar' && s !== 'first_week').map((step) => ({ step, facts: posted })),
    { step: 'people', facts: { ...none, moments: 1, days: 1 } },
    { step: 'first_week', facts: posted },
    { step: 'first_week', facts: none },
  ];
}

async function sendTest(req: Request, jwt: string, deps: WelcomeDeps): Promise<Response> {
  const founder = await deps.founder(jwt);
  if (founder === null) return fail(401, 'unauthorized', 'Sign in first.');
  if (founder === false) return fail(403, 'not_founder', 'Only founders can send a test.');
  if (!testInput.safeParse(await readJson(req)).success) return fail(400, 'invalid_input', 'Send { test: true }.');
  const config = deps.email();
  if (!config) return fail(503, 'email_not_configured', 'Email isn’t set up yet (RESEND_API_KEY and EMAIL_FROM).');
  const site = deps.site();
  const emails = samples(founder.name).map(({ step, facts }, i) => {
    const e = welcomeEmail(step, facts, site, TEST_TOKEN);
    return { from: config.from, to: [founder.email], ...e, subject: `[Test ${i + 1}] ${e.subject}` };
  });
  try {
    await deps.send(config.apiKey, emails, `welcome-test-${crypto.randomUUID()}`);
  } catch (e) {
    console.error('welcome-email: test failed', e instanceof Error ? e.message : e);
    return fail(502, 'send_failed', 'The email service refused the test. Try again later.', { sent: 0 });
  }
  return ok({ sent: emails.length });
}

export async function handleWelcomeEmail(req: Request, deps: WelcomeDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.');
  const given = req.headers.get('x-welcome-secret');
  if (given === null) {
    const jwt = bearerToken(req);
    if (!jwt) return fail(401, 'unauthorized', 'Sign in first.');
    return sendTest(req, jwt, deps);
  }
  if (!sameSecret(given, deps.secret())) return fail(401, 'unauthorized', 'Wrong secret.');
  const config = deps.email();
  if (!config) return fail(503, 'email_not_configured', 'Email isn’t set up yet (RESEND_API_KEY and EMAIL_FROM).');

  const site = deps.site();
  let sent = 0;
  for (let i = 0; i < MAX_BATCHES; i += 1) {
    const rows = await deps.take(BATCH);
    if (rows.length === 0) break;
    const emails = rows.map((r) => ({
      from: config.from,
      to: [r.email],
      ...welcomeEmail(
        r.step,
        { name: r.name, moments: r.moments, days: r.days, invitesUnlocked: r.invites_unlocked, existing: r.existing },
        site,
        r.token,
      ),
    }));
    try {
      await deps.send(config.apiKey, emails, await batchKey(rows));
    } catch (e) {
      console.error('welcome-email: batch failed', e instanceof Error ? e.message : e);
      await deps.release(rows.map((r) => r.user_id), rows.map((r) => r.step));
      return fail(502, 'send_failed', `Sent ${sent}, then the email service stopped.`, { sent });
    }
    sent += rows.length;
    if (rows.length < BATCH) break;
  }
  return ok({ sent });
}
