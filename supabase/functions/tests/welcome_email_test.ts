// fn:welcome-email (0193) with stub database calls and a stub email service. Who is due and which steps are skipped
// is pinned in pgTAP 193; this file covers who may call it, batches and their idempotency keys, releasing a refused
// batch, the founder's test, and the emails themselves: the right variant for what the member did, escaping, the stop
// link and the one-click headers.
import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { oneClickUrl, STEPS, stopUrl, welcomeEmail } from '../welcome-email/email.ts';
import {
  type Due,
  handleWelcomeEmail,
  TEST_TOKEN,
  type WelcomeDeps,
  type WelcomeEmailOut,
} from '../welcome-email/handler.ts';

const SECRET = 's'.repeat(40);
const SITE = 'https://pickld.test';
const TOKEN = '3b4a1f0e-9c2d-4e5f-8a6b-7c8d9e0f1a2b';

function due(i: number, step: Due['step'] = 'first_jar'): Due {
  return {
    user_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    step,
    email: `p${i}@example.com`,
    name: `Person ${i}`,
    token: TOKEN,
    moments: 0,
    days: 0,
    invites_unlocked: false,
    existing: false,
  };
}

function setup(opts: { rows?: Due[]; failBatch?: number; email?: boolean; founder?: null | false } = {}) {
  const pending = [...(opts.rows ?? [due(1), due(2, 'publish')])];
  const calls = {
    batches: [] as { emails: WelcomeEmailOut[]; key: string }[],
    released: [] as { users: string[]; steps: string[] }[],
    takes: 0,
  };
  let sends = 0;
  const deps: WelcomeDeps = {
    secret: () => SECRET,
    take: (limit) => {
      calls.takes += 1;
      return Promise.resolve(pending.splice(0, limit));
    },
    release: (users, steps) => {
      calls.released.push({ users, steps });
      return Promise.resolve();
    },
    founder: () =>
      Promise.resolve(opts.founder === undefined ? { email: 'joff@example.com', name: 'Joff' } : opts.founder),
    email: () => (opts.email === false ? null : { apiKey: 're_test', from: 'Pickld <hello@mail.pickld.me>' }),
    send: (_key, emails, key) => {
      calls.batches.push({ emails, key });
      sends += 1;
      return opts.failBatch === sends
        ? Promise.reject(new Error('resend: 429 daily_quota_exceeded'))
        : Promise.resolve();
    },
    site: () => SITE,
  };
  return { calls, deps };
}

async function post(deps: WelcomeDeps, init: { secret?: string; jwt?: string; body?: unknown; method?: string } = {}) {
  const method = init.method ?? 'POST';
  const res = await handleWelcomeEmail(
    new Request('http://fn.local/welcome-email', {
      method,
      headers: {
        'content-type': 'application/json',
        ...(init.secret !== undefined ? { 'x-welcome-secret': init.secret } : {}),
        ...(init.jwt ? { authorization: `Bearer ${init.jwt}` } : {}),
      },
      body: method === 'POST' ? JSON.stringify(init.body ?? {}) : undefined,
    }),
    deps,
  );
  // deno-lint-ignore no-explicit-any
  return { status: res.status, json: await res.json() as any };
}

Deno.test('only the cron secret runs it; nothing is taken otherwise', async () => {
  const s = setup();
  assertEquals((await post(s.deps, { secret: 'x'.repeat(40) })).status, 401);
  assertEquals((await post(s.deps, { secret: '' })).status, 401);
  assertEquals((await post(s.deps)).status, 401, 'no secret and no JWT');
  assertEquals((await post(s.deps, { secret: SECRET, method: 'GET' })).status, 405);
  assertEquals(s.calls.takes, 0);
  const noEmail = setup({ email: false });
  const r = await post(noEmail.deps, { secret: SECRET });
  assertEquals([r.status, r.json.error.code, noEmail.calls.takes], [503, 'email_not_configured', 0]);
});

Deno.test('due emails go out in batches of 100 with a key made from the members and steps', async () => {
  const s = setup({ rows: Array.from({ length: 230 }, (_, i) => due(i)) });
  const r = await post(s.deps, { secret: SECRET });
  assertEquals([r.status, r.json.data], [200, { sent: 230 }]);
  assertEquals(s.calls.batches.map((b) => b.emails.length), [100, 100, 30]);
  const first = s.calls.batches[0].emails[0];
  assertEquals([first.to, first.from, first.subject], [
    ['p0@example.com'],
    'Pickld <hello@mail.pickld.me>',
    'Your first jar is open',
  ]);
  assert(s.calls.batches[0].key.startsWith('welcome-'));
  assert(s.calls.batches[0].key !== s.calls.batches[1].key);

  // The same members and steps in another order make the same key, so Resend drops a retried batch.
  const a = setup({ rows: [due(1), due(2, 'publish')] });
  const b = setup({ rows: [due(2, 'publish'), due(1)] });
  await post(a.deps, { secret: SECRET });
  await post(b.deps, { secret: SECRET });
  assertEquals(a.calls.batches[0].key, b.calls.batches[0].key);
  const c = setup({ rows: [due(1), due(2, 'people')] });
  await post(c.deps, { secret: SECRET });
  assert(c.calls.batches[0].key !== a.calls.batches[0].key, 'another step is another email');
});

Deno.test('a refused batch is released for the next run and the run stops', async () => {
  const s = setup({ rows: Array.from({ length: 150 }, (_, i) => due(i)), failBatch: 2 });
  const r = await post(s.deps, { secret: SECRET });
  assertEquals([r.status, r.json.error.code, r.json.error.details], [502, 'send_failed', { sent: 100 }]);
  assertEquals(s.calls.released.length, 1);
  assertEquals(s.calls.released[0].users.length, 50, 'only the refused batch');
  assertEquals(s.calls.released[0].users[0], due(100).user_id);
  assertEquals(s.calls.released[0].steps[0], 'first_jar');
});

Deno.test('a founder can send every email and variant to themselves, recording nothing', async () => {
  const s = setup();
  const r = await post(s.deps, { jwt: 'jwt', body: { test: true } });
  assertEquals([r.status, r.json.data.sent], [200, 13]);
  assertEquals(s.calls.takes, 0, 'nothing is claimed');
  const emails = s.calls.batches[0].emails;
  assert(emails.every((e) => e.to[0] === 'joff@example.com'));
  assertEquals(emails[0].subject, '[Test 1] Your first jar is open');
  assert(emails.some((e) => e.subject.endsWith('Your first jar has started')));
  assert(emails.some((e) => e.subject.endsWith('Your jar is there whenever you are')));
  assert(emails.some((e) => e.subject.endsWith('What we hold ourselves to')));
  assertStringIncludes(emails[0].html, `t=${TEST_TOKEN}`);

  assertEquals((await post(setup({ founder: null }).deps, { jwt: 'jwt', body: { test: true } })).status, 401);
  assertEquals((await post(setup({ founder: false }).deps, { jwt: 'jwt', body: { test: true } })).status, 403);
  assertEquals((await post(setup().deps, { jwt: 'jwt', body: { test: 'yes' } })).status, 400);
});

Deno.test('each step picks the copy for what the member has done', () => {
  const none = { name: 'Mika', moments: 0, days: 0, invitesUnlocked: false };
  const posted = { name: 'Mika', moments: 11, days: 4, invitesUnlocked: true };
  assertEquals(welcomeEmail('first_jar', none, SITE, TOKEN).subject, 'Your first jar is open');
  const started = welcomeEmail('first_jar', { ...posted, moments: 1, days: 1 }, SITE, TOKEN);
  assertEquals(started.subject, 'Your first jar has started');
  assertStringIncludes(started.text, 'unlocked your 8 invite codes');
  assertStringIncludes(welcomeEmail('people', none, SITE, TOKEN).text, 'unlock as soon as your first moment is up');
  assertStringIncludes(welcomeEmail('people', posted, SITE, TOKEN).text, 'You have 8 invite codes');

  const week = welcomeEmail('first_week', posted, SITE, TOKEN);
  assertEquals(week.subject, 'Your first week in jars');
  assertStringIncludes(week.html, '<b>11 moments across 4 days</b>');
  assertStringIncludes(
    welcomeEmail('first_week', { ...posted, moments: 1, days: 1 }, SITE, TOKEN).text,
    '1 moment across 1 day',
  );
  assertEquals(welcomeEmail('first_week', none, SITE, TOKEN).subject, 'Your jar is there whenever you are');

  // Every step renders, with a button into the app or the site and no paid features.
  for (const step of STEPS) {
    const e = welcomeEmail(step, posted, SITE, TOKEN);
    assertStringIncludes(e.html, `href="${SITE}/`);
    assert(!/shop|price|₱|\$\d/i.test(e.text), `${step} promotes nothing paid`);
  }
  assertStringIncludes(welcomeEmail('story_why', posted, SITE, TOKEN).html, `href="${SITE}/why"`);
  assertStringIncludes(welcomeEmail('first_week', posted, SITE, TOKEN).html, `href="${SITE}/my-days"`);
});

Deno.test('names are escaped, and every email has a stop link and one-click unsubscribe', () => {
  const e = welcomeEmail(
    'fresh_jar',
    { name: '<b>Mika</b> & co', moments: 0, days: 0, invitesUnlocked: false },
    SITE,
    TOKEN,
  );
  assertStringIncludes(e.html, 'Morning, &lt;b&gt;Mika&lt;/b&gt; &amp; co.');
  assert(!e.html.includes('<b>Mika</b>'));
  assertStringIncludes(e.html, `href="${stopUrl(SITE, TOKEN)}"`);
  assertStringIncludes(e.text, `Stop these emails: ${stopUrl(SITE, TOKEN)}`);
  assertEquals(
    e.headers['List-Unsubscribe'],
    `<${oneClickUrl(SITE, TOKEN)}>, <mailto:support@pickld.me?subject=Unsubscribe>`,
  );
  assertEquals(e.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assertEquals(e.reply_to, 'support@pickld.me');
  assertStringIncludes(e.text, '#whereami: the view from where you’re standing.\n#mebusywith', 'line breaks kept');
});

Deno.test('a member from before the emails began is greeted as one, with their own footer', () => {
  const facts = { name: 'Mika', moments: 0, days: 0, invitesUnlocked: false };
  const fresh = welcomeEmail('first_jar', facts, SITE, TOKEN);
  const existing = welcomeEmail('first_jar', { ...facts, existing: true }, SITE, TOKEN);
  assertStringIncludes(fresh.text, 'welcome to Pickld');
  assertStringIncludes(fresh.text, 'because you joined Pickld recently');
  assertStringIncludes(existing.text, 'In case you haven’t had a chance yet');
  assertStringIncludes(existing.text, 'because you have a Pickld account');
  assert(!existing.text.includes('joined Pickld recently'));
  assertStringIncludes(
    welcomeEmail('story_start', { ...facts, existing: true }, SITE, TOKEN).text,
    'You’ve been on Pickld a while',
  );
});
