import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DISABLED_OPACITY, PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, photo, radius, sizes, space } from '@/theme/tokens';

export type DayLineTileProps = {
  /** The day's line, or null when it has none. */
  line: string | null;
  /** Opens the line's editor above the grid. Missing while the day has no jar yet, which disables the tile. */
  onPress?: () => void;
  /** False on a profile's Moments tab: the line shows without the pencil, and the tap opens its jar. */
  editable?: boolean;
};

/**
 * The line for the day as the first 3:4 cell of Today's and a day page's grid (Joff), so the eight slots after
 * it fill a full 3×3: a dashed "Add a line for the day" tile like an empty slot, then the line itself. The
 * cell is always there, so the slots never shift when the day's first moment makes the line available. A profile's
 * Moments tab starts each day with its line the same way, read-only.
 */
export function DayLineTile({ line, onPress, editable = true }: DayLineTileProps) {
  const { t } = useTranslation();
  // Plain style array, not a style function: NativeWind's Pressable wrapper drops function styles on device.
  const [pressed, setPressed] = useState(false);
  const disabled = onPress === undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={line ? t('dayLine.label', { line }) : t('dayLine.add')}
      accessibilityHint={
        !editable ? t('profile.openJarHint') : disabled ? t('dayLine.needsMoment') : t('dayLine.editHint')
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        styles.tile,
        line ? styles.filled : styles.empty,
        disabled ? { opacity: DISABLED_OPACITY } : pressed ? { opacity: PRESSED_OPACITY } : null,
      ]}
      testID="day-line"
    >
      {line ? (
        editable ? (
          <Icon name="edit" color="muted" size={16} />
        ) : null
      ) : (
        <View style={styles.iconWell}>
          <Icon name="edit" color="ink" size={sizes.momentTileIcon} />
        </View>
      )}
      {/* The label carries the whole line; the tile shows as much as fits. */}
      <Text
        maxFontSizeMultiplier={maxTextScale.tile}
        numberOfLines={line ? 5 : 3}
        style={[textStyle('bodySmall', line ? '500' : '700'), { color: line ? colors.ink : colors.brandText }]}
        testID="day-line-text"
      >
        {line ? t('dayLine.quoted', { line }) : t('dayLine.add')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    aspectRatio: photo.aspect,
    borderRadius: radius.tile,
    padding: space.sm,
    justifyContent: 'space-between',
  },
  empty: {
    backgroundColor: colors.surface,
    borderWidth: sizes.tileBorder,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
  filled: { backgroundColor: colors.surface, justifyContent: 'flex-start', gap: space.sm },
  iconWell: {
    width: sizes.momentTileIconWell,
    height: sizes.momentTileIconWell,
    borderRadius: radius.thumbLg,
    backgroundColor: colors.tileIconWell,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
