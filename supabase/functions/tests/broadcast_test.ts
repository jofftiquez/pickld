// fn:broadcast (0189) with stub database calls and a stub email service. Who each audience reaches, marking and the
// push rules are pinned in pgTAP 189; this file covers who may send, input limits, push only queueing, email batches
// of 100, stopping at a failed batch and continuing it with the same idempotency key, and the email itself.
import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { broadcastEmail, REPLY_TO, UNSUBSCRIBE } from '../broadcast/email.ts';
import {
  type BroadcastDeps,
  type BroadcastEmailOut,
  handleBroadcast,
  MAX_BATCHES,
  type Recipient,
  Refused,
} from '../broadcast/handler.ts';

const ID = '7d1f6f0a-3c55-4a8e-9a43-2f3b9b6a1c01';
const EMAIL = { channel: 'email', audience: 'members', subject: 'Pickld 1.2', body: 'Update the app.' };
const PUSH = { channel: 'push', audience: 'members', subject: 'Update Pickld', body: 'A new version is in the store.' };

function setup(opts: { founder?: boolean | null; people?: number; failBatch?: number; email?: boolean; refuse?: Refused } = {}) {
  const pending: Recipient[] = Array.from({ length: opts.people ?? 3 }, (_, i) => ({
    email: `p${i}@example.com`,
    subject: 'Pickld 1.2',
    body: 'Update the app.',
    audience: 'members' as const,
  }));
  const calls = { created: [] as unknown[], batches: [] as { emails: BroadcastEmailOut[]; key: string }[], marked: [] as string[][] };
  let sends = 0;
  const deps: BroadcastDeps = {
    isFounder: () => Promise.resolve(opts.founder === undefined ? true : opts.founder),
    create: (_jwt, input) => {
      calls.created.push(input);
      if (opts.refuse) return Promise.reject(opts.refuse);
      return Promise.resolve({ id: ID, total: pending.length });
    },
    take: (_jwt, _id, limit) => Promise.resolve(pending.slice(0, limit)),
    mark: (_jwt, _id, emails) => {
      calls.marked.push(emails);
      for (const e of emails) pending.splice(pending.findIndex((p) => p.email === e), 1);
      return Promise.resolve(pending.length);
    },
    email: () => (opts.email === false ? null : { apiKey: 're_test', from: 'Pickld <hello@mail.pickld.me>' }),
    send: (_key, emails, key) => {
      calls.batches.push({ emails, key });
      sends += 1;
      return opts.failBatch === sends ? Promise.reject(new Error('resend: 429 daily_quota_exceeded')) : Promise.resolve();
    },
  };
  return { calls, deps, pending };
}

async function post(deps: BroadcastDeps, body: unknown, jwt: string | null = 'jwt', method = 'POST') {
  const res = await handleBroadcast(
    new Request('http://fn.local/broadcast', {
      method,
      headers: { 'content-type': 'application/json', ...(jwt ? { authorization: `Bearer ${jwt}` } : {}) },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }),
    deps,
  );
  // deno-lint-ignore no-explicit-any
  return { status: res.status, json: await res.json() as any };
}

Deno.test('only founders send, and nothing is saved before the checks pass', async () => {
  const signedOut = setup();
  assertEquals((await post(signedOut.deps, EMAIL, null)).status, 401);
  const badJwt = setup({ founder: null });
  assertEquals((await post(badJwt.deps, EMAIL)).status, 401);
  const moderator = setup({ founder: false });
  const r = await post(moderator.deps, PUSH);
  assertEquals([r.status, r.json.error.code], [403, 'not_founder']);
  assertEquals((await post(setup().deps, null, 'jwt', 'GET')).status, 405);
  for (
    const body of [
      { ...PUSH, audience: 'waitlist' },
      { ...PUSH, body: 'x'.repeat(181) },
      { ...PUSH, subject: 'x'.repeat(61) },
      { ...EMAIL, subject: '   ' },
      { ...EMAIL, audience: 'everyone' },
      { ...EMAIL, extra: true },
      { broadcastId: 'not-a-uuid' },
      { broadcastId: ID, channel: 'email' },
      null,
    ]
  ) {
    const s = setup();
    assertEquals((await post(s.deps, body)).status, 400, JSON.stringify(body));
    assertEquals(s.calls.created.length, 0);
  }
  for (const s of [signedOut, badJwt, moderator]) assertEquals(s.calls.created.length, 0);

  const noProfile = setup({ refuse: new Refused('no_profile') });
  const n = await post(noProfile.deps, EMAIL);
  assertEquals([n.status, n.json.error.code], [403, 'no_profile']);
});

Deno.test('a push is only queued for the minute job, and needs no email service', async () => {
  const s = setup({ email: false });
  const r = await post(s.deps, { ...PUSH, subject: '  Update Pickld ' });
  assertEquals([r.status, r.json.data], [200, { id: ID, channel: 'push', total: 3, sent: 0, left: 3 }]);
  assertEquals(s.calls.created, [PUSH], 'trimmed');
  assertEquals([s.calls.batches.length, s.calls.marked.length], [0, 0]);
});

Deno.test('without an email service no email broadcast is saved', async () => {
  const s = setup({ email: false });
  const r = await post(s.deps, EMAIL);
  assertEquals([r.status, r.json.error.code], [503, 'email_not_configured']);
  assertEquals(s.calls.created.length, 0);
});

Deno.test('email goes out in batches of 100, one address each, marked after each batch', async () => {
  const s = setup({ people: 250 });
  const r = await post(s.deps, EMAIL);
  assertEquals([r.status, r.json.data], [200, { id: ID, channel: 'email', total: 250, sent: 250, left: 0 }]);
  assertEquals(s.calls.batches.map((b) => b.emails.length), [100, 100, 50]);
  assertEquals(s.calls.marked.map((m) => m.length), [100, 100, 50]);
  const first = s.calls.batches[0].emails[0];
  assertEquals([first.to, first.from, first.subject], [['p0@example.com'], 'Pickld <hello@mail.pickld.me>', 'Pickld 1.2']);
  assertEquals([first.reply_to, first.headers['List-Unsubscribe']], [REPLY_TO, `<${UNSUBSCRIBE}>`]);
  assertEquals(REPLY_TO, 'support@pickld.me');
});

Deno.test('a failed batch stops the send; continuing sends the rest, retrying that batch with the same key', async () => {
  const s = setup({ people: 250, failBatch: 2 });
  const r = await post(s.deps, EMAIL);
  assertEquals([r.status, r.json.error.code, r.json.error.details], [502, 'send_failed', { id: ID, sent: 100 }]);
  assertEquals(s.calls.marked.map((m) => m.length), [100], 'the failed batch is not marked');
  assertEquals(s.calls.batches.length, 2, 'the third batch is not tried');

  const again = await post(s.deps, { broadcastId: ID });
  assertEquals([again.status, again.json.data], [200, { id: ID, channel: 'email', sent: 150, left: 0 }]);
  assertEquals(s.calls.created.length, 1, 'continuing saves nothing new');
  assertEquals(s.calls.batches[2].key, s.calls.batches[1].key, 'Resend drops the batch if it had taken it after all');
  assert(s.calls.batches[0].key !== s.calls.batches[1].key);
});

Deno.test('one call sends at most 50 batches and says how many are left', async () => {
  const s = setup({ people: MAX_BATCHES * 100 + 7 });
  const r = await post(s.deps, EMAIL);
  assertEquals([r.json.data.sent, r.json.data.left], [MAX_BATCHES * 100, 7]);
  const done = await post(s.deps, { broadcastId: ID });
  assertEquals([done.json.data.sent, done.json.data.left], [7, 0]);
});

Deno.test('the email escapes what the founder wrote and keeps paragraphs and line breaks', () => {
  const e = broadcastEmail('Hi <team> & friends', 'Line one\nline two\n\n<script>x</script>', 'waitlist');
  assertStringIncludes(e.html, '<title>Hi &lt;team&gt; &amp; friends</title>');
  assertStringIncludes(e.html, '>Line one<br>line two</p>');
  assertStringIncludes(e.html, '&lt;script&gt;x&lt;/script&gt;');
  assert(!e.html.includes('<script>'));
  assertStringIncludes(e.text, 'Line one\nline two\n\n<script>x</script>');
  assertStringIncludes(e.text, 'joined the waitlist at pickld.me');
  assertStringIncludes(broadcastEmail('s', 'b', 'members').text, 'you have a Pickld account');
  assertStringIncludes(broadcastEmail('s', 'b', 'me').html, 'a test you sent yourself');
});
