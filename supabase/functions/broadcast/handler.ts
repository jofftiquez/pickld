// fn:broadcast (0189). The console's Broadcast page calls this with the founder's own JWT.
//   * A push is saved with broadcast_create() and goes out with fn:send-push's minute job, which keeps quiet
//     hours and Take a break; this function only queues it.
//   * An email is saved the same way, then sent here through Resend, 100 to a request: broadcast_email_take()
//     hands out who hasn't had it and broadcast_email_mark() records each batch after Resend took it. A failed
//     request (often the Free plan's 100 a day) stops the send; { broadcastId } continues it later. Each request
//     carries an idempotency key made from the broadcast and its addresses, so a retried batch isn't sent twice.
//
// POST { channel: 'email', audience: 'members' | 'waitlist' | 'me', subject: 1–150, body: 1–10000 }
//    | { channel: 'push', audience: 'members' | 'me', subject (the title): 1–60, body: 1–180 }
//    | { broadcastId }                                             (Authorization: Bearer <founder JWT>)
//   → { data: { id, channel, total?, sent, left } }   push: sent 0, left = queued; total only for a new broadcast
//   → { error: { code, message } }   400 invalid, 401 signed out, 403 not_founder or no_profile, 405 method,
//                                    502 send_failed (details: { id, sent }), 503 email_not_configured
import { z } from '../_shared/deps.ts';
import { bearerToken, fail, ok, readJson } from '../_shared/http.ts';
import type { OutgoingEmail } from '../waitlist-send/handler.ts';
import { type Audience, broadcastEmail } from './email.ts';

export const broadcastInput = z.union([
  z.strictObject({
    channel: z.literal('email'),
    audience: z.enum(['members', 'waitlist', 'me']),
    subject: z.string().trim().min(1).max(150),
    body: z.string().trim().min(1).max(10000),
  }),
  z.strictObject({
    channel: z.literal('push'),
    audience: z.enum(['members', 'me']),
    subject: z.string().trim().min(1).max(60),
    body: z.string().trim().min(1).max(180),
  }),
  z.strictObject({ broadcastId: z.uuid() }),
]);
export type BroadcastInput = z.infer<typeof broadcastInput>;
type NewBroadcast = Exclude<BroadcastInput, { broadcastId: string }>;

/** Postgres refused the founder (invite_founder, 0143). */
export class Refused extends Error {
  constructor(readonly code: 'not_founder' | 'no_profile') {
    super(code);
  }
}

export interface Recipient {
  email: string;
  subject: string;
  body: string;
  audience: Audience;
}

export type BroadcastEmailOut = OutgoingEmail & { reply_to: string; headers: Record<string, string> };

export interface BroadcastDeps {
  isFounder: (jwt: string) => Promise<boolean | null>;
  create: (jwt: string, input: NewBroadcast) => Promise<{ id: string; total: number }>;
  take: (jwt: string, id: string, limit: number) => Promise<Recipient[]>;
  /** Returns how many recipients of the broadcast are still waiting. */
  mark: (jwt: string, id: string, emails: string[]) => Promise<number>;
  email: () => { apiKey: string; from: string } | null;
  send: (apiKey: string, emails: BroadcastEmailOut[], idempotencyKey: string) => Promise<void>;
}

export const BATCH = 100;
/** Batches per call, so one call stays well inside the Edge Function time limit; the console offers Continue. */
export const MAX_BATCHES = 50;

async function batchKey(id: string, emails: string[]): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}:${[...emails].sort().join(',')}`));
  return 'broadcast-' + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function refused(e: unknown): Response | null {
  if (!(e instanceof Refused)) return null;
  return e.code === 'no_profile'
    ? fail(403, 'no_profile', 'Founders need a Pickld profile to send. Sign up in the app first.')
    : fail(403, 'not_founder', 'Only founders can send broadcasts.');
}

export async function handleBroadcast(req: Request, deps: BroadcastDeps): Promise<Response> {
  if (req.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.');
  const jwt = bearerToken(req);
  if (!jwt) return fail(401, 'unauthorized', 'Sign in first.');
  const founder = await deps.isFounder(jwt);
  if (founder === null) return fail(401, 'unauthorized', 'Sign in first.');
  if (!founder) return fail(403, 'not_founder', 'Only founders can send broadcasts.');

  const parsed = broadcastInput.safeParse(await readJson(req));
  if (!parsed.success) return fail(400, 'invalid_input', 'Check the audience, the subject and the message.');
  const input = parsed.data;
  const config = 'channel' in input && input.channel === 'push' ? null : deps.email();
  if ((!('channel' in input) || input.channel === 'email') && !config) {
    return fail(503, 'email_not_configured', 'Email isn’t set up yet (RESEND_API_KEY and EMAIL_FROM).');
  }

  let id: string;
  let total: number | undefined;
  try {
    if ('broadcastId' in input) {
      id = input.broadcastId;
    } else {
      ({ id, total } = await deps.create(jwt, input));
      if (input.channel === 'push') return ok({ id, channel: 'push', total, sent: 0, left: total });
    }

    let sent = 0;
    let left = 0;
    for (let i = 0; i < MAX_BATCHES; i += 1) {
      const rows = await deps.take(jwt, id, BATCH);
      if (rows.length === 0) {
        left = 0;
        break;
      }
      const emails = rows.map((r) => ({
        from: config!.from,
        to: [r.email],
        ...broadcastEmail(r.subject, r.body, r.audience),
      }));
      try {
        await deps.send(config!.apiKey, emails, await batchKey(id, rows.map((r) => r.email)));
      } catch (e) {
        console.error('broadcast: batch failed', e instanceof Error ? e.message : e);
        return fail(502, 'send_failed', `Sent ${sent}, then the email service stopped. Continue later.`, { id, sent });
      }
      left = await deps.mark(jwt, id, rows.map((r) => r.email));
      sent += rows.length;
      if (left === 0) break;
    }
    return ok({ id, channel: 'email', ...(total === undefined ? {} : { total }), sent, left });
  } catch (e) {
    const answer = refused(e);
    if (answer) return answer;
    throw e;
  }
}
