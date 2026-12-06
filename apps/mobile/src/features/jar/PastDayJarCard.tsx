import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { JarGraphic, MAX_LAYERS } from '@/components/JarGraphic';
import { PillButton } from '@/components/PillButton';
import { PublishedBadge } from '@/features/days/CalendarDay';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

export type PastDayJarCardProps = {
  count: number;
  lidColor?: string;
  /** Layers the jar shows, while they lag `count`: on Today and the day page a moment added behind the camera pours
   * in once the page is back in front (TodayView). Defaults to `count`. */
  jarCount?: number;
  /** The jar is published: the lid is on and the check follows the count, as on My jars (Calendar). */
  published: boolean;
  /** A published jar's Jar page (D-153): the whole card opens it. */
  onViewJar?: () => void;
  /** Publish review for an unpublished jar (D-55); null hides Publish (no jar yet, or published). */
  onPublish: (() => void) | null;
  /** Just published (D-58): the lid drops shut. */
  closeLid?: boolean;
};

/**
 * The slim dark card on a past day's page (Joff): a small jar, "8 of 8" and a check once published, nothing
 * else, as people don't read it when scrolling back. A published jar's card opens its Jar page; an
 * unpublished one keeps Publish. Today keeps the full JarCard.
 */
export function PastDayJarCard({
  count,
  lidColor,
  jarCount = count,
  published,
  onViewJar,
  onPublish,
  closeLid = false,
}: PastDayJarCardProps) {
  const { t } = useTranslation();
  // Pressed in state, as on CalendarDay: a style function on Pressable loses the card's styles here.
  const [pressed, setPressed] = useState(false);
  const moments = t('jar.moments', { count, total: MAX_LAYERS });
  const summary = (
    <>
      <JarGraphic
        count={jarCount}
        size={sizes.pastDayJar}
        lidColor={lidColor}
        onDark
        decorative
        open={!published && !closeLid}
        closeLid={closeLid}
      />
      <Text style={[textStyle('jarCardTitle'), styles.count]}>{t('day.jarCount', { count, total: MAX_LAYERS })}</Text>
      {published ? <PublishedBadge inline /> : null}
    </>
  );
  if (onViewJar) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={published ? t('day.jarPublished', { moments }) : moments}
        accessibilityHint={t('day.viewJarHint')}
        onPress={onViewJar}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={[styles.card, pressed ? { opacity: PRESSED_OPACITY } : null]}
        testID="jar-card"
      >
        {summary}
        <View style={styles.end}>
          <Icon name="chevronRight" color="onDarkMuted" size={16} />
        </View>
      </Pressable>
    );
  }
  return (
    <View style={styles.card} testID="jar-card">
      <View
        accessible
        accessibilityLabel={published ? t('day.jarPublished', { moments }) : moments}
        style={styles.summary}
      >
        {summary}
      </View>
      {onPublish ? (
        <View style={styles.end}>
          <PillButton
            label={t('today.publish')}
            accessibilityHint={t('day.publishHint')}
            onPress={onPublish}
            testID="today-publish"
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    backgroundColor: colors.ink,
    borderRadius: radius.card,
    paddingVertical: space.sm,
    paddingLeft: sizes.cardPadding,
    paddingRight: space.md,
    minHeight: sizes.minTap,
  },
  summary: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  count: { flexShrink: 1, color: colors.surface },
  end: { marginLeft: 'auto' },
});
