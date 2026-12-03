// The welcome emails (0193), in the style of the broadcast and invite emails (broadcast/email.ts,
// waitlist-send/email.ts): the green wordmark, a white card, one green button. Five getting-started tips in the
// first week, then four short notes on Pickld's story and mission from pickld.me/story, /why and /mission. The copy
// describes only what the app does today; nothing here promotes anything paid.

export const STEPS = [
  'first_jar',
  'fresh_jar',
  'publish',
  'people',
  'first_week',
  'story_start',
  'story_back',
  'story_why',
  'story_mission',
] as const;
export type Step = (typeof STEPS)[number];

/** What the email knows about the member: their name and what they have done so far (welcome_email_take). */
export interface WelcomeFacts {
  name: string;
  moments: number;
  days: number;
  invitesUnlocked: boolean;
  /** A member from before the welcome emails began, who joined the series later. */
  existing?: boolean;
}

export interface WelcomeEmail {
  subject: string;
  html: string;
  text: string;
  reply_to: string;
  headers: Record<string, string>;
}

/** Replies and a mail client's mailto unsubscribe go to support (see broadcast/email.ts). */
export const REPLY_TO = 'support@pickld.me';
const FOOTER = {
  fresh:
    'You’re getting this because you joined Pickld recently. It’s one of a few welcome emails in your first month.',
  existing:
    'You’re getting this because you have a Pickld account. It’s one of a few emails, over about a month, with ' +
    'tips and the story behind Pickld.',
};

interface Copy {
  subject: string;
  preview: string;
  /** Paragraphs. **text** is bold; a newline is a line break. */
  paragraphs: string[];
  cta: string;
  /** Path on the site: /day/today opens Today in the app (a malformed date goes to Today), /my-days My jars. */
  path: string;
}

const SLOTS = 'Every day you get a fresh jar with eight slots, one photo each: where you are, what keeps you busy, ' +
  'who you’re with, your outfit, a selfie, and your morning, afternoon and evening.';

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function copy(step: Step, f: WelcomeFacts): Copy {
  const name = f.name;
  switch (step) {
    case 'first_jar':
      if (f.moments === 0) {
        return {
          subject: 'Your first jar is open',
          preview: 'Eight moments fill it. One is a great start.',
          paragraphs: [
            f.existing
              ? `Hi ${name}. In case you haven’t had a chance yet, here’s how Pickld works.`
              : `Hi ${name}, welcome to Pickld.`,
            SLOTS,
            'You don’t need all eight. Open Today and tap the green **Now** tile, the slot that fits the time of day. ' +
            'Whatever’s in front of you counts: your desk, your merienda, your messy room.',
            'One more thing: your first moment unlocks your 8 invite codes, one for each slot, so you can bring your ' +
            'people in.',
          ],
          cta: 'Add your first moment',
          path: '/day/today',
        };
      }
      return {
        subject: 'Your first jar has started',
        preview: 'No need to fill it all at once.',
        paragraphs: [
          `Hi ${name}, welcome to Pickld. You’ve already started your first jar.`,
          SLOTS,
          'No need to fill them all at once. The green **Now** tile on Today always shows the slot that fits the ' +
          'time of day.',
          f.invitesUnlocked
            ? 'Your first moment also unlocked your 8 invite codes, one for each slot. Find them in **Invite ' +
              'friends** in your profile menu.'
            : 'Your 8 invite codes, one for each slot, unlock as soon as your first moment is up.',
        ],
        cta: 'Open today’s jar',
        path: '/day/today',
      };
    case 'fresh_jar':
      return {
        subject: 'A fresh jar started at midnight',
        preview: 'Three easy moments to start today’s jar.',
        paragraphs: [
          `Morning, ${name}. Today’s jar is empty and ready. A few easy ones to start with:`,
          '**#whereami**: the view from where you’re standing.\n**#mebusywith**: your laptop, your notes, the ' +
          'dishes.\n**#ootd**: pambahay totally counts.',
          'Missed one yesterday? Open that day in **My jars** and fill it in. It shows as Added later, and that’s ' +
          'fine. Real days are messy.',
        ],
        cta: 'Open today’s jar',
        path: '/day/today',
      };
    case 'publish':
      return {
        subject: 'Publish when you’re ready',
        preview: 'Put your day in your readers’ Jars tab, on your terms.',
        paragraphs: [
          `Nice start, ${name}. Each moment shows up for the people you picked as soon as it’s up.`,
          'Publishing puts the whole day in your readers’ Jars tab as one jar. Tap **Publish** on Today and choose ' +
          'who sees it: Readers, Close friends, Everyone or Only me. A moment you set to Only me stays yours, even ' +
          'after you publish.',
          'You can keep adding moments after you publish. The jar moves up for your readers when you do.',
        ],
        cta: 'Review today’s jar',
        path: '/day/today',
      };
    case 'people':
      return {
        subject: 'Pickld is better with your people',
        preview: f.invitesUnlocked ? 'Your 8 invite codes are ready.' : 'Your first moment unlocks 8 invite codes.',
        paragraphs: [
          `Pickld isn’t about followers, ${name}. It’s a handful of people who read your days, and whose days you ` +
          'read.',
          f.invitesUnlocked
            ? 'You have 8 invite codes, one for each slot. A friend who joins with one becomes your reader, and you ' +
              'read each other. Find them in **Invite friends** in your profile menu, or share your invite link.'
            : 'Your 8 invite codes, one for each slot, unlock as soon as your first moment is up. A friend who joins ' +
              'with one becomes your reader, and you read each other.',
          'Friends already here? Mention them in a moment. They can add it to the Together tab on their profile, ' +
          'and it stays in your jar.',
        ],
        cta: 'Open Pickld',
        path: '/day/today',
      };
    case 'first_week':
      if (f.moments === 0) {
        return {
          subject: 'Your jar is there whenever you are',
          preview: 'No rush. This is our last getting-started tip.',
          paragraphs: [
            `Hi ${name}, no pressure from us. A new jar starts every midnight, and it waits for you.`,
            'If you want an easy way in, try one **#whereami**: the view from wherever you are right now. That’s a ' +
            'whole moment.',
            'That’s the last of our getting-started tips.',
          ],
          cta: 'Open Pickld',
          path: '/day/today',
        };
      }
      return {
        subject: 'Your first week in jars',
        preview: `${count(f.moments, 'moment', 'moments')} across ${count(f.days, 'day', 'days')}. ` +
          'Here’s where they live.',
        paragraphs: [
          `One week in, ${name}: **${count(f.moments, 'moment', 'moments')} across ${count(f.days, 'day', 'days')}**.`,
          'Every jar is kept in **My jars**, and Memories brings back what you posted on this day, as the months go ' +
          'by.',
          'Your nudges are yours to tune. Change their times or turn them off in Settings → Reminders, or use ' +
          '**Take a break** when you need quiet. Nobody is told you’re away.',
          'That’s the last of our getting-started tips. See you in today’s jar.',
        ],
        cta: 'Open My jars',
        path: '/my-days',
      };
    case 'story_start':
      return {
        subject: 'Pickld isn’t new',
        preview: 'It started more than ten years ago, with eight moments.',
        paragraphs: [
          f.existing
            ? `Hi ${name}. You’ve been on Pickld a while, so here’s where it comes from.`
            : `Hi ${name}. You joined Pickld a little while ago, so here’s where it comes from.`,
          'We started Pickld more than ten years ago, right here on pickld.me, around one idea: **eight moments ' +
          'make one real day**. Your days as they really were, not as they were supposed to look.',
          'That line, and “You Deserve to Be You!” from one of our first videos in January 2016, are still on ' +
          'Pickld’s welcome screen.',
          'Over the next few weeks we’ll send a few short notes about where Pickld comes from and what it stands ' +
          'for. That’s all.',
        ],
        cta: 'Read our story',
        path: '/story',
      };
    case 'story_back':
      return {
        subject: 'Why we set Pickld down, and came back',
        preview: 'A promise we kept.',
        paragraphs: [
          `After the first Pickld, ${name}, healthcare technology called, and we answered. Helping people get ` +
          'better care mattered more than a photo app, so we set Pickld aside and gave those years to it.',
          'We never really let go. We swore to each other that one day we’d get back to Pickld.',
          'This is that day. The eight moments are still its heart. What’s new is everything around them: jars ' +
          'your friends actually read, stickers, and cards for your Stories. We’re starting in the Philippines, on ' +
          'iPhone first.',
        ],
        cta: 'Watch the first Pickld video',
        path: '/story',
      };
    case 'story_why':
      return {
        subject: 'Your people. In order.',
        preview: 'How Pickld decides what you see.',
        paragraphs: [
          `Most social apps decide what you see by what keeps you scrolling, ${name}. Pickld doesn’t.`,
          '**Moments** shows every moment from the people you read, newest first. **Jars** shows your people’s ' +
          'days, one jar each, and a jar moves up only when someone adds a moment. Likes, comments and reader ' +
          'counts never change the order.',
          '**Discover** is for people you haven’t met yet. Public posts from people your authors read come first, ' +
          'marked “Read by @name”, then everyone else, newest first.',
          'We don’t claim to be “algorithm-free”: search, spam checks and safety reviews use algorithms. What we ' +
          'refuse is ranking your social life by engagement. The studies behind this, and their limits, are on ' +
          'pickld.me/why.',
        ],
        cta: 'Why Pickld',
        path: '/why',
      };
    case 'story_mission':
      return {
        subject: 'What we hold ourselves to',
        preview: 'Help people keep up with each other.',
        paragraphs: [
          'Our mission is simple: **help people keep up with each other**. Social media should help people ' +
          'connect, not compete for their attention.',
          'So more time in the app isn’t our goal. A good day on Pickld is a jar of your day and a look at your ' +
          'friends’ days.',
          'Private moments never leave you. Location stays out of your photos, and photos and captions stay out of ' +
          'our analytics. When we change how a list works, we’ll say so.',
          `That’s the last of our welcome emails. Thanks for being here, ${name}.`,
        ],
        cta: 'Read our mission',
        path: '/mission',
      };
  }
}

// ---------------------------------------------------------------- the look
// Each email opens with a coloured band in the app's own colours: the tips use the slot colours of the invite cards
// (tokens.ts invite.slotColors), the story uses a past day's warm paper. In the band: a small label, the subject, the
// preview line and a picture: real moment photos, an app screenshot, a sticker, or the story drawn in type. Images
// live at pickld.me/email/img (apps/web/public/email/img) with alt text, so the email still reads with images off.

interface Theme {
  band: string;
  ink: string;
  soft: string;
  label: string;
}
const GREEN: Theme = { band: '#2c470a', ink: '#ffffff', soft: '#e6f1d3', label: '#e6f1d3' };
const AMBER: Theme = { band: '#8a5a00', ink: '#ffffff', soft: '#f3ecdc', label: '#f3ecdc' };
const BLUE: Theme = { band: '#2f74a8', ink: '#ffffff', soft: '#dbe8f3', label: '#dbe8f3' };
const PURPLE: Theme = { band: '#6f4fae', ink: '#ffffff', soft: '#efe8fb', label: '#efe8fb' };
const INK: Theme = { band: '#11140d', ink: '#ffffff', soft: '#c9cec2', label: '#94c04a' };
const PAPER: Theme = { band: '#f3ecdc', ink: '#11140d', soft: '#3c4336', label: '#5b4516' };

const SLOT_COLORS = {
  whereami: '#2f74a8',
  mebusywith: '#c4521c',
  whoamiwith: '#6f4fae',
  ootd: '#a01d14',
  selfie: '#3f6510',
  morning: '#8a5a00',
  afternoon: '#1d3a52',
  evening: '#11140d',
} as const;
type Slot = keyof typeof SLOT_COLORS;
const ALL_SLOTS = Object.keys(SLOT_COLORS) as Slot[];
const SLOT_ALT: Record<Slot, string> = {
  whereami: 'A street at night',
  mebusywith: 'A laptop on a desk',
  whoamiwith: 'A dog',
  ootd: 'An outfit',
  selfie: 'A selfie',
  morning: 'Morning coffee',
  afternoon: 'An afternoon drink',
  evening: 'An evening view',
};

type Hero =
  | { kind: 'slots' }
  | { kind: 'easy' }
  | { kind: 'image'; src: string; alt: string; width: number; height: number; href?: string }
  | { kind: 'stats'; moments: number; days: number }
  | { kind: 'quote' }
  | { kind: 'timeline' }
  | { kind: 'rules' }
  | { kind: 'promise' };

interface Look {
  theme: Theme;
  label: string;
  hero: Hero;
}

function look(step: Step, f: WelcomeFacts): Look {
  switch (step) {
    case 'first_jar':
      return { theme: GREEN, label: f.existing ? 'How Pickld works' : 'Welcome to Pickld', hero: { kind: 'slots' } };
    case 'fresh_jar':
      return { theme: AMBER, label: 'Today’s jar', hero: { kind: 'easy' } };
    case 'publish':
      return {
        theme: BLUE,
        label: 'Publishing',
        hero: { kind: 'image', src: 'screen-jar.jpg', alt: 'A published jar in Pickld', width: 300, height: 380 },
      };
    case 'people':
      return {
        theme: PURPLE,
        label: 'Your people',
        hero: {
          kind: 'image',
          src: 'best-buds.png',
          alt: 'A Best buds sticker: two bears hugging',
          width: 140,
          height: 140,
        },
      };
    case 'first_week':
      return f.moments === 0
        ? {
          theme: INK,
          label: 'Week one',
          hero: { kind: 'image', src: 'moon.png', alt: 'A sleepy moon sticker', width: 100, height: 100 },
        }
        : { theme: INK, label: 'Week one', hero: { kind: 'stats', moments: f.moments, days: f.days } };
    case 'story_start':
      return { theme: PAPER, label: 'Our story · Part 1', hero: { kind: 'quote' } };
    case 'story_back':
      return { theme: PAPER, label: 'Our story · Part 2', hero: { kind: 'timeline' } };
    case 'story_why':
      return { theme: PAPER, label: 'Our story · Part 3', hero: { kind: 'rules' } };
    case 'story_mission':
      return { theme: PAPER, label: 'Our story · Part 4', hero: { kind: 'promise' } };
  }
}

const FONT = `font-family:'Plus Jakarta Sans', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;`;

function img(site: string, src: string, alt: string, width: number, height: number, color: string): string {
  return `<img src="${escape(`${site}/email/img/${src}`)}" width="${width}" height="${height}" alt="${
    escape(alt)
  }" style="display:block; width:100%; max-width:${width}px; height:auto; margin:0 auto; border:0; outline:none; color:${color}; font-size:13px; font-weight:700;">`;
}

function chip(slot: Slot): string {
  return `<span style="display:inline-block; background:#ffffff; border-radius:999px; padding:3px 7px; font-size:11px; line-height:1.3; font-weight:800; color:${
    SLOT_COLORS[slot]
  }; white-space:nowrap;">#${slot}</span>`;
}

function tiles(
  site: string,
  slots: Slot[],
  prefix: string,
  w: number,
  h: number,
  chips: boolean,
  color: string,
): string {
  const share = Math.floor(100 / slots.length);
  const cells = slots.map((s, i) =>
    `<td valign="top" align="center" width="${share}%" style="padding:0 ${i < slots.length - 1 ? 4 : 0}px 0 ${
      i ? 4 : 0
    }px;">${img(site, `${prefix}-${s}.jpg`, SLOT_ALT[s], w, h, color)}${
      chips ? `<div style="padding-top:8px;">${chip(s)}</div>` : ''
    }</td>`
  ).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;"><tr>${cells}</tr></table>`;
}

function heroHtml(hero: Hero, t: Theme, site: string, link: string): string {
  switch (hero.kind) {
    case 'slots':
      return tiles(site, ALL_SLOTS.slice(0, 4), 'slot', 102, 136, false, t.ink) +
        `<div style="height:8px; line-height:8px;">&nbsp;</div>` +
        tiles(site, ALL_SLOTS.slice(4), 'slot', 102, 136, false, t.ink) +
        `<div style="padding-top:14px; line-height:2.1;">${ALL_SLOTS.map(chip).join(' ')}</div>`;
    case 'easy':
      return tiles(site, ['whereami', 'mebusywith', 'ootd'], 'easy', 136, 181, true, t.ink);
    case 'image': {
      const picture = img(site, hero.src, hero.alt, hero.width, hero.height, t.ink);
      return `<div style="text-align:center;">${
        hero.href ? `<a href="${escape(hero.href)}" style="display:inline-block;">${picture}</a>` : picture
      }</div>`;
    }
    case 'stats': {
      const stat = (n: number, word: string) =>
        `<td align="center" width="50%" style="padding:6px 0;"><div style="font-size:52px; line-height:1; font-weight:800; letter-spacing:-2px; color:#94c04a;">${n}</div><div style="padding-top:6px; font-size:13px; font-weight:700; color:${t.soft};">${
          escape(word)
        }</div></td>`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${
        stat(hero.moments, hero.moments === 1 ? 'moment' : 'moments')
      }${stat(hero.days, hero.days === 1 ? 'day' : 'days')}</tr></table>
<div style="height:20px; line-height:20px;">&nbsp;</div><div style="text-align:center;">${
        img(site, 'screen-memories.jpg', 'Memories in Pickld', 300, 350, t.ink)
      }</div>`;
    }
    case 'quote':
      return `<p style="margin:0; font-size:26px; line-height:1.2; font-weight:800; letter-spacing:-0.8px; color:${t.ink};">“The easiest way to tell your story.”</p>
<p style="margin:8px 0 20px; font-size:13px; font-weight:600; color:${t.label};">The first Pickld’s line, more than ten years ago</p>
<a href="${escape(link)}" style="display:block;">${
        img(site, 'video-2016.jpg', 'Play “You Deserve to Be You!”, the first Pickld video from 2016', 424, 239, t.ink)
      }</a>
<p style="margin:8px 0 0; font-size:12px; font-weight:600; color:${t.soft};">“You Deserve to Be You!”, January 2016</p>`;
    case 'timeline': {
      const steps: [string, string, string][] = [
        ['More than ten years ago', 'The first Pickld', SLOT_COLORS.whereami],
        ['Then', 'A bigger calling', SLOT_COLORS.mebusywith],
        ['All those years', 'A promise', SLOT_COLORS.whoamiwith],
        ['Now', 'Pickld, again', '#7fad33'],
      ];
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${
        steps.map(([when, title, color], i) =>
          `<tr><td width="28" valign="top" style="padding-top:4px;"><div style="width:14px; height:14px; border-radius:7px; background:${color};"></div>${
            i < steps.length - 1
              ? `<div style="width:2px; height:34px; margin:4px 0 0 6px; background:#d8cba8;"></div>`
              : ''
          }</td><td valign="top" style="padding-bottom:${
            i < steps.length - 1 ? 10 : 0
          }px;"><div style="font-size:11px; font-weight:800; letter-spacing:0.9px; text-transform:uppercase; color:${t.label};">${
            escape(when)
          }</div><div style="padding-top:2px; font-size:18px; font-weight:800; letter-spacing:-0.4px; color:${t.ink};">${
            escape(title)
          }</div></td></tr>`
        ).join('')
      }</table>`;
    }
    case 'rules': {
      const rules: [string, string, string][] = [
        ['Moments', 'The people you read, newest first.', '#7fad33'],
        ['Jars', 'A jar moves up only when someone adds a moment.', SLOT_COLORS.whereami],
        ['Discover', 'People your people read come first.', SLOT_COLORS.whoamiwith],
      ];
      return rules.map(([title, line, color], i) =>
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:${
          i ? 8 : 0
        }px;"><tr><td width="6" bgcolor="${color}" style="background:${color}; border-radius:6px 0 0 6px;">&nbsp;</td><td bgcolor="#ffffff" style="background:#ffffff; border-radius:0 14px 14px 0; padding:12px 14px;"><div style="font-size:15px; font-weight:800; color:#11140d;">${
          escape(title)
        }</div><div style="padding-top:2px; font-size:13px; line-height:1.45; font-weight:500; color:#3c4336;">${
          escape(line)
        }</div></td></tr></table>`
      ).join('\n') +
        `<p style="margin:12px 0 0; font-size:13px; font-weight:700; color:${t.label};">Likes and reader counts never change the order.</p>`;
    }
    case 'promise': {
      const lines: [string, string][] = [
        ['Follow who matters.', '#3f6510'],
        ['See what they share.', SLOT_COLORS.whereami],
        ['Discover who connects you.', SLOT_COLORS.whoamiwith],
      ];
      return lines.map(([line, color]) =>
        `<p style="margin:0 0 4px; font-size:26px; line-height:1.2; font-weight:800; letter-spacing:-0.8px; color:${color};">${
          escape(line)
        }</p>`
      ).join('\n') +
        `<div style="padding-top:16px;">${img(site, 'real-day.png', 'A Real day stamp sticker', 200, 78, t.ink)}</div>`;
    }
  }
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(s: string): string {
  return escape(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}

/** The stop link in each email: pickld.me/email/stop asks before it stops them. */
export function stopUrl(site: string, token: string): string {
  return `${site}/email/stop?t=${encodeURIComponent(token)}`;
}

/** The List-Unsubscribe address: mail apps POST to it to stop them in one tap (RFC 8058). */
export function oneClickUrl(site: string, token: string): string {
  return `${site}/email/stop/one-click?t=${encodeURIComponent(token)}`;
}

export function welcomeEmail(step: Step, facts: WelcomeFacts, site: string, token: string): WelcomeEmail {
  const c = copy(step, facts);
  const l = look(step, facts);
  const stop = stopUrl(site, token);
  const link = `${site}${c.path}`;
  const footer = FOOTER[facts.existing ? 'existing' : 'fresh'];
  const text = [
    c.subject,
    '',
    ...c.paragraphs.flatMap((p) => [p.replace(/\*\*/g, ''), '']),
    `${c.cta}: ${link}`,
    '',
    `${footer} Stop these emails: ${stop}`,
    '',
    'Pickld · Eight moments. One real day.',
  ].join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(c.subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&amp;display=swap" rel="stylesheet">
</head>
<body style="margin:0; padding:0; background:#f4f5f0;">
<div style="display:none; max-height:0; overflow:hidden; mso-hide:all;">${escape(c.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f5f0" style="background:#f4f5f0;">
<tr><td align="center" style="padding:28px 16px 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px; ${FONT} color:#11140d;">
<tr><td align="center" style="padding:0 0 18px;"><a href="${
    escape(site)
  }" style="text-decoration:none; font-size:24px; font-weight:800; color:#7fad33;"><img src="${
    escape(`${site}/email/img/logo.png`)
  }" width="77" height="32" alt="Pickld" style="display:block; border:0; color:#7fad33; font-size:20px; line-height:32px; font-weight:800;"></a></td></tr>
<tr><td bgcolor="${l.theme.band}" style="background:${l.theme.band}; border-radius:24px 24px 0 0; padding:28px 28px 30px;">
<p style="margin:0; font-size:12px; font-weight:800; letter-spacing:0.96px; text-transform:uppercase; color:${l.theme.label};">${
    escape(l.label)
  }</p>
<h1 style="margin:8px 0 8px; font-size:30px; line-height:1.15; font-weight:800; letter-spacing:-0.9px; color:${l.theme.ink};">${
    escape(c.subject)
  }</h1>
<p style="margin:0 0 24px; font-size:15px; line-height:1.45; font-weight:600; color:${l.theme.soft};">${
    escape(c.preview)
  }</p>
${heroHtml(l.hero, l.theme, site, link)}
</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff; border-radius:0 0 24px 24px; padding:28px 28px 30px;">
${
    c.paragraphs.map((p) =>
      `<p style="margin:0 0 14px; font-size:15px; line-height:1.6; font-weight:500; color:#3c4336;">${inline(p)}</p>`
    ).join('\n')
  }
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 0;"><tr>
<td bgcolor="#7fad33" style="background:#7fad33; border-radius:999px;"><a href="${
    escape(link)
  }" style="display:inline-block; padding:15px 30px; font-size:16px; font-weight:800; color:#ffffff; text-decoration:none;">${
    escape(c.cta)
  } &rarr;</a></td>
</tr></table>
</td></tr>
<tr><td style="padding:20px 12px 0; text-align:center; font-size:13px; line-height:1.5; font-weight:500; color:#565e50;">${
    escape(footer)
  } <a href="${escape(stop)}" style="color:#3c4336; font-weight:700;">Stop these emails</a></td></tr>
<tr><td style="padding:12px 12px 0; text-align:center; font-size:12px; line-height:1.5; font-weight:600; color:#565e50;">Pickld · Eight moments. One real day.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return {
    subject: c.subject,
    html,
    text,
    reply_to: REPLY_TO,
    headers: {
      'List-Unsubscribe': `<${oneClickUrl(site, token)}>, <mailto:${REPLY_TO}?subject=Unsubscribe>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}
