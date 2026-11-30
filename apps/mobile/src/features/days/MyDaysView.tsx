import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ArrowPill } from '@/components/ArrowPill';
import { BaseButton, PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { JarGraphic } from '@/components/JarGraphic';
import { RoundIconButton } from '@/components/RoundIconButton';
import { ScreenToolbar } from '@/components/ScreenToolbar';
import { hitSlopFor } from '@/lib/hitSlop';
import { deviceLocale } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import { CalendarDay, PublishedBadge } from './CalendarDay';
import { DatePickerSheet } from './DatePickerSheet';
import { MonthPickerSheet } from './MonthPickerSheet';
import { MOMENTS_PER_JAR, type DayCell, type MonthGrid, type MonthNav } from './monthGrid';

export type MyDaysViewProps = {
  /** A first-time guide tip (FR-ONB-10), under the Not published row. */
  guideTip?: ReactNode;
  grid: MonthGrid;
  /** Moments across the shown month's jars. */
  momentCount: number;
  nav: MonthNav;
  selectedDate: string | null;
  /** Safe-area insets. */
  insets: { top: number; bottom: number };
  /** Back to where My days was opened from (Today's calendar button). */
  onBack?: () => void;
  onPrevious: () => void;
  onNext: () => void;
  /** Opens a tapped day (D-153): its page for a past day, the Today tab for today. */
  onSelectDay: (date: string) => void;
  /** Opens Memories (FR-DAY-03). */
  onMemories?: () => void;
  /** Past days from the last week that weren't published or kept to myself; the Not published row shows above 0. */
  unpublishedCount?: number;
  /** Opens Not published. */
  onUnpublished?: () => void;
  /** The months the month picker offers, oldest first: the range Previous and Next reach (`monthsBetween`). */
  pickableMonths?: readonly string[];
  /** Jumps to a month chosen in the month picker. Without it the month line is plain text. */
  onPickMonth?: (month: string) => void;
  /** Opens the day page for a date chosen in the date picker (D-141). Without it there is no Go to a date. */
  onPickDate?: (date: string) => void;
  /** Today in the phone zone, "YYYY-MM-DD", for the date picker. */
  today?: string;
  /** The owner's lid color, on the jars of published days. */
  lidColor?: string;
  locale?: string;
};

// Calendar dates carry no zone; formatting them at UTC midnight keeps the day from shifting.
const utc = (date: string) => new Date(`${date}T00:00:00Z`);

function monthLabel(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    utc(`${month}-01`),
  );
}

function dayLabel(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(utc(date));
}

// 2026-11-01 is a Sunday, so weekday n is that date plus n days.
function weekdayLetter(weekday: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 10, 1 + weekday)),
  );
}

/** My days (design: Calendar). Presentational; app/my-days.tsx loads the data. */
export function MyDaysView({
  grid,
  momentCount,
  nav,
  selectedDate,
  insets,
  onBack,
  onPrevious,
  onNext,
  onSelectDay,
  onMemories,
  unpublishedCount = 0,
  onUnpublished,
  pickableMonths = [],
  onPickMonth,
  onPickDate,
  today,
  lidColor,
  locale = deviceLocale(),
  guideTip = null,
}: MyDaysViewProps) {
  const { t } = useTranslation();
  const month = monthLabel(grid.month, locale);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [monthPressed, setMonthPressed] = useState(false);
  const [unpublishedPressed, setUnpublishedPressed] = useState(false);
  const subtitle = (
    <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]} testID="my-days-subtitle">
      {t('myDays.subtitle', { month, count: momentCount })}
    </Text>
  );
  // A stack screen since D-52: no floating tab bar to clear at the bottom.
  const bottomPadding = Math.max(insets.bottom, space.lg) + space.lg;

  const labelFor = (cell: DayCell) => {
    const date = dayLabel(cell.date, locale);
    if (cell.isFuture) return t('myDays.dayFuture', { date });
    const values = { date, count: cell.jar?.moment_count ?? 0, total: MOMENTS_PER_JAR };
    if (cell.jar?.published_at) return t(cell.isToday ? 'myDays.dayTodayPublished' : 'myDays.dayPublished', values);
    return cell.isToday ? t('myDays.dayToday', values) : t('myDays.day', values);
  };

  return (
    <View style={styles.screen}>
      <ScreenToolbar
        topInset={insets.top}
        back={onBack ? { accessibilityLabel: t('myDays.back'), onPress: onBack, testID: 'my-days-back' } : undefined}
        title={t('myDays.title')}
        actions={
          onMemories ? (
            <RoundIconButton
              icon="sparkle"
              variant="plain"
              accessibilityLabel={t('myDays.memories')}
              onPress={onMemories}
              testID="my-days-memories"
            />
          ) : null
        }
        subtitle={
          onPickMonth ? (
            // A bordered pill with a chevron, so it reads as a control (D-140); it opens the month picker.
            <View style={styles.monthRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('myDays.monthPicker.open', { month, count: momentCount })}
                accessibilityHint={t('myDays.monthPicker.openHint')}
                onPress={() => setPickerOpen(true)}
                onPressIn={() => setMonthPressed(true)}
                onPressOut={() => setMonthPressed(false)}
                hitSlop={hitSlopFor(undefined, sizes.monthButton)}
                testID="my-days-month"
                style={[styles.monthButton, monthPressed ? { opacity: PRESSED_OPACITY } : null]}
              >
                <Text style={[textStyle('bodySmall', '700'), styles.monthText]}>{month}</Text>
                <Icon name="chevronDown" size={sizes.monthButtonIcon} strokeWidth={2.4} color="ink" />
              </Pressable>
              {/* Part of the pill's spoken label already. */}
              <Text
                style={[textStyle('bodySmall', '600'), { color: colors.muted }]}
                accessibilityElementsHidden
                importantForAccessibility="no"
                testID="my-days-subtitle"
              >
                {t('myDays.momentCount', { count: momentCount })}
              </Text>
            </View>
          ) : (
            subtitle
          )
        }
        subActions={
          <ArrowPill
            flat
            previous={{
              accessibilityLabel: t('myDays.previousMonth'),
              onPress: nav.canGoPrevious ? onPrevious : undefined,
              testID: 'my-days-previous',
            }}
            next={{
              accessibilityLabel: t('myDays.nextMonth'),
              onPress: nav.canGoNext ? onNext : undefined,
              testID: 'my-days-next',
            }}
          />
        }
      />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={{ paddingTop: space.md, paddingBottom: bottomPadding }}
        testID="my-days-scroll"
      >
        {onUnpublished && unpublishedCount > 0 ? (
          // One row however many days wait, so My jars never grows; the list opens on its own screen.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('myDays.unpublishedLabel', { count: unpublishedCount })}
            accessibilityHint={t('myDays.unpublishedHint')}
            onPress={onUnpublished}
            onPressIn={() => setUnpublishedPressed(true)}
            onPressOut={() => setUnpublishedPressed(false)}
            testID="my-days-unpublished"
            style={[styles.unpublished, unpublishedPressed ? { opacity: PRESSED_OPACITY } : null]}
          >
            <Text style={[textStyle('body', '600'), styles.unpublishedText]}>{t('myDays.unpublished')}</Text>
            <View style={styles.countPill}>
              <Text style={[textStyle('label', '700'), { color: colors.brandText }]}>{unpublishedCount}</Text>
            </View>
            <Icon name="chevronRight" size={sizes.monthButtonIcon} strokeWidth={2.4} color="chevron" />
          </Pressable>
        ) : null}
        {guideTip ? <View style={styles.guideTip}>{guideTip}</View> : null}

        <View style={styles.card} accessibilityLabel={t('myDays.calendar', { month })} testID="my-days-calendar">
          {/* The day labels already say the date, so the weekday letters are hidden from screen readers. */}
          <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {grid.weekdays.map((weekday) => (
              <Text key={weekday} style={[styles.weekday, textStyle('caption', '700'), { color: colors.muted }]}>
                {weekdayLetter(weekday, locale)}
              </Text>
            ))}
          </View>
          <View style={styles.weeks}>
            {grid.weeks.map((week) => (
              <View key={week.map((c) => (c.kind === 'day' ? c.date : c.key)).join()} style={styles.row}>
                {week.map((cell) =>
                  cell.kind === 'blank' ? (
                    <View key={cell.key} style={styles.blank} />
                  ) : (
                    <CalendarDay
                      key={cell.date}
                      cell={cell}
                      accessibilityLabel={labelFor(cell)}
                      accessibilityHint={cell.isFuture ? undefined : t('myDays.dayHint')}
                      selected={cell.date === selectedDate}
                      lidColor={lidColor}
                      onPress={() => onSelectDay(cell.date)}
                    />
                  ),
                )}
              </View>
            ))}
          </View>
          {/* A key for the check and the open jar; each day's label already says whether it's published. */}
          <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.legendItem}>
              <PublishedBadge inline />
              <Text style={[textStyle('label'), { color: colors.muted }]}>{t('myDays.legend.published')}</Text>
            </View>
            <View style={styles.legendItem}>
              <JarGraphic count={4} size={sizes.countJar} open decorative />
              <Text style={[textStyle('label'), { color: colors.muted }]}>{t('myDays.legend.unpublished')}</Text>
            </View>
          </View>
        </View>
        {onPickDate && today ? (
          <View style={styles.dateRow}>
            {/* White with an outline, like the month pill: a subtle pill would vanish on the app background. */}
            <BaseButton
              icon="myDays"
              label={t('myDays.datePicker.open')}
              accessibilityHint={t('myDays.datePicker.openHint')}
              onPress={() => setDatePickerOpen(true)}
              testID="my-days-date"
              tone={{
                background: 'surface',
                text: 'ink',
                border: 'chevron',
                height: sizes.pillButton,
                textVariant: 'bodySmall',
                textWeight: '700',
                paddingHorizontal: space.md,
                stretch: false,
                icon: { size: sizes.monthButtonIcon, strokeWidth: 2.2 },
              }}
            />
          </View>
        ) : null}
        {onPickDate && today ? (
          <DatePickerSheet
            visible={datePickerOpen}
            onClose={() => setDatePickerOpen(false)}
            months={pickableMonths}
            initialMonth={grid.month}
            today={today}
            weekStart={grid.weekdays[0] ?? 0}
            onSelect={(date) => {
              setDatePickerOpen(false);
              onPickDate(date);
            }}
            locale={locale}
          />
        ) : null}
        {onPickMonth ? (
          <MonthPickerSheet
            visible={pickerOpen}
            onClose={() => setPickerOpen(false)}
            months={pickableMonths}
            selected={grid.month}
            onSelect={(picked) => {
              setPickerOpen(false);
              onPickMonth(picked);
            }}
            locale={locale}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // Wraps at large text: the count drops under the pill.
  monthRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs },
  monthButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: sizes.monthButton,
    maxWidth: '100%',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    // The chevron grey meets the 3:1 contrast a control's outline needs.
    borderWidth: 1,
    borderColor: colors.chevron,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  monthText: { color: colors.ink, flexShrink: 1 },
  dateRow: { paddingHorizontal: space.lg, paddingTop: space.md },
  card: {
    marginHorizontal: space.lg,
    padding: sizes.cardPadding,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    gap: space.sm,
    ...shadow.card,
  },
  guideTip: { marginHorizontal: space.lg, marginBottom: space.md },
  unpublished: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: sizes.roundButton,
    marginHorizontal: space.lg,
    marginBottom: space.md,
    paddingHorizontal: sizes.cardPadding,
    paddingVertical: space.sm,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  unpublishedText: { color: colors.ink, flex: 1 },
  countPill: {
    minWidth: sizes.roundButton / 2,
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
  },
  weeks: { gap: sizes.dayGap },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: space.lg,
    rowGap: space.xs,
    paddingTop: space.xs,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  row: { flexDirection: 'row', gap: sizes.dayGap },
  weekday: { flex: 1, textAlign: 'center' },
  blank: { flex: 1 },
});
