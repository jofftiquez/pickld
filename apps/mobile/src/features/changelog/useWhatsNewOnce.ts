import Constants from 'expo-constants';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { releases } from './releases';
import { takeWhatsNew } from './whatsNew';

/** The main tabs, where the notes may open: not over onboarding, a deep link or a push someone tapped. */
const TAB_PATHS = new Set(['/today', '/moments', '/jars', '/discover']);

/**
 * Opens What's new by itself, once, after an update (see whatsNew.ts). Checked the first time a main tab is in front
 * on each launch; `ready` waits for a session and for the splash to go, so the sheet doesn't open behind it.
 */
export function useWhatsNewOnce(ready: boolean) {
  const router = useRouter();
  const onTab = TAB_PATHS.has(usePathname());
  const checked = useRef(false);
  useEffect(() => {
    if (!ready || !onTab || checked.current) return;
    checked.current = true;
    void takeWhatsNew(releases, Constants.expoConfig?.version ?? '').then((version) => {
      if (version) router.push({ pathname: '/whats-new', params: { from: 'update' } });
    });
  }, [ready, onTab, router]);
}
