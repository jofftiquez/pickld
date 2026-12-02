// A broadcast email (0189), in the style of the invite email (waitlist-send/email.ts). The founder writes plain
// text: blank lines start paragraphs and line breaks are kept. Everything they write is escaped.

export type Audience = 'members' | 'waitlist' | 'me';

export interface BroadcastEmail {
  subject: string;
  html: string;
  text: string;
  reply_to: string;
  headers: Record<string, string>;
}

/**
 * Where a reply or a mail client's unsubscribe button goes: support@pickld.me (Cloudflare Email Routing; see the
 * privacy policy). The From domain, mail.pickld.me, only has Resend's bounce MX, so replies there wouldn't arrive.
 */
export const REPLY_TO = 'support@pickld.me';
export const UNSUBSCRIBE = `mailto:${REPLY_TO}?subject=Unsubscribe`;

const why: Record<Audience, string> = {
  members: 'You’re getting this because you have a Pickld account.',
  waitlist: 'You’re getting this because you joined the waitlist at pickld.me.',
  me: 'This is a test you sent yourself from the Pickld console.',
};

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function broadcastEmail(subject: string, body: string, audience: Audience): BroadcastEmail {
  const footer = `${why[audience]} Reply if you’d rather not hear from us.`;
  const paragraphs = body.trim().split(/\n\s*\n/).map((p) => escape(p.trim()).replace(/\n/g, '<br>'));
  const text = [body.trim(), '', footer, '', 'Pickld · Eight moments. One real day.'].join('\n');
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escape(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&amp;display=swap" rel="stylesheet">
</head>
<body style="margin:0; padding:0; background:#f4f5f0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f5f0" style="background:#f4f5f0;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px; font-family:'Plus Jakarta Sans', -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#11140d;">
<tr><td align="center" style="padding:0 0 20px; font-size:28px; font-weight:800; letter-spacing:-0.84px; color:#7fad33;">Pickld</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff; border-radius:24px; padding:32px 28px;">
<h1 style="margin:0 0 16px; font-size:24px; line-height:1.25; font-weight:800; letter-spacing:-0.72px; color:#11140d;">${escape(subject)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 14px; font-size:15px; line-height:1.55; font-weight:500; color:#3c4336;">${p}</p>`).join('\n')}
</td></tr>
<tr><td style="padding:20px 12px 0; text-align:center; font-size:13px; line-height:1.5; font-weight:500; color:#565e50;">${escape(footer)}</td></tr>
<tr><td style="padding:12px 12px 0; text-align:center; font-size:12px; line-height:1.5; font-weight:600; color:#565e50;">Pickld · Eight moments. One real day.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return { subject, html, text, reply_to: REPLY_TO, headers: { 'List-Unsubscribe': `<${UNSUBSCRIBE}>` } };
}
