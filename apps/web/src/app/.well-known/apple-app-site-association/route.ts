import { IOS_BUNDLE_ID, appIdentity } from '~/lib/env';

// Universal links (FR-WEB-03, M4-15). Profile, jar and sign-in links open the app; legal and marketing
// pages (home, Stickers, Our story, Why Pickld, Our mission, The eight moments, New in Pickld, the changelog, Join the waitlist) and the welcome email stop link stay on the web. Served as JSON with no redirect, as iOS requires. 404 until APPLE_TEAM_ID is set.
export const dynamic = 'force-dynamic';

export function GET() {
  const { appleTeamId } = appIdentity();
  if (!appleTeamId) return new Response(null, { status: 404 });
  return Response.json({
    applinks: {
      details: [
        {
          appIDs: [`${appleTeamId}.${IOS_BUNDLE_ID}`],
          components: [
            { '/': '/terms', exclude: true },
            { '/': '/privacy', exclude: true },
            { '/': '/guidelines', exclude: true },
            { '/': '/', exclude: true },
            { '/': '/stickers', exclude: true },
            { '/': '/story', exclude: true },
            { '/': '/why', exclude: true },
            { '/': '/mission', exclude: true },
            { '/': '/moments', exclude: true },
            { '/': '/features', exclude: true },
            { '/': '/changelog', exclude: true },
            { '/': '/waitlist', exclude: true },
            { '/': '/waitlist/*', exclude: true },
            { '/': '/email/*', exclude: true },
            { '/': '/.well-known/*', exclude: true },
            { '/': '/j/*' },
            { '/': '/u/*' },
            { '/': '/auth/callback' },
            { '/': '/*' },
          ],
        },
      ],
    },
  });
}
