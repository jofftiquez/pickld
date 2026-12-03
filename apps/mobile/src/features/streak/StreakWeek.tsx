import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconProps } from '@/components/Icon';
import { deviceLocale, formatWeekday } from '@/lib/format';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import type { StreakDayState, StreakWeekDay } from './streak';

type DayLook = { background: keyof typeof colors; border?: keyof typeof colors; dashed?: boolean; icon?: IconProps };

const LOOKS: Record<StreakDayState, DayLook> = {
  kept: { background: 'brand', icon: { name: 'check', color: 'surface' } },
  rest: { background: 'subtle', border: 'dashed', dashed: true, icon: { name: 'evening', color: 'muted' } },
  break: { background: 'zoneTint', icon: { name: 'pause', color: 'zoneText', filled: true } },
  today: { background: 'surface', border: 'brand' },
  future: { background: 'surface', border: 'divider' },
  empty: { background: 'surface', border: 'border' },
};

/** Monday to Sunday of the streak's week (0194): a check for a day with a moment, a moon for a rest day, a
 * pause for a break, and the date for the rest; with the legend under it. */
export function StreakWeek({ week, locale = deviceLocale() }: { week: readonly StreakWeekDay[]; locale?: string }) {
  const { t } = useTranslation();
  const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
  return (
    <View>
      <View accessibilityLabel={t('streak.week')} style={styles.week}>
        {week.map(({ date, state }) => {
          const look = LOOKS[state];
          const day = new Date(`${date}T12:00:00Z`);
          return (
            <View
              key={date}
              accessible
              accessibilityLabel={t('streak.dayLabel', {
                day: formatWeekday(date, locale),
                state: t(`streak.state.${state}`),
              })}
              style={styles.day}
              testID={`streak-day-${state}`}
            >
              <Text style={[textStyle('label'), { color: colors.muted }]}>{narrow.format(day)}</Text>
              <View
                style={[
                  styles.circle,
                  { backgroundColor: colors[look.background] },
                  look.border
                    ? {
                        borderColor: colors[look.border],
                        borderWidth: state === 'today' ? 2 : 1.5,
                        borderStyle: look.dashed ? 'dashed' : 'solid',
                      }
                    : null,
                ]}
              >
                {look.icon ? (
                  <Icon {...look.icon} size={20} />
                ) : (
                  // a11y-fixed-size: the date inside a fixed circle; the day's label carries it for screen readers.
                  <Text
                    allowFontScaling={false}
                    style={[
                      textStyle('bodyMedium', '700'),
                      { color: state === 'today' ? colors.brandText : colors.dayFuture },
                    ]}
                  >
                    {day.getUTCDate()}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {(['kept', 'rest', 'break'] as const).map((state) => (
          <View key={state} style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: colors[LOOKS[state].background] },
                state === 'rest' ? styles.legendDotRest : null,
              ]}
            />
            <Text style={[textStyle('label', '500'), { color: colors.muted }]}>{t(`streak.state.${state}`)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: space.xs },
  day: { flex: 1, alignItems: 'center', gap: space.xs + 2 },
  circle: {
    width: sizes.streakDay,
    height: sizes.streakDay,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md + 2, rowGap: space.xs, marginTop: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.xs + 2 },
  legendDot: { width: sizes.streakLegendDot, height: sizes.streakLegendDot, borderRadius: radius.pill },
  legendDotRest: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.dashed },
});
