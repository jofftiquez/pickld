import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { PillButton } from '@/components/PillButton';
import { hitSlopFor } from '@/lib/hitSlop';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { textStyle } from '@/theme/text';
import { colors, motion, radius, shadow, sizes, space } from '@/theme/tokens';

import type { GuideTipId } from './guideTips';
import type { GuideRect, GuideTipClose } from './useGuideTip';

export type GuideTipProps = {
  id: GuideTipId;
  /** Which side the arrow is on (toward the control the tip is about), and where along that side. A floating tip
   * picks its side itself; its arrow is over the anchor's middle when `align` is center, else at that end. */
  arrow: { side: 'top' | 'bottom'; align: 'start' | 'center' | 'end' };
  /** Floats the tip over the screen next to this anchor (GuideAnchor), instead of in the screen's layout. Null
   * while the anchor isn't measured yet: the tip waits, hidden. Leave out for a tip in the layout. */
  anchor?: GuideRect | null;
  /** "1 of 2", with Next instead of Got it on every tip but the last. */
  step?: { index: number; count: number } | null;
  /** Discover's copy for accounts under 18, whose posts stay out of Discover. */
  minor?: boolean;
  onClose: (how: GuideTipClose) => void;
  tipRef?: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * A first-time guide tip (FR-ONB-10): a small white card with an arrow on the control it explains. With an anchor
 * it floats over the screen, below the anchor or above it when the anchor is in the lower half, so the screen
 * doesn't move; without one it sits in the screen's own layout. It doesn't dim the screen. Got it closes it (Next
 * opens the screen's next tip); Turn off tips closes it and every later tip. VoiceOver moves to it when it opens;
 * it fades in, and appears at once with Reduce Motion.
 */
export function GuideTip({ id, arrow, anchor, step = null, minor = false, onClose, tipRef }: GuideTipProps) {
  const { t } = useTranslation();
  const reduceMotion = useReduceMotion();
  const title = useRef<ComponentRef<typeof Text>>(null);
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [frame, setFrame] = useState<GuideRect | null>(null);
  const [height, setHeight] = useState(0);
  const floating = anchor !== undefined;
  const placement = floating && anchor && frame && height > 0 ? place(anchor, frame, height) : null;

  useEffect(() => {
    const node = title.current;
    if (node && (!floating || placement)) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
  }, [floating, placement !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const last = step === null || step.index >= step.count;
  const card = (
    <View style={styles.card}>
      <Text ref={title} accessibilityRole="header" style={[textStyle('cardTitle', '800'), styles.title]}>
        {t(`guide.tips.${id}.title`)}
      </Text>
      <Text style={[textStyle('bodySmall'), styles.body]}>
        {minor && id === 'discover' ? t('guide.tips.discover.bodyMinor') : t(`guide.tips.${id}.body`)}
      </Text>
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('guide.turnOff')}
          accessibilityHint={t('guide.turnOffHint')}
          onPress={() => onClose('turn_off')}
          hitSlop={hitSlopFor(undefined, 24)}
          style={styles.turnOff}
          testID="guide-tip-off"
        >
          <Text style={[textStyle('bodySmall', '700'), styles.turnOffText]}>{t('guide.turnOff')}</Text>
        </Pressable>
        <View style={styles.actions}>
          {step ? (
            <Text style={[textStyle('bodySmall', '500'), styles.turnOffText]} testID="guide-tip-step">
              {t('guide.step', { index: step.index, count: step.count })}
            </Text>
          ) : null}
          <PillButton
            label={last ? t('guide.gotIt') : t('guide.next')}
            onPress={() => onClose(last ? 'got_it' : 'next')}
            testID="guide-tip-ok"
          />
        </View>
      </View>
    </View>
  );

  if (floating) {
    const side = placement?.side ?? 'top';
    const arrowX =
      placement && anchor && anchor.height > 0 && arrow.align === 'center'
        ? { left: placement.arrowLeft }
        : alignStyle(arrow.align);
    return (
      // Fills the screen's root without taking touches, so the tip can be placed in the screen's coordinates.
      <View
        ref={layer}
        pointerEvents="box-none"
        style={StyleSheet.absoluteFill}
        onLayout={() => layer.current?.measureInWindow((x, y, width, h) => setFrame({ x, y, width, height: h }))}
      >
        <View
          ref={tipRef}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={[
            styles.floating,
            side === 'top' ? styles.wrapTop : styles.wrapBottom,
            placement ? { top: placement.top } : styles.measuring,
          ]}
          testID={`guide-tip-${id}`}
        >
          {/* Mounted again once placed, so the fade plays where the tip lands. */}
          <Animated.View
            key={placement ? 'placed' : 'measuring'}
            entering={placement && !reduceMotion ? FadeIn.duration(motion.base) : undefined}
          >
            <View style={[styles.arrow, side === 'top' ? styles.arrowTop : styles.arrowBottom, arrowX]} />
            {card}
          </Animated.View>
        </View>
      </View>
    );
  }

  const arrowStyle = [
    styles.arrow,
    arrow.side === 'top' ? styles.arrowTop : styles.arrowBottom,
    alignStyle(arrow.align),
  ];
  return (
    <Animated.View
      ref={tipRef}
      entering={reduceMotion ? undefined : FadeIn.duration(motion.base)}
      style={[styles.wrap, arrow.side === 'top' ? styles.wrapTop : styles.wrapBottom]}
      testID={`guide-tip-${id}`}
    >
      <View style={arrowStyle} />
      {card}
    </Animated.View>
  );
}

const ARROW = 14;
/** Between the anchor and the tip of the arrow. */
const GAP = space.xs;

const alignStyle = (align: 'start' | 'center' | 'end') =>
  align === 'start' ? styles.arrowStart : align === 'end' ? styles.arrowEnd : styles.arrowCenter;

/**
 * Where a floating tip of `height` goes in the screen's root `frame`: under an anchor in the top half (arrow on
 * top), over one in the bottom half (arrow below), with the arrow over the anchor's middle but inside the card's
 * rounded corners. Exported for tests.
 */
export function place(anchor: GuideRect, frame: GuideRect, height: number) {
  const top = anchor.y - frame.y;
  const below = top + anchor.height / 2 < frame.height / 2;
  const cardWidth = frame.width - 2 * space.xl;
  const middle = anchor.x + anchor.width / 2 - frame.x - space.xl;
  const arrowLeft = Math.min(
    Math.max(middle - ARROW / 2, radius.guideTip),
    Math.max(radius.guideTip, cardWidth - radius.guideTip - ARROW),
  );
  return {
    side: below ? ('top' as const) : ('bottom' as const),
    top: below ? top + anchor.height + GAP : Math.max(0, top - GAP - height),
    arrowLeft,
  };
}

const styles = StyleSheet.create({
  wrap: { position: 'relative' },
  floating: { position: 'absolute', left: space.xl, right: space.xl },
  measuring: { top: 0, opacity: 0 },
  wrapTop: { paddingTop: ARROW / 2 },
  wrapBottom: { paddingBottom: ARROW / 2 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.guideTip,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.sm,
    gap: space.xs,
    ...shadow.floating,
  },
  // A square turned 45° behind the card's edge, so half of it shows as the arrow.
  arrow: {
    position: 'absolute',
    width: ARROW,
    height: ARROW,
    backgroundColor: colors.surface,
    transform: [{ rotate: '45deg' }],
  },
  arrowTop: { top: 0 },
  arrowBottom: { bottom: 0 },
  arrowStart: { left: space.xxl },
  arrowCenter: { left: '50%', marginLeft: -ARROW / 2 },
  arrowEnd: { right: space.xxl },
  title: { color: colors.ink },
  body: { color: colors.inkSoft, lineHeight: 19 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
    marginTop: space.xs,
    minHeight: sizes.minTap,
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginLeft: 'auto' },
  turnOff: { paddingVertical: space.xs },
  turnOffText: { color: colors.muted },
});
