import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { tapHaptic } from '@/lib/haptics';
import { hitSlopFor } from '@/lib/hitSlop';
import { usePop } from '@/lib/usePop';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

export type LikeButtonProps = {
  count: number;
  liked: boolean;
  /** Pill height: 44 on the Jar page bar, 46 in Moment detail's sheet, 40 on Pack preview. */
  height: number;
  onPress: () => void;
  /** Hide like counts (calm controls): the heart without the number. A count of 0 never shows either. */
  hideCount?: boolean;
  /** No pill: a larger heart and its count on the page, as in the Moments timeline's action row. */
  plain?: boolean;
  /** The owner's own post: the count is a button of its own that opens Liked by (WhoLikedSheet). */
  onOpenLikers?: () => void;
  testID?: string;
};

// A new like's heart springs in from this share of its size (D-58, D-77).
const HEART_POP_FROM = 0.6;

/** The like count pill on the Jar page, Moment detail, the Moments timeline (Story, Moment; FR-SOC-05) and Pack
 * preview (FR-STK-07): a green heart, filled once liked, which pops in with a light haptic (D-58). */
export function LikeButton({
  count,
  liked,
  height,
  onPress,
  hideCount = false,
  plain = false,
  onOpenLikers,
  testID,
}: LikeButtonProps) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  const [pressedPart, setPressedPart] = useState<'heart' | 'count' | null>(null);
  const reduceMotion = useReducedMotion();
  const heart = usePop(liked, HEART_POP_FROM);
  // A "0" reads like a scoreboard nobody has scored on yet: just the heart until someone likes it.
  const showCount = !hideCount && count > 0;
  const heartIcon = (
    <Animated.View style={heart} testID={liked ? `like-heart-${reduceMotion ? 'fade' : 'pop'}` : 'like-heart'}>
      <Icon name="heart" color="brandText" size={plain ? 24 : 16} filled={liked} />
    </Animated.View>
  );
  const countText = showCount ? (
    <Text style={[textStyle('bodyMedium', '700'), { color: colors.brandText }]}>{count}</Text>
  ) : null;
  const like = () => {
    if (!liked) tapHaptic();
    onPress();
  };
  const shape = [plain ? styles.plain : styles.pill, { height }];
  if (showCount && onOpenLikers) {
    // Two buttons in one pill: the heart likes, the count opens Liked by (Instagram's "N likes").
    return (
      <View style={[shape, styles.split]} testID={testID}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('jarPage.like')}
          accessibilityHint={liked ? t('jarPage.unlikeHint') : t('jarPage.likeHint')}
          accessibilityState={{ selected: liked }}
          onPress={like}
          onPressIn={() => setPressedPart('heart')}
          onPressOut={() => setPressedPart(null)}
          hitSlop={{ ...hitSlopFor(undefined, height), left: space.sm }}
          style={[styles.part, styles.heart, pressedPart === 'heart' ? { opacity: PRESSED_OPACITY } : null]}
          testID={testID ? `${testID}-heart` : undefined}
        >
          {heartIcon}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('jarPage.likes', { count })}
          accessibilityHint={t('whoLiked.openHint')}
          onPress={onOpenLikers}
          onPressIn={() => setPressedPart('count')}
          onPressOut={() => setPressedPart(null)}
          hitSlop={{ ...hitSlopFor(undefined, height), right: sizes.minTap / 2 }}
          style={[styles.part, styles.count, pressedPart === 'count' ? { opacity: PRESSED_OPACITY } : null]}
          testID={testID ? `${testID}-likers` : undefined}
        >
          {countText}
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={showCount ? t('jarPage.likes', { count }) : t('jarPage.like')}
      accessibilityHint={liked ? t('jarPage.unlikeHint') : t('jarPage.likeHint')}
      accessibilityState={{ selected: liked }}
      onPress={like}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlopFor(undefined, height)}
      style={[shape, pressed ? { opacity: PRESSED_OPACITY } : null]}
      testID={testID}
    >
      {heartIcon}
      {countText}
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
    backgroundColor: colors.brandTint,
  },
  plain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs + 2,
    minWidth: sizes.minTap,
    paddingHorizontal: space.sm,
  },
  // The heart and the count sit as close as in the single button; each half reaches 44 points through its hit slop
  // (outward only, so the two never overlap).
  split: { paddingHorizontal: 0, gap: 0 },
  part: { height: '100%', justifyContent: 'center', alignItems: 'center' },
  heart: { paddingLeft: space.sm, paddingRight: (space.xs + 2) / 2 },
  count: { paddingLeft: (space.xs + 2) / 2, paddingRight: space.sm },
});
