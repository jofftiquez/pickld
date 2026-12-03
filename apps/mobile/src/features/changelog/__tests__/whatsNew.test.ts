import { compareVersions, releases as shipped, type Release } from '../releases';
import { decideWhatsNew, releasesUpTo } from '../whatsNew';

const release = (version: string): Release => ({ version, released: null, title: version, sections: [], thanks: '' });
// Newest first, as in releases.ts; 4.0.10 is newer than 4.0.9 even though it sorts first as text.
const all = [release('4.0.10'), release('4.0.9'), release('4.0.3')];

test('versions compare by number, not as text', () => {
  expect(compareVersions('4.0.10', '4.0.9')).toBeGreaterThan(0);
  expect(compareVersions('4.0.3', '4.1.0')).toBeLessThan(0);
  expect(compareVersions('4.0.3', '4.0.3')).toBe(0);
});

test('a build describes only its own version and older ones', () => {
  expect(releasesUpTo(all, '4.0.9').map((r) => r.version)).toEqual(['4.0.9', '4.0.3']);
  expect(releasesUpTo(all, '4.0.0')).toEqual([]);
});

test('after an update the newest notes this build has open once', () => {
  // Updating from 4.0.0, which stored nothing, still signed in.
  expect(decideWhatsNew(all, '4.0.9', null, true)).toEqual({ kind: 'show', version: '4.0.9' });
  // Updating from a build that already showed older notes, even after signing in again on this launch.
  expect(decideWhatsNew(all, '4.0.10', '4.0.9', false)).toEqual({ kind: 'show', version: '4.0.10' });
  // Already shown.
  expect(decideWhatsNew(all, '4.0.10', '4.0.10', true)).toEqual({ kind: 'none' });
  // A build with no notes of its own doesn't reopen the last ones.
  expect(decideWhatsNew([release('4.0.3')], '4.0.4', '4.0.3', true)).toEqual({ kind: 'none' });
});

test('a new install remembers the notes without showing them', () => {
  expect(decideWhatsNew(all, '4.0.10', null, false)).toEqual({ kind: 'mark', version: '4.0.10' });
});

test('every shipped release is newest first, with alt text on each screenshot', () => {
  const versions = shipped.map((r) => r.version);
  expect([...versions].sort((a, b) => compareVersions(b, a))).toEqual(versions);
  for (const section of shipped.flatMap((r) => r.sections)) {
    if (section.shot) expect(section.shot.alt.length).toBeGreaterThan(0);
  }
});
