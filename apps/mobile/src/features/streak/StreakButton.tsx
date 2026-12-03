import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { hitSlopFor } from '@/lib/hitSlop';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import type { StreakView } from './useStreak';

/** The streak's day count, now: 0 once the last run has ended. */
export function streakCount(view: StreakView): number {
  return view.kind === 'fresh' ? 0 : view.streak.current;
}

/**
 * The calm streak's button in Today's header (0194; Joff), between My days and the avatar: the sprout and the day
 * count, green once today holds a moment, muted while today is still open, on a break or after a run has ended.
 * Opens the streak page.
 */
export function StreakButton({ view, onPress }: { view: StreakView; onPress: () => void }) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  const count = streakCount(view);
  const kept = view.streak.todayKept;
  const label =
    view.kind === 'paused'
      ? t('streak.buttonPaused', { count })
      : view.kind === 'fresh'
        ? t('streak.buttonFresh')
        : kept
          ? t('streak.buttonKept', { count })
          : t('streak.buttonOpen', { count });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t('streak.buttonHint')}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlopFor(sizes.roundButton, sizes.roundButton)}
      style={[styles.pill, kept ? styles.kept : null, pressed ? { opacity: PRESSED_OPACITY } : null]}
      testID="today-streak"
    >
      <Icon name={view.kind === 'paused' ? 'pause' : 'streak'} size={16} color={kept ? 'brandText' : 'muted'} filled />
      <Text
        maxFontSizeMultiplier={maxTextScale.tile}
        style={[textStyle('bodyMedium', '800'), { color: kept ? colors.brandText : colors.ink }]}
        testID="today-streak-count"
      >
        {count}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: sizes.roundButton,
    minWidth: sizes.roundButton,
    paddingHorizontal: space.sm + 2,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  kept: { backgroundColor: colors.brandTint },
});
