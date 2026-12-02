// The Waitlist page (FR-MOD-08), in Chromium against the local Supabase stack. The test adds its own waitlist
// rows (email only, as from the first form) and deletes them afterwards. Export and removal write audit rows
// that name their moderator and can't be deleted, so the moderator is one long-lived test account, reused
// across runs. Other rows may already be on the list, so assertions only rely on this file's own emails. Picked
// sends run as a second, founder account; no email service is set up locally or in CI, so they stop before any
// code is given out (the file skips that test when supabase/functions/.env has a Resend key).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';

import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

import { signInWithCode } from './signIn.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const PORT = 3295;
const base = `http://127.0.0.1:${PORT}`;

const out = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8' });
const status = JSON.parse(out.slice(out.indexOf('{')));
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const MOD_EMAIL = 'mod-e2e-waitlist@pickld.test';
const FOUNDER_EMAIL = 'founder-e2e-waitlist@pickld.test';
const tag = randomUUID().slice(0, 6);
const domain = `wl-${tag}.pickld.test`;
// The second one starts with "=", which a spreadsheet would run as a formula.
const emails = [`ana@${domain}`, `=1+1@${domain}`, `remove-me@${domain}`];
// For picking: never sent, sent a code that still works, used it, and one whose code ran out unused.
const pickDomain = `wls-${tag}.pickld.test`;
const pick = {
  fresh: `fresh@${pickDomain}`,
  sent: `sent@${pickDomain}`,
  used: `used@${pickDomain}`,
  ranOut: `ran-out@${pickDomain}`,
};
const codes = [];
const resendKey = /^RESEND_API_KEY=./m.test(
  await readFile(path.join(here, '../../../supabase/functions/.env'), 'utf8').catch(() => ''),
);
let web, browser, page;

function must({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

async function moderator(email = MOD_EMAIL, username = 'mod_e2e_waitlist', founder = false) {
  const { users } = must(await admin.auth.admin.listUsers({ perPage: 1000 }));
  let user = users.find((u) => u.email === email);
  if (!user) {
    const app_metadata = founder ? { role: 'moderator', founder: true } : { role: 'moderator' };
    user = must(await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata })).user;
  }
  // Export and removal need the moderator to have a profile (0091), for the audit row.
  must(
    await admin.from('profiles').upsert(
      {
        id: user.id,
        username,
        display_name: founder ? 'Waitlist Founder' : 'Waitlist Moderator',
        birthday: '1990-01-01',
        home_tz: 'Asia/Manila',
      },
      { onConflict: 'id', ignoreDuplicates: true },
    ),
  );
  return user;
}

before(async () => {
  await moderator();
  must(await admin.from('waitlist').insert(emails.map((email) => ({ email, source: 'story' }))));
  // A waitlist code as waitlist-send would leave it: sent a day ago, with its use and end.
  const sentCode = async (uses, expires) => {
    const code = Array.from(randomBytes(6), (b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('');
    must(await admin.from('invite_codes').insert({ code, kind: 'waitlist', uses, expires_at: expires.toISOString() }));
    codes.push(code);
    return { invite_code: code, invited_at: new Date(Date.now() - 86_400_000).toISOString() };
  };
  const day = 86_400_000;
  must(
    await admin.from('waitlist').insert([
      { email: pick.fresh, source: 'story' },
      { email: pick.sent, source: 'story', ...(await sentCode(0, new Date(Date.now() + 13 * day))) },
      { email: pick.used, source: 'story', ...(await sentCode(1, new Date(Date.now() + 13 * day))) },
      { email: pick.ranOut, source: 'story', ...(await sentCode(0, new Date(Date.now() - day))) },
    ]),
  );

  web = spawn('npx', ['next', 'start', '-p', String(PORT)], {
    cwd: path.join(here, '..'),
    env: { ...process.env, SUPABASE_URL: status.API_URL, SUPABASE_ANON_KEY: status.ANON_KEY },
    stdio: 'ignore',
    detached: true,
  });
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(`${base}/sign-in`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  browser = await chromium.launch();
  page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true })).newPage();
  await signInWithCode(page, { base, admin, email: MOD_EMAIL });
});

after(async () => {
  await browser?.close();
  // The whole group: killing npx alone leaves next-server on the port for the next run.
  if (web) process.kill(-web.pid);
  await admin
    .from('waitlist')
    .delete()
    .in('email', [...emails, ...Object.values(pick)]);
  await admin.from('invite_codes').delete().in('code', codes);
});

test('the Waitlist page shows totals, today’s joins and sources', async () => {
  await page.goto(`${base}/waitlist`);
  await page.getByRole('heading', { name: 'Waitlist' }).waitFor();
  const totals = page.getByRole('region', { name: 'Totals' });
  const joinedToday = totals.locator('dt', { hasText: 'Joined today' }).locator('xpath=following-sibling::dd[1]');
  assert.ok(Number(await joinedToday.textContent()) >= 3, 'our three rows joined today');
  const sources = page.getByRole('region', { name: 'Where they joined' });
  await sources.getByText('story', { exact: true }).waitFor();
  assert.equal(await page.locator('figure ol > li').count(), 30, 'one bar per day for 30 days');
  assert.equal(
    await page
      .getByRole('navigation', { name: 'Console' })
      .getByRole('link', { name: 'Waitlist' })
      .getAttribute('aria-current'),
    'page',
  );
});

test('codes by email: counts show, and a moderator who isn’t a founder can’t send', async () => {
  await page.goto(`${base}/waitlist`);
  const codes = page.getByRole('region', { name: 'Codes by email' });
  const ready = codes.locator('dt', { hasText: 'Ready for a code' }).locator('xpath=following-sibling::dd[1]');
  assert.ok(Number(await ready.textContent()) >= 3, 'our three rows are ready for a code');
  const send = page.getByRole('region', { name: 'Send codes' });
  await send.getByRole('spinbutton', { name: 'How many (1 to 500)' }).fill('1');
  await send.getByRole('button', { name: 'Send codes' }).click();
  await send.getByRole('alert').getByText('Only founders can send codes.').waitFor();
  const { data } = await admin.from('waitlist').select('invite_code').in('email', emails);
  assert.ok(
    data.every((r) => r.invite_code === null),
    'nothing was released',
  );
});

test('the list shows who was sent a code, and only people who can get one can be ticked', async () => {
  await page.goto(`${base}/waitlist?q=${pickDomain}`);
  const list = page.getByRole('region', { name: 'Emails' });
  const row = (email) => list.locator('tbody tr', { hasText: email });
  await row(pick.fresh).getByText('Not sent', { exact: true }).waitFor();
  assert.match(await row(pick.sent).textContent(), /Sent [A-Z][a-z]{2} \d+, \d+:\d{2} [AP]M$/);
  assert.match(await row(pick.used).textContent(), /Used \(sent [A-Z][a-z]{2} \d+/);
  assert.match(await row(pick.ranOut).textContent(), /Ran out \(sent [A-Z][a-z]{2} \d+/);
  const box = (email) => list.getByRole('checkbox', { name: email });
  assert.equal(await box(pick.fresh).isEnabled(), true, 'never sent: can be ticked');
  assert.equal(await box(pick.ranOut).isEnabled(), true, 'ran out unused: can be sent a new one');
  assert.equal(await box(pick.sent).isDisabled(), true, 'a code that still works: no second one');
  assert.equal(await box(pick.used).isDisabled(), true, 'used: no second one');
});

test('ticking people counts them, and a moderator who isn’t a founder can’t send to them', async () => {
  await page.goto(`${base}/waitlist?q=${pickDomain}`);
  const list = page.getByRole('region', { name: 'Emails' });
  const form = list.getByRole('form', { name: 'Send codes to people you tick' });
  assert.equal(await form.getByRole('button', { name: 'Tick emails to send codes' }).isDisabled(), true);
  await list.getByText(pick.fresh, { exact: true }).click(); // the email is the checkbox's label
  await form.getByRole('button', { name: 'Send code to 1 person' }).waitFor();
  await list.getByRole('checkbox', { name: pick.ranOut }).check();
  await form.getByRole('button', { name: 'Send codes to 2 people' }).click();
  await form.getByRole('alert').getByText('Only founders can send codes.').waitFor();
  const rows = must(await admin.from('waitlist').select('email, invite_code').in('email', [pick.fresh, pick.ranOut]));
  assert.equal(rows.find((r) => r.email === pick.fresh).invite_code, null, 'nothing was released');
  assert.ok(codes.includes(rows.find((r) => r.email === pick.ranOut).invite_code), 'the old code stays');
});

test(
  'a founder’s picked send reaches the waitlist function',
  { skip: resendKey && 'a Resend key is set' },
  async () => {
    await moderator(FOUNDER_EMAIL, 'founder_e2e_waitlist', true);
    const founder = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    await signInWithCode(founder, { base, admin, email: FOUNDER_EMAIL });
    await founder.goto(`${base}/waitlist?q=${pickDomain}`);
    const list = founder.getByRole('region', { name: 'Emails' });
    await list.getByRole('checkbox', { name: pick.fresh }).check();
    await list.getByRole('button', { name: 'Send code to 1 person' }).click();
    // Past the founder check and the input check, the function stops at the missing email service.
    await list.getByRole('alert').getByText("Email isn't set up yet. See the waitlist codes runbook.").waitFor();
    const rows = must(await admin.from('waitlist').select('invite_code').eq('email', pick.fresh));
    assert.equal(rows[0].invite_code, null, 'no code was given out');
    await founder.context().close();
  },
);

// Someone who signed up in the app without a code and never joined the waitlist (0190): their user page offers to
// email them a code through the same function. The account is made here and deleted afterwards.
async function directSignUp(t) {
  const email = `direct@wld-${tag}.pickld.test`;
  const user = must(await admin.auth.admin.createUser({ email, email_confirm: true })).user;
  t.after(() => admin.auth.admin.deleteUser(user.id));
  must(
    await admin.from('profiles').insert({
      id: user.id,
      username: `wld_${tag}`,
      display_name: 'Direct Sign Up',
      birthday: '1995-05-05',
      home_tz: 'Asia/Manila',
    }),
  );
  must(await admin.from('profiles').update({ status: 'waiting' }).eq('id', user.id));
  return user;
}

test('a direct sign-up’s user page offers an invite code, and a moderator who isn’t a founder can’t send', async (t) => {
  const user = await directSignUp(t);
  await page.goto(`${base}/users/${user.id}`);
  const card = page.getByRole('region', { name: 'Invite code' });
  await card.getByText('Not sent', { exact: true }).waitFor();
  await card.getByRole('button', { name: 'Email an invite code' }).click();
  await card.getByRole('alert').getByText('Only founders can send codes.').waitFor();
  const rows = must(await admin.from('user_invite_codes').select('invite_code').eq('user_id', user.id));
  assert.equal(rows.length, 0, 'nothing was released');
});

test(
  'a founder’s send from a user page reaches the waitlist function',
  { skip: resendKey && 'a Resend key is set' },
  async (t) => {
    const user = await directSignUp(t);
    await moderator(FOUNDER_EMAIL, 'founder_e2e_waitlist', true);
    const founder = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
    t.after(() => founder.context().close());
    await signInWithCode(founder, { base, admin, email: FOUNDER_EMAIL });
    await founder.goto(`${base}/users/${user.id}`);
    const card = founder.getByRole('region', { name: 'Invite code' });
    await card.getByRole('button', { name: 'Email an invite code' }).click();
    // Past the founder check and the input check, the function stops at the missing email service.
    await card.getByRole('alert').getByText("Email isn't set up yet. See the waitlist codes runbook.").waitFor();
    const rows = must(await admin.from('user_invite_codes').select('invite_code').eq('user_id', user.id));
    assert.equal(rows.length, 0, 'no code was given out');
  },
);

test('search finds emails by part of the address and filters by state', async () => {
  await page.goto(`${base}/waitlist`);
  await page.getByRole('searchbox', { name: 'Search emails' }).fill(domain.toUpperCase());
  await page.getByLabel('Show').selectOption('email_only');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForURL(/state=email_only/);
  const list = page.getByRole('region', { name: 'Emails' });
  for (const email of emails) await list.getByText(email, { exact: true }).waitFor();
  await list.getByRole('status').getByText('Showing 1–3 of 3').waitFor();

  await page.goto(`${base}/waitlist?q=${domain}&state=member`);
  await list.getByText('No emails match.').waitFor();
});

test('the email list pages through matches 25 at a time', async (t) => {
  const many = `wlp-${tag}.pickld.test`;
  const list = Array.from({ length: 27 }, (_, i) => `p${String(i).padStart(2, '0')}@${many}`);
  must(await admin.from('waitlist').insert(list.map((email) => ({ email, source: 'story' }))));
  t.after(() => admin.from('waitlist').delete().in('email', list));

  await page.goto(`${base}/waitlist?q=${many}`);
  const emails = page.getByRole('region', { name: 'Emails' });
  await emails.getByRole('status').getByText('Showing 1–25 of 27').waitFor();
  assert.equal(await emails.locator('tbody tr').count(), 25);
  await emails.getByRole('navigation', { name: 'Pages' }).getByRole('link', { name: 'Next' }).click();
  await page.waitForURL(/page=2/);
  await emails.getByRole('status').getByText('Showing 26–27 of 27').waitFor();
  assert.equal(await emails.locator('tbody tr').count(), 2);
  assert.equal(await emails.getByRole('link', { name: 'Page 2, current page' }).getAttribute('aria-current'), 'page');

  await emails.getByLabel('Rows per page').selectOption('50');
  await page.waitForURL(/size=50/);
  await emails.getByRole('status').getByText('Showing 1–27 of 27').waitFor();
  assert.ok(!page.url().includes('page='), 'changing the page size starts again at page 1');
});

test('Download CSV gives every row, with formulas defused, and is audited', async () => {
  await page.goto(`${base}/waitlist`);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download CSV' }).click(),
  ]);
  assert.match(download.suggestedFilename(), /^pickld-waitlist-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile(await download.path(), 'utf8');
  const lines = csv.trim().split('\r\n');
  assert.equal(lines[0], 'email,source,joined_at,state');
  assert.ok(lines.some((l) => l.startsWith(`ana@${domain},story,`) && l.endsWith(',email_only')));
  assert.ok(
    lines.some((l) => l.startsWith(`'=1+1@${domain},story,`)),
    'a leading = is quoted as text',
  );

  await page.goto(`${base}/audit`);
  const row = page.getByRole('region', { name: 'Audit entries' }).locator('tbody tr').first();
  assert.match(await row.textContent(), /Downloaded waitlist.*\d+ emails/);
});

test('removing an email on request needs a note and leaves no email in the audit log', async () => {
  await page.goto(`${base}/waitlist`);
  const form = page.getByRole('region', { name: 'Remove an email' });
  await form.getByLabel('Email').fill(`nobody@${domain}`);
  await form.getByLabel('Note (why, and how they asked)').fill('Asked by email');
  await form.getByRole('button', { name: 'Remove from waitlist' }).click();
  await form.getByRole('alert').getByText('That email is not on the waitlist.').waitFor();

  // The form clears after each submit.
  await form.getByLabel('Email').fill(`REMOVE-ME@${domain}`);
  await form.getByLabel('Note (why, and how they asked)').fill('Asked by email');
  await form.getByRole('button', { name: 'Remove from waitlist' }).click();
  await form.getByRole('status').getByText('Removed.').waitFor();
  assert.equal(must(await admin.from('waitlist').select('email').eq('email', `remove-me@${domain}`)).length, 0);
  assert.equal(must(await admin.from('waitlist').select('email').eq('email', `ana@${domain}`)).length, 1);

  await page.goto(`${base}/audit`);
  const row = await page.getByRole('region', { name: 'Audit entries' }).locator('tbody tr').first().textContent();
  assert.match(row, /Removed waitlist email.*joined from story.*Note: Asked by email/);
  assert.ok(!row.includes(domain), 'the audit row has no email');
});
