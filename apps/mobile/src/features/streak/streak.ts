// The calm streak (0194): days in a row the owner added a moment, worked out from their jar dates. Gentle by
// design: up to two missed days a calendar week (Monday to Sunday) are rest days that keep a run going on their
// own, days on a break (Take a break, 0180) are skipped, and today counts once it holds a moment, with no
// deadline. A run ends quietly only when a week has more misses than rest days. Owner-only; its notes are opt-in. Pure.
import { addDays, localDateIn, localTimeToInstant } from '@/lib/jars';

export const REST_DAYS_PER_WEEK = 2;

/** Settings and Today invalidate this when the switch, a break or the jars change. */
export const streakQueryKeys = { all: (userId: string) => ['streak', userId] as const };
/** A break longer than this many days is cut there, so one odd row can't make a huge loop. */
const MAX_BREAK_DAYS = 366;

/** How one day of the week strip looks. `empty`: a day with no moment that isn't a rest or a break day. */
export type StreakDayState = 'kept' | 'rest' | 'break' | 'empty' | 'today' | 'future';

export type StreakWeekDay = { date: string; state: StreakDayState };

export type Streak = {
  /** Days in the current run, today included once it holds a moment. 0 once a run has ended. */
  current: number;
  /** The longest run so far, the current one included. 0 when no day holds a moment yet. */
  longest: number;
  /** The run before the current one, when the current one is 0 ("A fresh start"). */
  lastRun: number;
  todayKept: boolean;
  /** Monday to Sunday of today's week. */
  week: StreakWeekDay[];
};

export type BreakPeriod = { startsAt: string; endsAt: string };

/** Day of the week of a YYYY-MM-DD date, Monday 0 to Sunday 6. */
function weekdayIndex(localDate: string): number {
  return (new Date(`${localDate}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/** The Monday on or before a date: the calendar week rest days are counted in. */
export function weekStart(localDate: string): string {
  return addDays(localDate, -weekdayIndex(localDate));
}

/** Every date a break touched, in `tz` (the phone's zone, which Take a break's own days use). */
export function breakDates(periods: readonly BreakPeriod[], tz: string): Set<string> {
  const dates = new Set<string>();
  for (const period of periods) {
    const start = new Date(period.startsAt);
    const end = new Date(period.endsAt);
    if (!(end.getTime() > start.getTime())) continue;
    const last = localDateIn(new Date(end.getTime() - 1), tz);
    let d = localDateIn(start, tz);
    for (let i = 0; d <= last && i < MAX_BREAK_DAYS; i += 1, d = addDays(d, 1)) dates.add(d);
  }
  return dates;
}

export function computeStreak(input: {
  /** Dates of the owner's jars that hold a moment (any status or visibility). */
  keptDates: Iterable<string>;
  /** Dates touched by a break (`breakDates`). */
  breaks: ReadonlySet<string>;
  /** Today as the app means it (`useToday().todayDate`). */
  today: string;
}): Streak {
  const { breaks, today } = input;
  const kept = new Set([...input.keptDates].filter((d) => d <= today));
  const todayKept = kept.has(today);
  const states = new Map<string, StreakDayState>();
  const earliest = [...kept].sort()[0];

  const runs: number[] = [];
  let run = 0;
  // The first run is anchored at today; older runs start at a kept day.
  let inRun = true;
  let restUsed = new Map<string, number>();
  // Rest days since the last kept day: they only count when an older kept day joins them to the run.
  let pendingRests: string[] = [];

  const endRun = () => {
    for (const d of pendingRests) states.set(d, 'empty');
    pendingRests = [];
    runs.push(run);
    run = 0;
    inRun = false;
  };

  if (earliest !== undefined) {
    for (let d = today; d >= earliest; d = addDays(d, -1)) {
      if (kept.has(d)) {
        if (!inRun) {
          inRun = true;
          restUsed = new Map();
        }
        run += 1;
        pendingRests = [];
        states.set(d, 'kept');
      } else if (d === today) {
        // Today without a moment yet: open, never a miss.
      } else if (breaks.has(d)) {
        states.set(d, 'break');
      } else if (!inRun) {
        states.set(d, 'empty');
      } else {
        const week = weekStart(d);
        const used = restUsed.get(week) ?? 0;
        if (used < REST_DAYS_PER_WEEK) {
          restUsed.set(week, used + 1);
          pendingRests.push(d);
          states.set(d, 'rest');
        } else {
          endRun();
          states.set(d, 'empty');
        }
      }
    }
  }
  if (inRun) endRun();

  const current = runs[0] ?? 0;
  const week = Array.from({ length: 7 }, (_, i): StreakWeekDay => {
    const date = addDays(weekStart(today), i);
    if (date > today) return { date, state: breaks.has(date) ? 'break' : 'future' };
    if (date === today && !todayKept) return { date, state: breaks.has(date) ? 'break' : 'today' };
    return { date, state: states.get(date) ?? 'empty' };
  });
  return {
    current,
    longest: Math.max(0, ...runs),
    lastRun: current === 0 ? (runs.slice(1).find((n) => n > 0) ?? 0) : 0,
    todayKept,
    week,
  };
}

/** Days that earn a milestone (the streak page's badges and a milestone note); every 100 after 365 too. */
export const MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365] as const;

export function isMilestone(days: number): boolean {
  return (MILESTONES as readonly number[]).includes(days) || (days > 365 && days % 100 === 0);
}

/** The next milestone above `days`. */
export function nextMilestone(days: number): number {
  return MILESTONES.find((m) => m > days) ?? (Math.floor(days / 100) + 1) * 100;
}

/** How far the jar's plant on the streak page has grown, 0 (a seed) to 6 (two flowers and sparkles). */
export function growthStage(days: number): number {
  if (days <= 0) return 0;
  if (days < 3) return 1;
  if (days < 7) return 2;
  if (days < 14) return 3;
  if (days < 30) return 4;
  if (days < 100) return 5;
  return 6;
}

// Streak notes (0194, opt-in): a few gentle local notifications, planned a day ahead and planned again on every
// open, so one never speaks from old news. Each kind has several lines (`streak.notes.<kind>.<n>` in en.json),
// rotated by date. None fire during quiet hours or a break.
export const STREAK_NOTE_PREFIX = 'pickld-streak:';
export const STREAK_NOTE_KINDS = ['milestone', 'rest', 'lastCall', 'welcomeBack'] as const;
export type StreakNoteKind = (typeof STREAK_NOTE_KINDS)[number];
export const STREAK_NOTE_COPIES = 5;
/** Which of a kind's lines a note uses (`streak.notes.<kind>.<copy>`). */
export type StreakNoteCopy = 0 | 1 | 2 | 3 | 4;
/** Morning notes at 09:00 and the last call at 20:00, local time. */
export const NOTE_MORNING = 9 * 60;
export const NOTE_EVENING = 20 * 60;
/** A break further out than this gets its welcome back once the next open plans it. */
const WELCOME_BACK_WINDOW_MS = 15 * 86_400_000;

export type PlannedStreakNote = {
  /** Stable per kind and date, so planning again replaces instead of duplicating. */
  id: string;
  kind: StreakNoteKind;
  fireAt: Date;
  /** The day count the note speaks of. */
  count: number;
  copy: StreakNoteCopy;
};

/** Quiet hours as minutes after midnight; `start > end` runs overnight (22:00–07:00). */
export type QuietHours = { start: number; end: number };

export function inQuiet(minutes: number, quiet: QuietHours | null): boolean {
  if (!quiet || quiet.start === quiet.end) return false;
  return quiet.start < quiet.end
    ? minutes >= quiet.start && minutes < quiet.end
    : minutes >= quiet.start || minutes < quiet.end;
}

export function planStreakNotes(input: {
  keptDates: readonly string[];
  breaks: ReadonlySet<string>;
  today: string;
  /** The phone's zone: notes fire at its 09:00 and 20:00. */
  tz: string;
  now: Date;
  breakUntil: Date | null;
  quiet: QuietHours | null;
}): PlannedStreakNote[] {
  const { keptDates, breaks, today, tz, now, breakUntil, quiet } = input;
  const streak = computeStreak({ keptDates, breaks, today });
  if (streak.longest === 0) return [];
  const notes: PlannedStreakNote[] = [];
  const add = (kind: StreakNoteKind, localDate: string, fireAt: Date, count: number) => {
    if (fireAt.getTime() <= now.getTime() || count <= 0) return;
    const day = Math.floor(Date.parse(`${localDate}T00:00:00Z`) / 86_400_000);
    notes.push({
      id: `${STREAK_NOTE_PREFIX}${kind}:${localDate}`,
      kind,
      fireAt,
      count,
      copy: ((day + STREAK_NOTE_KINDS.indexOf(kind)) % STREAK_NOTE_COPIES) as StreakNoteCopy,
    });
  };
  // A morning note waits for the end of quiet hours that run past 09:00.
  const morning = (localDate: string) =>
    localTimeToInstant(localDate, inQuiet(NOTE_MORNING, quiet) && quiet ? quiet.end : NOTE_MORNING, tz);
  const tomorrow = addDays(today, 1);

  if (breakUntil && breakUntil.getTime() > now.getTime()) {
    // On a break: only the welcome back, the morning the break is over (or as it ends, if that's later).
    if (breakUntil.getTime() - now.getTime() <= WELCOME_BACK_WINDOW_MS) {
      const endDate = localDateIn(breakUntil, tz);
      const at = new Date(Math.max(breakUntil.getTime(), morning(endDate).getTime()));
      add('welcomeBack', endDate, at, streak.current);
    }
    return notes;
  }
  if (streak.todayKept) {
    if (isMilestone(streak.current)) add('milestone', tomorrow, morning(tomorrow), streak.current);
    return notes;
  }
  if (streak.current === 0) return notes;
  // Today is still empty: if it closes empty, is it a rest day or the end of the run? Rest days go to the newest
  // misses, so an empty today can also cut the run short (8 days becoming 1); that counts as an end.
  const ifMissed = computeStreak({ keptDates, breaks, today: tomorrow });
  if (ifMissed.current >= streak.current) add('rest', tomorrow, morning(tomorrow), ifMissed.current);
  else if (!inQuiet(NOTE_EVENING, quiet)) add('lastCall', today, localTimeToInstant(today, NOTE_EVENING, tz), streak.current);
  return notes;
}
