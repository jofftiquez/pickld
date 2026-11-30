import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { hitSlopFor } from '@/lib/hitSlop';
import { colors, radius, shadow, sizes } from '@/theme/tokens';

import { DISABLED_OPACITY, PRESSED_OPACITY } from './BaseButton';
import { Icon } from './Icon';
import type { IconName } from './icons';

export type ArrowPillArrow = {
  /** Already translated, e.g. "Previous day, Nov 8". */
  accessibilityLabel: string;
  /** Missing: the arrow is off (Next on Today, Next month on the current month). */
  onPress?: () => void;
  testID: string;
};

export type ArrowPillProps = {
  previous: ArrowPillArrow;
  next: ArrowPillArrow;
  /** In a `ScreenToolbar`: a grey fill and no shadow, as the bar is white. White with a shadow otherwise. */
  flat?: boolean;
};

// hitSlop brings each arrow to 44 × 44 (rule 11); the pill stays narrow so the text beside it fits.
const ARROW_WIDTH = 40;

/** Previous and Next in one pill with two arrows: days on Today and a past day, months on My jars. */
export function ArrowPill({ previous, next, flat = false }: ArrowPillProps) {
  return (
    <View style={[styles.pill, flat ? styles.flat : styles.raised]}>
      <Arrow icon="back" {...previous} />
      <View style={styles.divider} />
      <Arrow icon="chevronRight" {...next} />
    </View>
  );
}

function Arrow({ icon, accessibilityLabel, onPress, testID }: ArrowPillArrow & { icon: IconName }) {
  const disabled = onPress === undefined;
  // Pressed is tracked by hand, as in RoundIconButton: a style function on Pressable isn't applied here.
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlopFor(ARROW_WIDTH, sizes.dayStepper)}
      testID={testID}
      style={[styles.arrow, disabled ? { opacity: DISABLED_OPACITY } : pressed ? { opacity: PRESSED_OPACITY } : null]}
    >
      <Icon name={icon} color="ink" size={20} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', height: sizes.dayStepper, borderRadius: radius.pill },
  raised: { backgroundColor: colors.surface, ...shadow.card },
  flat: { backgroundColor: colors.subtle },
  arrow: { width: ARROW_WIDTH, height: sizes.dayStepper, alignItems: 'center', justifyContent: 'center' },
  divider: { width: StyleSheet.hairlineWidth, height: sizes.dayStepper / 2, backgroundColor: colors.border },
});
