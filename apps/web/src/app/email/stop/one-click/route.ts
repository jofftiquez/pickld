import { stopToken, stopWelcomeEmails } from '~/lib/welcomeStop';

// The List-Unsubscribe address in welcome emails (0193). Mail apps that support one-click unsubscribe (RFC 8058)
// POST here and expect a plain 200; anything that opens it as a page is sent to the page that asks first, so a
// link scanner fetching it stops nothing.

export const dynamic = 'force-dynamic';

export async function POST(req: Request): Promise<Response> {
  const t = stopToken(new URL(req.url).searchParams.get('t'));
  const stopped = t ? await stopWelcomeEmails(t) : false;
  return new Response(stopped ? 'Stopped.' : 'Not found.', { status: stopped ? 200 : 404 });
}

export function GET(req: Request): Response {
  const url = new URL(req.url);
  const t = stopToken(url.searchParams.get('t'));
  return Response.redirect(new URL(t ? `/email/stop?t=${t}` : '/email/stop', url), 303);
}
