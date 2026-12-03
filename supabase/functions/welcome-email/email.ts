// The welcome emails (0192), in the style of the broadcast and invite emails (broadcast/email.ts,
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

const SLOTS = 'Every day you get a fresh jar with eight slots: **#whereami**, **#mebusywith**, **#whoamiwith**, ' +
  '**#ootd**, **#selfie**, and your **#morning**, **#afternoon** and **#evening**.';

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
          'Its line back then was “The easiest way to tell your story.” In January 2016 we made one of our first ' +
          'videos, “You Deserve to Be You!”. Both lines are still on Pickld’s welcome screen.',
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
          'Follow who matters. See what they share. Discover who connects you.',
          `That’s the last of our welcome emails. Thanks for being here, ${name}.`,
        ],
        cta: 'Read our mission',
        path: '/mission',
      };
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
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px; font-family:'Plus Jakarta Sans', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#11140d;">
<tr><td align="center" style="padding:0 0 20px; font-size:28px; font-weight:800; letter-spacing:-0.84px; color:#7fad33;">Pickld</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff; border-radius:24px; padding:32px 28px;">
<h1 style="margin:0 0 16px; font-size:24px; line-height:1.25; font-weight:800; letter-spacing:-0.72px; color:#11140d;">${
    escape(c.subject)
  }</h1>
${
    c.paragraphs.map((p) =>
      `<p style="margin:0 0 14px; font-size:15px; line-height:1.55; font-weight:500; color:#3c4336;">${inline(p)}</p>`
    ).join('\n')
  }
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;"><tr>
<td bgcolor="#7fad33" style="background:#7fad33; border-radius:999px;"><a href="${
    escape(link)
  }" style="display:inline-block; padding:14px 28px; font-size:16px; font-weight:800; color:#ffffff; text-decoration:none;">${
    escape(c.cta)
  }</a></td>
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
