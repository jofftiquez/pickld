import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/Icon';

import { hitSlopFor } from '@/lib/hitSlop';
import { textStyle } from '@/theme/text';
import { bubble, colors, space } from '@/theme/tokens';

import type { BubbleTail } from '../edits';

export type BubbleTailButtonProps = {
  tail: BubbleTail;
  /** Already translated: names the current side and what a tap does. */
  accessibilityLabel: string;
  accessibilityHint: string;
  /** Already translated, e.g. "Flip". */
  label: string;
  onPress: () => void;
  testID?: string;
};

/** Flips the bubble's tail to the other side: a pill with a bubble showing the current side, then "Flip". */
export function BubbleTailButton({
  tail,
  accessibilityLabel,
  accessibilityHint,
  label,
  onPress,
  testID,
}: BubbleTailButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      hitSlop={hitSlopFor(undefined, bubble.flipHeight)}
      testID={testID}
      style={styles.button}
    >
      {/* A small speech bubble with its point on the left; mirrored for the right. */}
      <View style={tail === 'right' ? styles.mirrored : null} testID={`${testID}-glyph-${tail}`}>
        <Icon name="bubbleTail" size={20} />
      </View>
      <Text style={[textStyle('label'), styles.label]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Grows with large text; the 36 px pill gets a 44 px tap area from hitSlop.
  button: {
    minHeight: bubble.flipHeight,
    minWidth: bubble.flipHeight + space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: bubble.flipHeight / 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  mirrored: { transform: [{ scaleX: -1 }] },
  label: { color: colors.ink },
});
