import en from '@/i18n/en.json';

import {
  breakDates,
  computeStreak,
  growthStage,
  isMilestone,
  nextMilestone,
  planStreakNotes,
  STREAK_NOTE_COPIES,
  STREAK_NOTE_KINDS,
} from '../streak';

// Thu 2026-12-03; its week runs Mon Nov 30 to Sun Dec 6.
const TODAY = '2026-12-03';

/** Every date from `from` to `to`, inclusive. */
function days(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000) {
    out.push(new Date(t).toISOString().slice(0, 10));
  }
  return out;
}

const none = new Set<string>();
const week = (s: ReturnType<typeof computeStreak>) => s.week.map((d) => d.state).join(' ');

describe('computeStreak', () => {
  it('keeps the run through yesterday while today is still open', () => {
    const s = computeStreak({ keptDates: days('2026-11-21', '2026-12-02'), breaks: none, today: TODAY });
    expect(s).toMatchObject({ current: 12, longest: 12, todayKept: false });
    expect(week(s)).toBe('kept kept kept today future future future');
  });

  it('counts today once it holds a moment', () => {
    const s = computeStreak({ keptDates: days('2026-11-21', TODAY), breaks: none, today: TODAY });
    expect(s.current).toBe(13);
    expect(s.week[3]).toEqual({ date: TODAY, state: 'kept' });
  });

  it('gives each calendar week its own two rest days', () => {
    // Two misses in the week of Nov 23 (25, 28) and two in this week (Nov 30, Dec 1): no week has three.
    const kept = [...days('2026-11-16', '2026-11-24'), '2026-11-26', '2026-11-27', '2026-11-29', '2026-12-02', TODAY];
    const s = computeStreak({ keptDates: kept, breaks: none, today: TODAY });
    expect(s).toMatchObject({ current: 14, longest: 14 });
    expect(week(s)).toBe('rest rest kept kept future future future');
  });

  it('ends a run quietly at a third miss in one week, and the rests before it stop counting', () => {
    // Week of Nov 23: kept to the 26th, then the 27th, 28th and 29th missed.
    const kept = [...days('2026-11-20', '2026-11-26'), '2026-11-30', '2026-12-01', '2026-12-02'];
    const s = computeStreak({ keptDates: kept, breaks: none, today: TODAY });
    expect(s).toMatchObject({ current: 3, longest: 7, lastRun: 0 });
  });

  it('offers a fresh start with the last run when the current run has ended', () => {
    const s = computeStreak({ keptDates: days('2026-11-20', '2026-11-26'), breaks: none, today: TODAY });
    expect(s).toMatchObject({ current: 0, longest: 7, lastRun: 7 });
    // Dec 1 and Dec 2 would have been rests, but no kept day joins them to a run: plain days, not rest days.
    expect(week(s)).toBe('empty empty empty today future future future');
  });

  it('uses rest days to keep the run while yesterday and the day before were missed', () => {
    const s = computeStreak({ keptDates: days('2026-11-23', '2026-11-30'), breaks: none, today: TODAY });
    expect(s.current).toBe(8);
    expect(week(s)).toBe('kept rest rest today future future future');
  });

  it('skips days on a break without using rest days', () => {
    // A week-long break, then one miss (a rest) and today.
    const breaks = new Set([...days('2026-11-25', '2026-12-01'), '2026-12-04', '2026-12-05']);
    const s = computeStreak({ keptDates: [...days('2026-11-20', '2026-11-24'), TODAY], breaks, today: TODAY });
    expect(s.current).toBe(6);
    expect(week(s)).toBe('break break rest kept break break future');
  });

  it('starts a new run of one when today follows a run that ended', () => {
    const s = computeStreak({ keptDates: [...days('2026-11-16', '2026-11-29'), TODAY], breaks: none, today: TODAY });
    expect(s).toMatchObject({ current: 1, longest: 14, lastRun: 0 });
  });

  it('is empty before the first moment, and ignores dates after today', () => {
    expect(computeStreak({ keptDates: [], breaks: none, today: TODAY })).toMatchObject({ current: 0, longest: 0 });
    expect(computeStreak({ keptDates: ['2026-12-04'], breaks: none, today: TODAY }).longest).toBe(0);
  });
});

describe('breakDates', () => {
  // A 3-day break taken in Manila: Dec 3 00:00 to Dec 6 00:00 local (UTC+8).
  const period = { startsAt: '2026-12-02T16:00:00Z', endsAt: '2026-12-05T16:00:00Z' };

  it('covers the break’s own days in the phone’s zone', () => {
    expect([...breakDates([period], 'Asia/Manila')]).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
    expect([...breakDates([period], 'UTC')]).toEqual(['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  });

  it('leaves out a break ended the moment it began', () => {
    expect(breakDates([{ startsAt: period.startsAt, endsAt: period.startsAt }], 'Asia/Manila').size).toBe(0);
  });
});

describe('milestones and growth', () => {
  it('names the next milestone, and every hundred after a year', () => {
    expect([nextMilestone(0), nextMilestone(3), nextMilestone(7), nextMilestone(365)]).toEqual([3, 7, 14, 400]);
    expect([isMilestone(7), isMilestone(8), isMilestone(400), isMilestone(450)]).toEqual([true, false, true, false]);
  });

  it('grows the plant at 3, 7, 14, 30 and 100 days', () => {
    expect([0, 1, 2, 3, 6, 7, 13, 14, 29, 30, 99, 100].map(growthStage)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6]);
  });
});

describe('planStreakNotes', () => {
  const MANILA = 'Asia/Manila'; // UTC+8
  const noon = new Date('2026-12-03T04:00:00Z'); // 12:00 in Manila on TODAY
  const base = { breaks: none, today: TODAY, tz: MANILA, now: noon, breakUntil: null, quiet: null };
  const plan = (over: Partial<Parameters<typeof planStreakNotes>[0]> & { keptDates: string[] }) =>
    planStreakNotes({ ...base, ...over }).map((n) => ({ kind: n.kind, at: n.fireAt.toISOString(), count: n.count }));

  it('celebrates a milestone reached today the next morning', () => {
    expect(plan({ keptDates: days('2026-11-27', TODAY) })).toEqual([
      { kind: 'milestone', at: '2026-12-04T01:00:00.000Z', count: 7 },
    ]);
    expect(plan({ keptDates: days('2026-11-26', TODAY) })).toEqual([]);
  });

  it('says tomorrow morning that an empty today was a rest day, while rest days are left', () => {
    expect(plan({ keptDates: days('2026-11-23', '2026-12-02') })).toEqual([
      { kind: 'rest', at: '2026-12-04T01:00:00.000Z', count: 10 },
    ]);
  });

  it('sends one last call at 20:00 only when an empty today would end the run', () => {
    // Nov 30 and Dec 1 already used this week's two rest days.
    const kept = [...days('2026-11-23', '2026-11-29'), '2026-12-02'];
    expect(plan({ keptDates: kept })).toEqual([{ kind: 'lastCall', at: '2026-12-03T12:00:00.000Z', count: 8 }]);
    expect(plan({ keptDates: kept, now: new Date('2026-12-03T12:30:00Z') })).toEqual([]);
    expect(plan({ keptDates: kept, quiet: { start: 19 * 60, end: 7 * 60 } })).toEqual([]);
  });

  it('waits for quiet hours to end before a morning note', () => {
    const [note] = plan({ keptDates: days('2026-11-23', '2026-12-02'), quiet: { start: 22 * 60, end: 10 * 60 } });
    expect(note?.at).toBe('2026-12-04T02:00:00.000Z');
  });

  it('stays silent during a break, then welcomes the person back the morning it ends', () => {
    const breakUntil = new Date('2026-12-05T16:00:00Z'); // Dec 6 00:00 in Manila
    expect(plan({ keptDates: days('2026-11-27', '2026-12-02'), breakUntil })).toEqual([
      { kind: 'welcomeBack', at: '2026-12-06T01:00:00.000Z', count: 6 },
    ]);
  });

  it('rotates through the lines from one day to the next', () => {
    const a = planStreakNotes({ ...base, keptDates: days('2026-11-23', '2026-12-02') })[0];
    const b = planStreakNotes({
      ...base,
      today: '2026-12-04',
      now: new Date('2026-12-04T04:00:00Z'),
      keptDates: days('2026-11-23', '2026-12-03'),
    })[0];
    expect(a?.kind).toBe('rest');
    expect(b?.kind).toBe('rest');
    expect(a?.copy).not.toBe(b?.copy);
  });
});

it('has a title and body for every line a note can pick', () => {
  for (const kind of STREAK_NOTE_KINDS) {
    const lines: Record<string, { title?: string; body?: string }> = en.streak.notes[kind];
    for (let copy = 0; copy < STREAK_NOTE_COPIES; copy += 1) {
      expect([kind, copy, lines[String(copy)]?.title?.length]).toEqual([kind, copy, expect.any(Number)]);
      expect([kind, copy, lines[String(copy)]?.body?.length]).toEqual([kind, copy, expect.any(Number)]);
    }
  }
});
