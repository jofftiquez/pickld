// Data for the calm streak (0194), read as the owner through RLS: the Show my streak and Streak notes switches,
// quiet hours and the break's end (notification_prefs), the dates of their jars that hold a moment, and their
// break history (break_periods). Today passes whether today's grid holds a moment, so a photo still waiting in the
// offline queue counts at once. Kept as plain strings: the query cache is saved to disk as JSON (NFR-OFF-03).
// `useStreakSync` runs on Today: it keeps the phone's streak notes and the streak widget in step.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { z } from 'zod';

import { parseLocalTime } from '@/features/reminders/reminderPlan';
import { notificationsAllowed } from '@/features/reminders/pushToken';
import { expoReminderApi, type ReminderApi, type ReminderContent } from '@/features/reminders/syncReminders';
import { settingsQueryKeys } from '@/features/settings/useSettings';
import { StreakWidget, widgetColors } from '@/features/widgets/widgets';
import { useAuthStore } from '@/lib/authStore';
import { getSupabase } from '@/lib/supabase';

import {
  breakDates,
  computeStreak,
  planStreakNotes,
  STREAK_NOTE_PREFIX,
  streakQueryKeys,
  type PlannedStreakNote,
  type QuietHours,
  type Streak,
} from './streak';
import { streakWidgetTimeline, type StreakWidgetStrings } from './streakWidget';

const data = z.object({
  showStreak: z.boolean(),
  streakNotes: z.boolean(),
  breakUntil: z.string().nullable(),
  quiet: z.object({ start: z.string(), end: z.string() }).nullable(),
  keptDates: z.array(z.string()),
  breaks: z.array(z.object({ startsAt: z.string(), endsAt: z.string() })),
});
export type StreakData = z.infer<typeof data>;

async function fetchStreakData(userId: string): Promise<StreakData> {
  const supabase = getSupabase();
  const [prefs, jars, breaks] = await Promise.all([
    supabase
      .from('notification_prefs')
      .select('show_streak, streak_notes, break_until, quiet_hours, quiet_start, quiet_end')
      .eq('user_id', userId)
      .single(),
    // Newest first: past the API's row limit (about three years of days) only the oldest drop out.
    supabase
      .from('jars')
      .select('local_date')
      .eq('user_id', userId)
      .gt('moment_count', 0)
      .order('local_date', { ascending: false }),
    supabase.from('break_periods').select('starts_at, ends_at').eq('user_id', userId),
  ]);
  if (prefs.error) throw new Error(prefs.error.message);
  if (jars.error) throw new Error(jars.error.message);
  if (breaks.error) throw new Error(breaks.error.message);
  return data.parse({
    showStreak: prefs.data.show_streak,
    streakNotes: prefs.data.streak_notes,
    breakUntil: prefs.data.break_until,
    quiet: prefs.data.quiet_hours ? { start: prefs.data.quiet_start, end: prefs.data.quiet_end } : null,
    keptDates: jars.data.map((j) => j.local_date),
    breaks: breaks.data.map((b) => ({ startsAt: b.starts_at, endsAt: b.ends_at })),
  });
}

export type StreakView =
  | { kind: 'running'; streak: Streak }
  /** On a break now: the run waits, and `breakEnds` is when it carries on. */
  | { kind: 'paused'; streak: Streak; breakEnds: Date }
  /** The last run ended and today holds nothing yet. */
  | { kind: 'fresh'; streak: Streak };

/** The days that count, today included once it holds a moment (a photo in the queue counts at once). */
function keptWithToday(d: StreakData, today: string, todayHeld: boolean): string[] {
  return todayHeld ? [...d.keptDates, today] : d.keptDates;
}

/** What the streak shows, or null: switched off, still loading, or no moment yet. */
export function streakView(input: {
  data: StreakData | undefined;
  today: string;
  todayHeld: boolean;
  now: Date;
  tz: string;
}): StreakView | null {
  const { data: d, today, todayHeld, now, tz } = input;
  if (!d?.showStreak) return null;
  const breakEnds = d.breakUntil ? new Date(d.breakUntil) : null;
  const onBreak = breakEnds !== null && breakEnds.getTime() > now.getTime();
  const streak = computeStreak({
    keptDates: keptWithToday(d, today, todayHeld),
    breaks: breakDates(d.breaks, tz),
    today,
  });
  if (streak.longest === 0) return null;
  if (onBreak && !streak.todayKept) return { kind: 'paused', streak, breakEnds };
  return streak.current > 0 ? { kind: 'running', streak } : { kind: 'fresh', streak };
}

/** The streak's data and its two switches (Show my streak, Streak notes), shared with Settings. */
export function useStreak() {
  const userId = useAuthStore((s) => s.session?.user.id ?? null);
  const queryClient = useQueryClient();
  const key = streakQueryKeys.all(userId ?? '');
  const query = useQuery({ queryKey: key, queryFn: () => fetchStreakData(userId ?? ''), enabled: userId !== null });
  const save = useMutation({
    mutationFn: async (change: { show_streak: boolean } | { streak_notes: boolean }) => {
      const { error } = await getSupabase()
        .from('notification_prefs')
        .update(change)
        .eq('user_id', userId ?? '');
      if (error) throw new Error(error.message);
    },
    onMutate: (change) => {
      const before = queryClient.getQueryData<StreakData>(key);
      if (before) {
        queryClient.setQueryData<StreakData>(
          key,
          'show_streak' in change
            ? { ...before, showStreak: change.show_streak }
            : { ...before, streakNotes: change.streak_notes },
        );
      }
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) queryClient.setQueryData(key, ctx.before);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: settingsQueryKeys.prefs(userId ?? '') });
    },
  });
  return {
    userId,
    data: query.data,
    failed: query.isError,
    refetch: () => void query.refetch(),
    /** Hide my streak: Settings → Calm → Show my streak off. */
    hide: () => save.mutate({ show_streak: false }),
    show: () => save.mutate({ show_streak: true }),
    setNotes: (on: boolean) => save.mutate({ streak_notes: on }),
  };
}

/** Keeps the phone's streak notes equal to the plan: notes no longer planned are cancelled, the rest replaced. */
export async function syncStreakNotes(
  planned: readonly PlannedStreakNote[],
  contentOf: (note: PlannedStreakNote) => ReminderContent,
  api: ReminderApi,
): Promise<void> {
  const keep = new Set(planned.map((n) => n.id));
  const existing = (await api.scheduledIds()).filter((id) => id.startsWith(STREAK_NOTE_PREFIX));
  for (const id of existing) if (!keep.has(id)) await api.cancel(id);
  for (const n of planned) await api.schedule(n.id, { ...contentOf(n), data: { kind: 'streak' } }, n.fireAt);
}

const quietOf = (q: StreakData['quiet']): QuietHours | null => {
  const start = q ? parseLocalTime(q.start) : null;
  const end = q ? parseLocalTime(q.end) : null;
  return start === null || end === null ? null : { start, end };
};

/** Today keeps the streak notes and the streak widget current: on open, as today fills, and on any change. */
export function useStreakSync(input: { data: StreakData | undefined; today: string; todayHeld: boolean; tz: string }) {
  const { t } = useTranslation();
  const { data: d, today, todayHeld, tz } = input;

  useEffect(() => {
    if (!d) return;
    let cancelled = false;
    const now = new Date();
    const plan =
      d.showStreak && d.streakNotes
        ? planStreakNotes({
            keptDates: keptWithToday(d, today, todayHeld),
            breaks: breakDates(d.breaks, tz),
            today,
            tz,
            now,
            breakUntil: d.breakUntil ? new Date(d.breakUntil) : null,
            quiet: quietOf(d.quiet),
          })
        : [];
    void (async () => {
      // Turning notes off (or nothing to say) only cancels, which needs no permission.
      if (plan.length > 0 && !(await notificationsAllowed())) return;
      if (cancelled) return;
      await syncStreakNotes(
        plan,
        (n) => ({
          title: t(`streak.notes.${n.kind}.${n.copy}.title`, { count: n.count }),
          body: t(`streak.notes.${n.kind}.${n.copy}.body`, { count: n.count }),
        }),
        expoReminderApi,
      );
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [d, today, todayHeld, tz, t]);

  useEffect(() => {
    if (Platform.OS !== 'ios' || !d) return;
    const now = new Date();
    const viewAt = (day: string, held: boolean, at: Date) =>
      streakView({ data: d, today: day, todayHeld: held, now: at, tz });
    const strings: StreakWidgetStrings = {
      unit: (count) => t('streak.widget.unit', { count }),
      keptToday: t('streak.widget.keptToday'),
      openToday: t('streak.widget.openToday'),
      paused: t('streak.widget.paused'),
      fresh: t('streak.widget.fresh'),
      hidden: t('streak.widget.hidden'),
      inline: (count) => t('streak.widget.inline', { count }),
      label: (count, subline) => t('streak.widget.label', { count, subline }),
    };
    const entries = streakWidgetTimeline({ today, todayHeld, now, tz, viewAt, hidden: !d.showStreak, strings });
    try {
      StreakWidget.updateTimeline(entries.map((e) => ({ date: e.date, props: { ...e.props, colors: widgetColors } })));
    } catch {
      // Widgets are optional: a build without the extension (Expo Go, tests) just skips them.
    }
  }, [d, today, todayHeld, tz, t]);
}
