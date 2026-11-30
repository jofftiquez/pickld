import { useTranslation } from 'react-i18next';

import { ArrowPill } from '@/components/ArrowPill';
import { formatShortDate } from '@/lib/format';

export type DayStepperProps = {
  /** The day before, "YYYY-MM-DD". */
  previous: string;
  /** The day after: a date, 'today' for Today, or null on Today itself (there are no future days). */
  next: string | 'today' | null;
  onStep: (to: string | 'today') => void;
  locale?: string;
};

/**
 * Previous day and Next day (Joff): one pill with two arrows, at the top right of Today and the day page, in the
 * same spot on both, so tapping ‹ again and again keeps stepping back.
 */
export function DayStepper({ previous, next, onStep, locale }: DayStepperProps) {
  const { t } = useTranslation();
  // The calendar date itself, whatever the phone zone.
  const label = (date: string) => formatShortDate(new Date(`${date}T12:00:00Z`), 'UTC', locale);
  const nextLabel =
    next === null
      ? t('day.step.noNext')
      : next === 'today'
        ? t('day.step.nextToday')
        : t('day.step.next', { date: label(next) });
  return (
    <ArrowPill
      previous={{
        accessibilityLabel: t('day.step.previous', { date: label(previous) }),
        onPress: () => onStep(previous),
        testID: 'day-step-previous',
      }}
      next={{
        accessibilityLabel: nextLabel,
        onPress: next === null ? undefined : () => onStep(next),
        testID: 'day-step-next',
      }}
    />
  );
}
