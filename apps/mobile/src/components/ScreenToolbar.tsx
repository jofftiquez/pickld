import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { maxTextScale, textStyle } from '@/theme/text';
import { colors, sizes, space } from '@/theme/tokens';

import { RoundIconButton } from './RoundIconButton';

export type ScreenToolbarProps = {
  /** Safe-area top inset: the bar runs up under the status bar. */
  topInset: number;
  /** Back (or Close on a screen that cancels, like Edit profile), as a plain icon at the start of the title row. */
  back?: { icon?: 'back' | 'close'; accessibilityLabel: string; onPress: () => void; testID: string };
  /** The screen's title, beside Back. Left out while the screen loads. */
  title?: string;
  /** What screen readers say for the title, when it should say more than the title (e.g. the full date). */
  titleLabel?: string;
  titleTestID?: string;
  /** The screen's actions at the end of the title row (plain `RoundIconButton`s). */
  actions?: ReactNode;
  /** The second row's start: a date, a count, a byline. */
  subtitle?: ReactNode;
  /** The second row's end: smaller controls, such as an `ArrowPill`. */
  subActions?: ReactNode;
  testID?: string;
};

// The title shrinks from sectionTitle's 20 pt to 15 pt to stay on one line (Joff: long names stay readable).
export const TITLE_MIN_SCALE = 15 / 20;

/**
 * The toolbar on every screen with a title header except Today and a past day (Joff): a white bar pinned under
 * the status bar, with Back, the title and the actions on one row, then the subtitle and smaller actions on the next.
 * A past day's `DayHeader` uses the same title row on its own paper, without the bar.
 */
export function ScreenToolbar({
  topInset,
  back,
  title,
  titleLabel,
  titleTestID = 'screen-title',
  actions = null,
  subtitle = null,
  subActions = null,
  testID,
}: ScreenToolbarProps) {
  return (
    <View style={[styles.bar, { paddingTop: topInset }]} testID={testID}>
      <View style={styles.titleRow}>
        {back ? (
          <RoundIconButton
            icon={back.icon ?? 'back'}
            variant="plain"
            accessibilityLabel={back.accessibilityLabel}
            onPress={back.onPress}
            testID={back.testID}
          />
        ) : (
          <View style={styles.noBack} />
        )}
        <View style={styles.title}>
          {title !== undefined ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={TITLE_MIN_SCALE}
              maxFontSizeMultiplier={maxTextScale.title}
              accessibilityRole="header"
              accessibilityLabel={titleLabel}
              testID={titleTestID}
              style={[textStyle('sectionTitle'), { color: colors.ink }]}
            >
              {title}
            </Text>
          ) : null}
        </View>
        {actions}
      </View>
      {subtitle || subActions ? (
        <View style={styles.subRow}>
          <View style={styles.subtitle}>{subtitle}</View>
          {subActions}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.surface,
    paddingLeft: space.xs,
    paddingRight: space.sm,
    paddingBottom: space.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: sizes.minTap },
  noBack: { width: space.md },
  title: { flex: 1, minWidth: 0 },
  // Back's 44 pt box starts at the bar's edge; the second row lines up with its chevron.
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: sizes.dayStepper,
    marginTop: space.xs,
    paddingLeft: space.md,
    paddingRight: space.xs,
  },
  subtitle: { flex: 1, minWidth: 0 },
});
