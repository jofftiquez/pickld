// What's new once after an update: the newest notes this build has open by themselves the first time someone who
// updated reaches the main tabs. A new install doesn't get them (it is all new), and they never open twice.
import Storage from 'expo-sqlite/kv-store';

import { useAuthStore } from '@/lib/authStore';

import { compareVersions, type Release } from './releases';

/** On this phone: the newest version whose notes were shown, or marked as known on a new install. */
const SEEN_KEY = 'whatsNew:seen';

/** The releases this build can describe (its own version and older), newest first. */
export function releasesUpTo(all: readonly Release[], installed: string): Release[] {
  return all.filter((r) => compareVersions(r.version, installed) <= 0);
}

export type WhatsNewDecision =
  | { kind: 'none' }
  /** Remember the version without showing it (a new install, or a sign-in on this launch). */
  | { kind: 'mark'; version: string }
  | { kind: 'show'; version: string };

/**
 * `launchedSignedIn`: this launch began with a session saved on the phone. 4.0.0 kept no record of shown notes,
 * so when nothing is stored that tells an update (still signed in) from a new install (which starts signed out).
 */
export function decideWhatsNew(
  all: readonly Release[],
  installed: string,
  seen: string | null,
  launchedSignedIn: boolean,
): WhatsNewDecision {
  const latest = releasesUpTo(all, installed)[0];
  if (!latest) return { kind: 'none' };
  if (seen !== null && compareVersions(seen, latest.version) >= 0) return { kind: 'none' };
  if (seen === null && !launchedSignedIn) return { kind: 'mark', version: latest.version };
  return { kind: 'show', version: latest.version };
}

// Read when auth first leaves 'loading', before anyone could sign in on this launch.
let launchedSignedIn: boolean | null = null;
function noteLaunch(status: string) {
  if (launchedSignedIn === null && status !== 'loading') launchedSignedIn = status === 'signedIn';
}
noteLaunch(useAuthStore.getState().status);
useAuthStore.subscribe((s) => noteLaunch(s.status));

/**
 * Whether to open the notes now, and records the answer: a version shown or marked counts as seen at once, so
 * closing the app with the sheet open doesn't bring it back.
 */
export async function takeWhatsNew(all: readonly Release[], installed: string): Promise<string | null> {
  const decision = decideWhatsNew(all, installed, await Storage.getItem(SEEN_KEY), launchedSignedIn ?? false);
  if (decision.kind === 'none') return null;
  await Storage.setItem(SEEN_KEY, decision.version);
  return decision.kind === 'show' ? decision.version : null;
}
