// fn:waitlist-send (INV-09, FR-INV-04). The console's "Send codes" (the earliest N) and "Send code to selected" (the
// emails a founder ticked on the list) call this with the founder's own JWT, and so does a user page's "Email an
// invite code" (one waiting account). waitlist_release() (0143) picks the earliest people who still need a code,
// waitlist_release_to() (0183) the ticked ones who still need one, or user_invite_release() (0190) the account if
// it still needs one, and gives each one a code; this function emails them through Resend, 100 to a request, and
// after each request waitlist_mark_sent() (or user_invite_mark_sent()) records them and starts their codes' 14 days.
// If a request fails, the rest keep their codes unsent, and the next send hands the same codes out again. Each
// request carries an idempotency key made from its codes, so retrying a request Resend already took sends nothing
// twice.
//
// POST { count: 1–500, resendExpired?: boolean } | { emails: 1–100 } | { user: uuid }
//      (Authorization: Bearer <founder JWT>)
//   → { data: { sent, total } }   total: how many got a code; ticked emails and accounts that don't need one are
//                                 left out
//   → { error: { code, message } }   400 invalid, 401 signed out, 403 not_founder or no_profile, 405 method,
//                                    502 send_failed (details: { sent, total }), 503 email_not_configured
import { z } from '../_shared/deps.ts';
import { bearerToken, fail, ok, readJson } from '../_shared/http.ts';
import { inviteEmail } from './email.ts';

export const sendInput = z.union([
  z.strictObject({ count: z.number().int().min(1).max(500), resendExpired: z.boolean().optional() }),
  z.strictObject({ emails: z.array(z.string().trim().min(3).max(254)).min(1).max(100) }),
  z.strictObject({ user: z.uuid() }),
]);

/**
 * Postgres refused the founder (invite_founder, 0143): `not_founder` when the token lacks the flag, `no_profile`
 * when the account has no Pickld profile, which audit rows and the codes it makes need.
 */
export class Refused extends Error {
  constructor(readonly code: 'not_founder' | 'no_profile') {
    super(code);
  }
}

export interface Released {
  email: string;
  code: string;
  expires_at: string;
}

export interface OutgoingEmail {
  from: string;
  to: string[];
  subject: string;
  html: string;
  text: string;
}

export interface WaitlistSendDeps {
  /** Whether the JWT belongs to a founder (a moderator with app_metadata.founder = true); null when it's invalid. */
  isFounder: (jwt: string) => Promise<boolean | null>;
  release: (jwt: string, count: number, resendExpired: boolean) => Promise<Released[]>;
  releaseTo: (jwt: string, emails: string[]) => Promise<Released[]>;
  markSent: (jwt: string, emails: string[]) => Promise<number>;
  /** user_invite_release() and user_invite_mark_sent() (0190): one waiting account, by id. */
  releaseUser: (jwt: string, user: string) => Promise<Released[]>;
  markUserSent: (jwt: string, user: string) => Promise<number>;
  email: () => { apiKey: string; from: string } | null;
  site: () => string;
  /** Sends one batch; throws when the service refuses it. */
  send: (apiKey: string, emails: OutgoingEmail[], idempotencyKey: string) => Promise<void>;
}

export const BATCH = 100;

async function batchKey(codes: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode([...codes].sort().join(',')));
  return 'waitlist-' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** One request to Resend's batch endpoint (at most 100 emails). */
export async function sendWithResend(
  apiKey: string,
  emails: OutgoingEmail[],
  idempotencyKey: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const res = await fetcher('https://api.resend.com/emails/batch', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${apiKey}`,
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey,
    },
    body: JSON.stringify(emails),
  });
  if (!res.ok) throw new Error(`resend: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

export async function handleWaitlistSend(req: Request, deps: WaitlistSendDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.');
  const jwt = bearerToken(req);
  if (!jwt) return fail(401, 'unauthorized', 'Sign in first.');
  const founder = await deps.isFounder(jwt);
  if (founder === null) return fail(401, 'unauthorized', 'Sign in first.');
  if (!founder) return fail(403, 'not_founder', 'Only founders can send waitlist codes.');

  const input = sendInput.safeParse(await readJson(req));
  if (!input.success) {
    return fail(400, 'invalid_input', 'Send 1 to 500 codes, 1 to 100 picked emails, or one account, at a time.');
  }
  const config = deps.email();
  if (!config) return fail(503, 'email_not_configured', 'Email isn’t set up yet (RESEND_API_KEY and EMAIL_FROM).');

  const body = input.data;
  let rows: Released[];
  try {
    rows = 'user' in body
      ? await deps.releaseUser(jwt, body.user)
      : 'emails' in body
      ? await deps.releaseTo(jwt, body.emails)
      : await deps.release(jwt, body.count, body.resendExpired ?? false);
  } catch (e) {
    if (!(e instanceof Refused)) throw e;
    return e.code === 'no_profile'
      ? fail(403, 'no_profile', 'Founders need a Pickld profile to send codes. Sign up in the app first.')
      : fail(403, 'not_founder', 'Only founders can send waitlist codes.');
  }
  const site = deps.site();
  // Someone sent a code from their user page already has an account; the waitlist email would thank them for
  // joining the waitlist.
  const audience = 'user' in body ? 'account' : 'waitlist';
  let sent = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    const emails = chunk.map((r) => ({
      from: config.from,
      to: [r.email],
      ...inviteEmail(r.code, r.expires_at, site, audience),
    }));
    try {
      await deps.send(config.apiKey, emails, await batchKey(chunk.map((r) => r.code)));
    } catch (e) {
      console.error('waitlist-send: batch failed', e instanceof Error ? e.message : e);
      return fail(502, 'send_failed', `Sent ${sent} of ${rows.length}. The rest keep their codes for the next send.`, {
        sent,
        total: rows.length,
      });
    }
    sent += 'user' in body
      ? await deps.markUserSent(jwt, body.user)
      : await deps.markSent(jwt, chunk.map((r) => r.email));
  }
  return ok({ sent, total: rows.length });
}
