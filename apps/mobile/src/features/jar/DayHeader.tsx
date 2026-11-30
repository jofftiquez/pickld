import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { ScreenToolbar } from '@/components/ScreenToolbar';
import { formatDate, formatWeekday } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, space } from '@/theme/tokens';

export type DayHeaderProps = {
  /** The past day shown, "YYYY-MM-DD". */
  date: string;
  /** Safe-area top inset. */
  topInset: number;
  onBack: () => void;
  /** Previous day / Next day (`DayStepper`, flat), at the end of the date row. */
  stepper?: ReactNode;
  /** The past-day tag (`PastDayTag`), after the date. */
  tag?: ReactNode;
  locale?: string;
};

/** The day page's toolbar (D-55, Joff): Back and the weekday, then the date, the past-day tag and the day arrows. */
export function DayHeader({ date, topInset, onBack, stepper = null, tag = null, locale }: DayHeaderProps) {
  const { t } = useTranslation();
  // The calendar date itself, whatever the phone zone.
  const fullDate = formatDate(new Date(`${date}T12:00:00Z`), 'UTC', locale);
  const weekday = formatWeekday(date, locale);
  return (
    <ScreenToolbar
      topInset={topInset}
      back={{ accessibilityLabel: t('day.back'), onPress: onBack, testID: 'day-back' }}
      title={weekday}
      titleLabel={t('day.titleLabel', { weekday, date: fullDate })}
      subtitle={
        <View style={styles.dateLine}>
          <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]} testID="day-subtitle">
            {fullDate}
          </Text>
          {tag}
        </View>
      }
      subActions={stepper}
    />
  );
}

const styles = StyleSheet.create({
  // The tag drops under the date when the two don't fit on one line (large text sizes).
  dateLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs },
});
