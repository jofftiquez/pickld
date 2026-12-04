import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { hitSlopFor } from '@/lib/hitSlop';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

export type CommentsButtonProps = {
  count: number;
  /** Pill height: 44 on the Jar page bar, 46 in Moment detail's sheet. */
  height: number;
  onPress: () => void;
  /** No pill: a larger icon and its count on the page, as in the Moments timeline's action row. */
  plain?: boolean;
  testID?: string;
};

/** The comment count pill on the Jar page and Moment detail (Story, Moment): opens Comments. */
export function CommentsButton({ count, height, onPress, plain = false, testID }: CommentsButtonProps) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? t('jarPage.comments', { count }) : t('jarPage.comment')}
      accessibilityHint={t('jarPage.openComments')}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlopFor(undefined, height)}
      style={[plain ? styles.plain : styles.pill, { height }, pressed ? { opacity: PRESSED_OPACITY } : null]}
      testID={testID}
    >
      <Icon name="comment" color="ink" size={plain ? 24 : 16} />
      {/* No "0": just the icon until the first comment. */}
      {count > 0 ? <Text style={[textStyle('bodyMedium', '600'), { color: colors.ink }]}>{count}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.subtle,
  },
  plain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minWidth: sizes.minTap,
    paddingHorizontal: space.sm,
  },
});
