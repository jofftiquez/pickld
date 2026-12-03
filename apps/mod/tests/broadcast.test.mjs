// The Broadcast page (0189), in Chromium against the local Supabase stack. A founder queues a test push to
// themselves and sees it in the list; a moderator who isn't a founder is refused. Sends write audit rows that
// can't be deleted, so both accounts are long-lived test accounts reused across runs; the broadcasts this file
// makes are deleted afterwards. No email service is set up locally or in CI, so an email test stops before
// anything is saved (the file skips that check when supabase/functions/.env has a Resend key).
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';

import { createClient } from '@supabase/supabase-js';
import { chromium } from 'playwright';

import { signInWithCode } from './signIn.mjs';

const here = path.dirname(new URL(import.meta.url).pathname);
const PORT = 3296;
const base = `http://127.0.0.1:${PORT}`;

const out = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8' });
const status = JSON.parse(out.slice(out.indexOf('{')));
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const MOD_EMAIL = 'mod-e2e-broadcast@pickld.test';
const FOUNDER_EMAIL = 'founder-e2e-broadcast@pickld.test';
const tag = randomUUID().slice(0, 6);
const resendKey = /^RESEND_API_KEY=./m.test(
  await readFile(path.join(here, '../../../supabase/functions/.env'), 'utf8').catch(() => ''),
);
let web, browser, founderId;

function must({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

async function account(email, username, founder) {
  const { users } = must(await admin.auth.admin.listUsers({ perPage: 1000 }));
  let user = users.find((u) => u.email === email);
  if (!user) {
    const app_metadata = founder ? { role: 'moderator', founder: true } : { role: 'moderator' };
    user = must(await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata })).user;
  }
  // Sending needs a profile (invite_founder, 0143), for the audit row.
  must(
    await admin
      .from('profiles')
      .upsert(
        { id: user.id, username, display_name: username, birthday: '1990-01-01', home_tz: 'Asia/Manila' },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
  );
  return user;
}

async function signedIn(email) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  return signInWithCode(page, { base, admin, email });
}

before(async () => {
  await account(MOD_EMAIL, 'mod_e2e_bcast', false);
  founderId = (await account(FOUNDER_EMAIL, 'founder_e2e_bcast', true)).id;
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
});

after(async () => {
  await browser?.close();
  if (web) process.kill(-web.pid);
  await admin.from('broadcasts').delete().eq('created_by', founderId);
});

test('a founder previews a push, sends a test to themselves and sees it in the list', async () => {
  const page = await signedIn(FOUNDER_EMAIL);
  await page.goto(`${base}/broadcast`);
  await page.getByRole('heading', { name: 'Broadcast', level: 1 }).waitFor();
  assert.equal(
    await page
      .getByRole('navigation', { name: 'Console' })
      .getByRole('link', { name: 'Broadcast' })
      .getAttribute('aria-current'),
    'page',
  );
  const push = page.getByRole('region', { name: 'Push notification' });
  const title = `Update Pickld ${tag}`;
  await push.getByLabel('Title').fill(title);
  await push.getByLabel('Message').fill('A new version is in the store.');
  await push.getByRole('region', { name: 'Preview' }).getByText(title).waitFor();

  // Members need the confirm box; a test to yourself doesn't.
  await push.getByLabel('Send to').selectOption('members');
  await push.getByRole('checkbox', { name: /Push this to \d+ (person|people)/ }).waitFor();
  await push.getByLabel('Send to').selectOption('me');
  assert.equal(await push.getByRole('checkbox').count(), 0);
  await push.getByRole('button', { name: 'Send a test to me' }).click();
  await push.getByRole('status').filter({ hasText: 'Queued. It reaches your phones within a minute.' }).waitFor();

  const saved = must(await admin.from('broadcasts').select('id, channel, audience, body').eq('subject', title));
  assert.equal(saved.length, 1);
  assert.deepEqual(
    { channel: saved[0].channel, audience: saved[0].audience, body: saved[0].body },
    { channel: 'push', audience: 'me', body: 'A new version is in the store.' },
  );
  const who = must(await admin.from('broadcast_recipients').select('user_id').eq('broadcast_id', saved[0].id));
  assert.deepEqual(who, [{ user_id: founderId }]);
  await page
    .getByRole('region', { name: 'Sent' })
    .getByRole('row', { name: new RegExp(title) })
    .getByText('Push to me')
    .waitFor();
});

test('without an email service, an email stops before anything is saved', async (t) => {
  if (resendKey) return t.skip('supabase/functions/.env has a Resend key');
  const page = await signedIn(FOUNDER_EMAIL);
  await page.goto(`${base}/broadcast`);
  const email = page.getByRole('region', { name: 'Email' });
  const subject = `Hello ${tag}`;
  await email.getByLabel('Subject').fill(subject);
  await email.getByLabel('Message').fill('First paragraph.\n\nSecond paragraph.');
  await email.getByRole('region', { name: 'Preview' }).getByText('Second paragraph.').waitFor();
  await email.getByRole('button', { name: 'Send a test to me' }).click();
  await email.getByRole('alert').filter({ hasText: 'Email isn’t set up yet' }).waitFor();
  assert.equal(must(await admin.from('broadcasts').select('id').eq('subject', subject)).length, 0);
});

test('a moderator who isn’t a founder can’t send', async () => {
  const page = await signedIn(MOD_EMAIL);
  await page.goto(`${base}/broadcast`);
  const push = page.getByRole('region', { name: 'Push notification' });
  const title = `Not allowed ${tag}`;
  await push.getByLabel('Title').fill(title);
  await push.getByLabel('Message').fill('Nope.');
  await push.getByRole('button', { name: 'Send a test to me' }).click();
  await push.getByRole('alert').filter({ hasText: 'Only founders can send broadcasts.' }).waitFor();
  assert.equal(must(await admin.from('broadcasts').select('id').eq('subject', title)).length, 0);
});

test('a founder turns welcome emails on and off; a moderator who isn’t a founder can’t', async () => {
  const setting = async () =>
    must(await admin.from('app_settings').select('welcome_emails_from').eq('id', true).single()).welcome_emails_from;
  assert.equal(await setting(), null, 'welcome emails start off locally');
  try {
    const page = await signedIn(FOUNDER_EMAIL);
    await page.goto(`${base}/broadcast`);
    const welcome = page.getByRole('region', { name: 'Welcome emails' });
    await welcome.getByRole('row', { name: /What we hold ourselves to Day 31/ }).waitFor();
    await welcome.getByRole('button', { name: 'Turn on' }).click();
    await welcome.getByRole('status').filter({ hasText: 'Welcome emails are on.' }).waitFor();
    await welcome.getByText(/^On for members active since/).waitFor();
    assert.ok(Math.abs(Date.parse(await setting()) - Date.now()) < 60_000, 'from now, not earlier');
    const existing = async () =>
      must(await admin.from('app_settings').select('welcome_existing').eq('id', true).single()).welcome_existing;
    await welcome.getByRole('button', { name: 'Include members from before' }).click();
    await welcome.getByRole('status').filter({ hasText: 'Members from before will join a few a day.' }).waitFor();
    await welcome.getByText(/^Joining · \d+ joined, \d+ still to join$/).waitFor();
    assert.equal(await existing(), true);
    await welcome.getByRole('button', { name: 'Stop adding them' }).click();
    await welcome.getByRole('status').filter({ hasText: 'No more members from before will join.' }).waitFor();
    assert.equal(await existing(), false);
    await welcome.getByRole('button', { name: 'Turn off' }).click();
    await welcome.getByRole('status').filter({ hasText: 'Welcome emails are off.' }).waitFor();
    assert.equal(await setting(), null);

    const mod = await signedIn(MOD_EMAIL);
    await mod.goto(`${base}/broadcast`);
    const theirs = mod.getByRole('region', { name: 'Welcome emails' });
    await theirs.getByRole('button', { name: 'Turn on' }).click();
    await theirs.getByRole('alert').filter({ hasText: 'Only founders can change or test welcome emails.' }).waitFor();
    assert.equal(await setting(), null);
  } finally {
    await admin.from('app_settings').update({ welcome_emails_from: null, welcome_existing: false }).eq('id', true);
  }
});
