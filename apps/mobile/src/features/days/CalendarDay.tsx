import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { JarGraphic, VIEW_H, VIEW_W } from '@/components/JarGraphic';
import { photoCacheKey, photoSource } from '@/lib/image/photoCache';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import type { DayCell } from './monthGrid';

export type CalendarDayProps = {
  cell: DayCell;
  /** Spoken name, already translated (e.g. "November 7, 3 of 8 moments"). */
  accessibilityLabel: string;
  /** What a tap does, already translated; left out for future days, which can't be tapped. */
  accessibilityHint?: string;
  selected: boolean;
  /** The owner's lid color, on the jars of published days. */
  lidColor?: string;
  onPress: () => void;
};

// Cells sit 5 pt apart, so each one reaches into half the gap instead of overlapping its neighbors.
const slop = Math.floor(sizes.dayGap / 2);
const HIT_SLOP = { top: slop, bottom: slop, left: slop, right: slop };

/**
 * One day of the My jars month (Calendar): the day's cover photo filling the cell under the day number, with
 * a check once the day is published; future days disabled. Until the photo is drawn (no link yet, offline
 * with nothing cached, loading, or failed) the cell shows a jar that fills one layer per moment instead,
 * with the lid on once published.
 */
export function CalendarDay({
  cell,
  accessibilityLabel,
  accessibilityHint,
  selected,
  lidColor,
  onPress,
}: CalendarDayProps) {
  const [pressed, setPressed] = useState(false);
  // The jar grows with the day number at large text sizes, up to the same cap.
  const { fontScale } = useWindowDimensions();
  const jarSize = Math.round(sizes.calendarJar * Math.min(Math.max(fontScale, 1), maxTextScale.tile));
  const { jar, isFuture, isToday, coverUrl } = cell;
  const count = isFuture ? 0 : (jar?.moment_count ?? 0);
  // Keyed by the photo, not the link: a re-signed link for the same photo stays drawn (photoCache.ts).
  const photoId = coverUrl ? (photoCacheKey(coverUrl) ?? coverUrl) : null;
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const showPhoto = photoId !== null && count > 0 && failedId !== photoId;
  const photoDrawn = showPhoto && loadedId === photoId;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isFuture, selected }}
      disabled={isFuture}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={HIT_SLOP}
      testID={`day-${cell.date}`}
      style={[
        styles.cell,
        isFuture ? null : styles.past,
        isToday ? styles.today : selected ? styles.selected : null,
        pressed && !isFuture ? { opacity: PRESSED_OPACITY } : null,
      ]}
    >
      {showPhoto && coverUrl ? (
        // Decorative: the day's label already says the date and count. Drawn under the today and selected
        // rings, which sit on the cell's border.
        <View
          style={[StyleSheet.absoluteFill, photoDrawn ? null : styles.hidden]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Image
            source={photoSource(coverUrl)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessible={false}
            onLoad={() => setLoadedId(photoId)}
            onError={() => setFailedId(photoId)}
            testID="day-cover"
          />
          <View style={[StyleSheet.absoluteFill, styles.scrim]} />
        </View>
      ) : null}
      <Text
        maxFontSizeMultiplier={maxTextScale.tile}
        style={[
          textStyle('bodySmall', '700'),
          photoDrawn ? styles.dayOnPhoto : { color: isFuture ? colors.dayFuture : colors.ink },
        ]}
      >
        {cell.day}
      </Text>
      {/* The same space with or without a jar, so day numbers line up across a week. */}
      <View style={{ height: (jarSize * VIEW_H) / VIEW_W }}>
        {count > 0 && !photoDrawn ? (
          <JarGraphic
            count={count}
            size={jarSize}
            lidColor={lidColor}
            open={!jar?.published_at}
            decorative
            testID="day-jar"
          />
        ) : null}
      </View>
      {count > 0 && jar?.published_at ? <PublishedBadge /> : null}
    </Pressable>
  );
}

/**
 * The check on a published day's jar (Joff), in the cell's corner. Drawn only: the day's label already says
 * "published", so it is hidden from screen readers.
 */
export function PublishedBadge({ inline = false }: { inline?: boolean }) {
  return (
    <View
      style={[styles.badge, inline ? null : styles.badgeCorner]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="day-published"
    >
      <Icon name="check" color="surface" size={sizes.publishedBadgeIcon} />
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    flex: 1,
    minHeight: sizes.dayCell,
    borderRadius: radius.dayCell,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs / 2,
    paddingVertical: space.xs,
  },
  past: { backgroundColor: colors.dayCellEmpty },
  today: { borderWidth: sizes.todayRing, borderColor: colors.brand },
  selected: { borderWidth: sizes.todayRing, borderColor: colors.ink },
  badge: {
    width: sizes.publishedBadge,
    height: sizes.publishedBadge,
    borderRadius: radius.pill,
    borderWidth: sizes.publishedBadgeRing,
    borderColor: colors.surface,
    backgroundColor: colors.brandText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeCorner: { position: 'absolute', right: space.xs, bottom: space.xs },
  // Kept mounted while loading so it can load, but not drawn until it has.
  hidden: { opacity: 0 },
  scrim: { backgroundColor: colors.dayCellPhotoScrim },
  dayOnPhoto: {
    color: colors.surface,
    textShadowColor: colors.textShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
