import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { RoundIconButton } from '@/components/RoundIconButton';
import { TITLE_MIN_SCALE } from '@/components/ScreenToolbar';
import { formatDate, formatWeekday } from '@/lib/format';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, sizes, space } from '@/theme/tokens';

export type DayHeaderProps = {
  /** The past day shown, "YYYY-MM-DD". */
  date: string;
  onBack: () => void;
  /** Previous day / Next day (`DayStepper`), at the end of the title row. */
  stepper?: ReactNode;
  /** The past-day tag (`PastDayTag`), after the date line's date. */
  tag?: ReactNode;
  locale?: string;
};

/**
 * The day page's header (D-55): the title row of the other screens' toolbar (Joff), ‹ and the weekday then the
 * day arrows, over the date with the past-day tag. It stays on the page's warm paper and scrolls with it.
 */
export function DayHeader({ date, onBack, stepper = null, tag = null, locale }: DayHeaderProps) {
  const { t } = useTranslation();
  // The calendar date itself, whatever the phone zone.
  const fullDate = formatDate(new Date(`${date}T12:00:00Z`), 'UTC', locale);
  const weekday = formatWeekday(date, locale);
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.back}>
          <RoundIconButton
            icon="back"
            variant="plain"
            accessibilityLabel={t('day.back')}
            onPress={onBack}
            testID="day-back"
          />
        </View>
        <View style={styles.title}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={TITLE_MIN_SCALE}
            maxFontSizeMultiplier={maxTextScale.title}
            testID="screen-title"
            accessibilityRole="header"
            accessibilityLabel={t('day.titleLabel', { weekday, date: fullDate })}
            style={[textStyle('sectionTitle'), { color: colors.ink }]}
          >
            {weekday}
          </Text>
        </View>
        {stepper}
      </View>
      <View style={styles.dateLine}>
        <Text style={[textStyle('bodySmall', '600'), { color: colors.muted }]} testID="day-subtitle">
          {fullDate}
        </Text>
        {tag}
      </View>
    </View>
  );
}

// The plain ‹ sits in a 44 pt box; pulling the box out by its padding lines the chevron up with the page's edge.
const BACK_INSET = (sizes.roundButton - 20) / 2;

const styles = StyleSheet.create({
  header: { gap: space.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: sizes.minTap },
  back: { marginLeft: -BACK_INSET },
  title: { flex: 1, minWidth: 0 },
  // The tag drops under the date when the two don't fit on one line (large text sizes).
  dateLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs },
});
