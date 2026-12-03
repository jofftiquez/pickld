// The streak widget's timeline (0194). Like the Today widget (widgetPayload.ts) it runs with no i18n or app state,
// so the app works out every string here. Two entries: now, and the new day at local midnight, when today's
// count no longer holds a moment and the sprout goes back to waiting. Pure.
import { addDays, localTimeToInstant } from '@/lib/jars';

import type { StreakView } from './useStreak';

/** Props of the streak widget in every size (small home screen, Lock Screen circle and inline). */
export type StreakWidgetProps = {
  /** "12", or '' when the streak is turned off. */
  count: string;
  /** "days in a row". */
  unit: string;
  subline: string;
  /** One Lock Screen line: "12-day streak". */
  inline: string;
  /** What VoiceOver reads for the whole widget. */
  label: string;
  /** Today holds a moment: the sprout is green, otherwise muted. */
  kept: boolean;
  url: string;
};

export type StreakWidgetStrings = {
  unit: (count: number) => string;
  keptToday: string;
  openToday: string;
  paused: string;
  fresh: string;
  hidden: string;
  inline: (count: number) => string;
  label: (count: number, subline: string) => string;
};

export function streakWidgetProps(view: StreakView | null, hidden: boolean, s: StreakWidgetStrings): StreakWidgetProps {
  const url = 'pickld://streak';
  if (hidden) return { count: '', unit: '', subline: s.hidden, inline: s.hidden, label: s.hidden, kept: false, url };
  const current = view?.kind === 'fresh' || view === null ? 0 : view.streak.current;
  const kept = view?.streak.todayKept ?? false;
  const subline =
    view === null || view.kind === 'fresh' ? s.fresh : view.kind === 'paused' ? s.paused : kept ? s.keptToday : s.openToday;
  return {
    count: String(current),
    unit: s.unit(current),
    subline,
    inline: s.inline(current),
    label: s.label(current, subline),
    kept,
    url,
  };
}

export function streakWidgetTimeline(input: {
  today: string;
  todayHeld: boolean;
  now: Date;
  tz: string;
  /** The streak on a day, with or without a moment, at an instant. */
  viewAt: (today: string, todayHeld: boolean, at: Date) => StreakView | null;
  hidden: boolean;
  strings: StreakWidgetStrings;
}): { date: Date; props: StreakWidgetProps }[] {
  const { today, todayHeld, now, tz, viewAt, hidden, strings } = input;
  const tomorrow = addDays(today, 1);
  const midnight = localTimeToInstant(tomorrow, 0, tz);
  return [
    { date: now, props: streakWidgetProps(viewAt(today, todayHeld, now), hidden, strings) },
    { date: midnight, props: streakWidgetProps(viewAt(tomorrow, false, midnight), hidden, strings) },
  ];
}
