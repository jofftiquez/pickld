// What's new in each update: the one source for pickld.me/changelog (apps/web) and the app's What's new screen,
// so the two always match. Newest first.
//
// To add an update: put its screenshots (fresh Simulator captures of seed accounts, never real people's photos;
// 600 px wide JPEGs) in ./shots/<version>/, import them below, and add an entry at the top with `released: null`.
// The app shows an entry in builds of that version and later, TestFlight included. The website shows it only
// once `released` has the App Store release date, so pickld.me never describes what people can't get yet.
// Copy follows AGENTS.md "Honest copy": only what that version does.

import fourZeroThreeFeed from './shots/4.0.3/feed.jpg';
import fourZeroThreeMention from './shots/4.0.3/mention.jpg';
import fourZeroThreeProfile from './shots/4.0.3/profile.jpg';
import fourZeroThreeStickers from './shots/4.0.3/stickers.jpg';

/** A bundled screenshot: next/image's static import on the website, an asset id in the app. */
export type ScreenshotImage = typeof fourZeroThreeFeed;

export type ReleaseSection = {
  title: string;
  points: string[];
  /** One screenshot of what the section describes. */
  shot?: { image: ScreenshotImage; alt: string };
};

export type Release = {
  /** The store version (CFBundleShortVersionString), e.g. "4.0.3". */
  version: string;
  /** App Store release date (YYYY-MM-DD), or null while the version is only in TestFlight. */
  released: string | null;
  title: string;
  sections: ReleaseSection[];
  /** Closing line; the support email follows it. */
  thanks: string;
};

export const releases: Release[] = [
  {
    version: '4.0.3',
    released: '2026-12-03',
    title: 'A calmer, roomier Pickld.',
    sections: [
      {
        title: 'A fresh look at your moments',
        points: [
          'A new Moments feed with bigger photos. Double tap to like, pinch to zoom, and see comments right under each post.',
          'Open any moment and swipe through the whole jar, or jump to one from the thumbnail strip.',
          'Tap any name or photo to visit that person’s profile.',
        ],
        shot: { image: fourZeroThreeFeed, alt: 'The Moments feed: a big photo with its comments underneath' },
      },
      {
        title: 'Tagging, made simple',
        points: [
          'Type @ to pick friends from a list.',
          'Tagged? Tap “Add to profile” and it’s on your Together tab. No more back and forth.',
        ],
        shot: { image: fourZeroThreeMention, alt: 'Typing @ in a caption opens a list of friends to tag' },
      },
      {
        title: 'A cleaner profile',
        points: [
          'Your moments start higher on the screen. Invite friends, Stickers and Settings now live in the menu at the top right.',
          'Together has its own tab, and you can tap a profile photo to see it up close.',
          'Friends’ profiles now show their moments even before they publish a jar.',
        ],
        shot: { image: fourZeroThreeProfile, alt: 'A profile with the menu at the top right open' },
      },
      {
        title: 'Stickers',
        points: [
          'Sticker packs now download when you need them.',
          'Every pack has a simpler page with one Get button, and swiping back takes you to the shop.',
        ],
        shot: { image: fourZeroThreeStickers, alt: 'A sticker pack’s page: its stickers, with Shop to go back' },
      },
      {
        title: 'Also',
        points: ['A slimmer jar bar on past days.', 'New icons throughout the app.'],
      },
    ],
    thanks: 'Thanks for keeping up with your people on Pickld. Questions or feedback:',
  },
];

/** Compares two X.Y.Z versions: negative when a is older than b, 0 when equal, positive when newer. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
