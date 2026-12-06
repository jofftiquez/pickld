// Rate Pickld on the App Store. Apple's own rating prompt, asked rarely and only at a good moment: once the
// publish celebration has finished on the page it returned to, after the account's third publish on this
// phone, at most once per app version and 120 days (Apple itself shows it at most 3 times a year), never on a
// break or in quiet hours (Calm by default). Settings → Rate Pickld opens the App Store review page any time.
// iOS only for now. What has happened is kept on the phone, per account.
import { useQueryClient } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import * as StoreReview from 'expo-store-review';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { z } from 'zod';

import { phoneTimeZone } from '@/features/jar/useToday';
import { parseLocalTime } from '@/features/reminders/reminderPlan';
import { fetchPrefs, settingsQueryKeys, type NotificationPrefs } from '@/features/settings/useSettings';
import { inQuiet } from '@/features/streak/streak';
import { appVersion } from '@/lib/appVersion';
import { localDateIn, localTimeToInstant } from '@/lib/jars';
import { useScreenFocused } from '@/lib/useScreenFocused';

export const PUBLISHES_BEFORE_ASKING = 3;
export const DAYS_BETWEEN_ASKS = 120;
const DAY = 86_400_000;

const savedSchema = z.object({
  publishes: z.number().int().nonnegative(),
  askedAt: z.string().nullable(),
  askedVersion: z.string().nullable(),
});
export type RatingState = z.infer<typeof savedSchema>;
const FRESH: RatingState = { publishes: 0, askedAt: null, askedVersion: null };

const key = (userId: string) => `ratingPrompt:${userId}`;

async function read(userId: string): Promise<RatingState> {
  const raw = await Storage.getItem(key(userId));
  if (!raw) return FRESH;
  try {
    return savedSchema.parse(JSON.parse(raw));
  } catch {
    return FRESH;
  }
}

/** Whether to ask now. `prefs` null: unknown (offline), so not now. */
export function shouldAskForRating(
  state: RatingState,
  input: {
    now: Date;
    tz: string;
    version: string;
    prefs: Pick<NotificationPrefs, 'break_until' | 'quiet_hours' | 'quiet_start' | 'quiet_end'> | null;
  },
): boolean {
  const { now, tz, version, prefs } = input;
  if (state.publishes < PUBLISHES_BEFORE_ASKING) return false;
  if (state.askedVersion === version) return false;
  if (state.askedAt && now.getTime() - Date.parse(state.askedAt) < DAYS_BETWEEN_ASKS * DAY) return false;
  if (!prefs) return false;
  if (prefs.break_until && Date.parse(prefs.break_until) > now.getTime()) return false;
  if (prefs.quiet_hours) {
    const start = parseLocalTime(prefs.quiet_start);
    const end = parseLocalTime(prefs.quiet_end);
    const minutes = Math.floor((now.getTime() - localTimeToInstant(localDateIn(now, tz), 0, tz).getTime()) / 60_000);
    if (start !== null && end !== null && inQuiet(minutes, { start, end })) return false;
  }
  return true;
}

/** Called once a jar is published from /publish. */
export async function recordPublish(userId: string): Promise<void> {
  const state = await read(userId);
  await Storage.setItem(key(userId), JSON.stringify({ ...state, publishes: state.publishes + 1 }));
}

/** On the page a publish returned to: asks once its celebration has finished, if the rule above allows. */
export function useRatingAfterPublish(userId: string | null, celebrating: boolean): void {
  const queryClient = useQueryClient();
  const focused = useScreenFocused();
  const wasCelebrating = useRef(false);
  useEffect(() => {
    const ended = wasCelebrating.current && !celebrating;
    wasCelebrating.current = celebrating;
    if (!ended || !focused || userId === null || Platform.OS !== 'ios') return;
    void (async () => {
      const state = await read(userId);
      const prefs = await queryClient
        .fetchQuery({ queryKey: settingsQueryKeys.prefs(userId), queryFn: () => fetchPrefs(userId), staleTime: 60_000 })
        .catch(() => null);
      const now = new Date();
      const version = appVersion();
      if (!shouldAskForRating(state, { now, tz: phoneTimeZone(), version, prefs })) return;
      if (!(await StoreReview.isAvailableAsync())) return;
      await Storage.setItem(
        key(userId),
        JSON.stringify({ ...state, askedAt: now.toISOString(), askedVersion: version }),
      );
      await StoreReview.requestReview();
    })().catch(() => {});
  }, [celebrating, focused, queryClient, userId]);
}
