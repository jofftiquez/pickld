import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { JarGraphic, MAX_LAYERS } from '@/components/JarGraphic';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, motion, radius, shadow, sizes, slots, space, type Slot } from '@/theme/tokens';

import { onboardingPhotos, type OnboardingPhoto } from './photos';

const GRID_GAP = space.sm + 2;

// Each page plays once when it mounts and is at rest within about 2 s; nothing loops. Times are ms after mount.
/** Intro1: the first slot fills at TILE_FIRST, then one every TILE_STEP. */
export const TILE_FIRST = 150;
export const TILE_STEP = 170;
/** Intro2: the jar gains its first layer at JAR_FIRST, then one every JAR_STEP; the last lands at JAR_DONE. */
export const JAR_FIRST = 150;
export const JAR_STEP = 190;
export const JAR_DONE = JAR_FIRST + (MAX_LAYERS - 1) * JAR_STEP;
/** Intro3: the sticker and bubble pop on, then the three promises tick in. */
const STICKER_AT = 250;
const BUBBLE_AT = 450;
const PROMISE_FIRST = 800;
const PROMISE_STEP = 250;

// The springy settle of a pop (as usePop): a little past full size, then rest.
const SPRING = { damping: 11, stiffness: 260, mass: 0.8 };

type AppearProps = {
  /** When it starts, in ms after mount. */
  delay: number;
  /** Starting scale. */
  from?: number;
  /** Starting offset in px; it slides from here to its place. */
  dx?: number;
  dy?: number;
  /** A resting tilt, kept throughout. */
  rotate?: string;
  /** Settle with a spring (stickers, checks) instead of a soft ease (photos). */
  pop?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Fades and grows its children in once, `delay` ms after mount. At rest the style changes nothing but `rotate`.
 * With Reduce Motion it starts at rest: the page's final frame, with no movement (NFR-A11Y-02).
 */
function Appear({ delay, from = 0.85, dx = 0, dy = 0, rotate = '0deg', pop = false, style, children }: AppearProps) {
  const reduceMotion = useReducedMotion();
  // 1 is at rest. A layout effect hides it before the first frame is drawn, then plays it in.
  const progress = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withDelay(
      delay,
      pop ? withSpring(1, SPRING) : withTiming(1, { duration: motion.base, easing: Easing.out(Easing.cubic) }),
    );
  }, [delay, pop, progress, reduceMotion]);
  const animated = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: Math.min(1, p),
      transform: [
        { translateX: dx * (1 - p) },
        { translateY: dy * (1 - p) },
        { rotate },
        { scale: from + (1 - from) * p },
      ],
    };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** The example photo shown in each slot on Intro1. */
const SLOT_PHOTO: Record<Slot, OnboardingPhoto> = {
  whereami: 'whereami',
  mebusywith: 'busy',
  whoamiwith: 'whoamiwith',
  ootd: 'ootd',
  selfie: 'selfie',
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
};

/** Intro1: the eight slots start empty and fill with a photo one by one. */
function Slots() {
  const { t } = useTranslation();
  // Sized from the window: Yoga drops aspectRatio on percentage-width tiles in a wrapping row.
  const tileWidth = (useWindowDimensions().width - 2 * space.xxl - 3 * GRID_GAP) / 4;
  const tileHeight = (tileWidth * 4) / 3;
  return (
    <View style={styles.grid}>
      {slots.map((slot, i) => (
        <View key={slot} style={[styles.tile, styles.tileEmpty, { width: tileWidth, height: tileHeight }]}>
          {/* An overlay, so the dashed border doesn't shrink the label's room as a real border would. */}
          <View style={styles.tileDash} />
          <Icon name={slot} color="ink" size={20} />
          <Text
            style={[textStyle('caption'), { color: colors.ink }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            maxFontSizeMultiplier={maxTextScale.tile}
          >
            {t(`slots.${slot}`)}
          </Text>
          <Appear delay={TILE_FIRST + i * TILE_STEP} from={0.8} style={styles.tilePhoto}>
            <Image
              source={onboardingPhotos[SLOT_PHOTO[slot]]}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              accessible={false}
            />
            <LinearGradient
              colors={[colors.photoFadeClear, colors.photoFade]}
              pointerEvents="none"
              style={[styles.tileFade, { height: tileHeight / 2 }]}
            />
            <Text
              style={[textStyle('caption'), styles.tileLabel]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              maxFontSizeMultiplier={maxTextScale.tile}
            >
              {t(`slots.${slot}`)}
            </Text>
          </Appear>
        </View>
      ))}
    </View>
  );
}

const AROUND: { photo: OnboardingPhoto; left: number; top: number; rotate: string }[] = [
  { photo: 'morning', left: 6, top: 24, rotate: '-10deg' },
  { photo: 'ootd', left: 236, top: 10, rotate: '8deg' },
  { photo: 'selfie', left: 0, top: 212, rotate: '7deg' },
  { photo: 'busy', left: 240, top: 220, rotate: '-6deg' },
];
/** The last photo to arrive carries the "Added later" badge, after the jar is full. */
const ADDED_LATER_AT = JAR_DONE + 100;

/** Moments in the jar: counts up from 0 to 8 after mount, or starts full with Reduce Motion. */
function useJarCount() {
  const reduceMotion = useReducedMotion();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const timers = Array.from({ length: MAX_LAYERS }, (_, i) =>
      setTimeout(() => setCount(i + 1), JAR_FIRST + i * JAR_STEP),
    );
    return () => timers.forEach(clearTimeout);
  }, [reduceMotion]);
  return reduceMotion ? MAX_LAYERS : count;
}

/** Intro2: the jar fills layer by layer as photos arrive around it, and its pill counts the moments. */
function Jar() {
  const { t } = useTranslation();
  const count = useJarCount();
  return (
    <View style={styles.jarStage}>
      <View style={styles.halo} />
      <View style={styles.jarCenter}>
        <JarGraphic count={count} size={sizes.introJar} decorative />
      </View>
      {AROUND.map((p, i) => (
        // A photo arrives with every other layer, so the fourth lands just before the jar is full.
        <Appear
          key={p.photo}
          delay={JAR_FIRST + 2 * i * JAR_STEP}
          from={0.7}
          dy={-12}
          rotate={p.rotate}
          style={[styles.framedSpot, { left: p.left, top: p.top }]}
        >
          <Image source={onboardingPhotos[p.photo]} style={styles.framed} contentFit="cover" accessible={false} />
        </Appear>
      ))}
      <Appear delay={ADDED_LATER_AT} from={0.6} pop rotate="-6deg" style={styles.addedLater}>
        <Text
          maxFontSizeMultiplier={maxTextScale.tile}
          numberOfLines={1}
          style={[textStyle('caption'), { color: colors.surface }]}
        >
          {t('tile.addedLater')}
        </Text>
      </Appear>
      <View style={styles.countPill}>
        <Text
          maxFontSizeMultiplier={maxTextScale.tile}
          style={[textStyle('bodySmall', '800'), { color: colors.brandText }]}
        >
          {t('intro.2.count', { count })}
        </Text>
      </View>
    </View>
  );
}

/** Intro3: a real selfie whose sticker and bubble pop on, then the three promises tick in. */
function Real() {
  const { t } = useTranslation();
  return (
    <View style={styles.realRow}>
      <View style={styles.hero}>
        <Image source={onboardingPhotos.selfie} style={styles.heroPhoto} contentFit="cover" accessible={false} />
        <Appear delay={STICKER_AT} from={0.4} pop rotate="-6deg" style={styles.sticker}>
          <Text
            maxFontSizeMultiplier={maxTextScale.tile}
            style={[textStyle('bodySmall', '800'), { color: colors.ink }]}
          >
            {t('intro.3.sticker')}
          </Text>
        </Appear>
        <Appear delay={BUBBLE_AT} from={0.4} pop style={styles.bubble}>
          <Text maxFontSizeMultiplier={maxTextScale.tile} style={[textStyle('label', '700'), { color: colors.ink }]}>
            {t('intro.3.bubble')}
          </Text>
        </Appear>
      </View>
      <View style={styles.promises}>
        {(['noFilters', 'private', 'youPick'] as const).map((k, i) => (
          <View key={k} style={styles.promise}>
            <Appear delay={PROMISE_FIRST + i * PROMISE_STEP} from={0.3} pop style={styles.check}>
              <Icon name="check" color="brandText" size={14} />
            </Appear>
            <Appear delay={PROMISE_FIRST + i * PROMISE_STEP} from={1} dx={-8} style={styles.promiseTextBox}>
              <Text
                maxFontSizeMultiplier={maxTextScale.tile}
                style={[textStyle('bodyMedium', '600'), styles.promiseText]}
              >
                {t(`intro.3.${k}`)}
              </Text>
            </Appear>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * The illustration for How it works page 1, 2 or 3, which plays in once when the page mounts. Decorative: the
 * title and body say the same, so its words stop growing at the tile cap and the drawing keeps its fixed size
 * at large text.
 */
export function IntroArt({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={styles.area} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {step === 1 ? <Slots /> : step === 2 ? <Jar /> : <Real />}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { height: sizes.introArt, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, width: '100%' },
  tile: {
    borderRadius: radius.introTile,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    ...shadow.card,
  },
  tileEmpty: { backgroundColor: colors.surface },
  tileDash: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.introTile,
    borderWidth: sizes.tileBorder,
    borderStyle: 'dashed',
    borderColor: colors.dashed,
  },
  // The photo covers the whole empty tile once it has filled.
  tilePhoto: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.introTile,
    overflow: 'hidden',
    backgroundColor: colors.photoPlaceholder,
  },
  tileFade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tileLabel: {
    position: 'absolute',
    left: space.xs,
    right: space.xs,
    bottom: space.sm,
    textAlign: 'center',
    color: colors.surface,
    textShadowColor: colors.textShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  jarStage: { width: 320, height: 340 },
  halo: {
    position: 'absolute',
    left: 65,
    top: 51,
    width: 190,
    height: 238,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
  },
  jarCenter: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  framedSpot: { position: 'absolute' },
  framed: {
    width: sizes.introPhoto,
    aspectRatio: 3 / 4,
    borderRadius: radius.thumbLg,
    borderWidth: sizes.photoFrame,
    borderColor: colors.surface,
    backgroundColor: colors.photoPlaceholder,
  },
  // Over the top left corner of the last photo, where a moment tile shows it.
  addedLater: {
    position: 'absolute',
    left: 230,
    top: 212,
    backgroundColor: colors.badge,
    borderRadius: radius.pill,
    paddingVertical: sizes.pillPaddingY,
    paddingHorizontal: space.sm,
  },
  countPill: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: -6,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.xs + 2,
    ...shadow.tile,
  },
  realRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg + 2 },
  hero: { width: sizes.introHero, transform: [{ rotate: '-3deg' }] },
  heroPhoto: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: radius.introHero,
    backgroundColor: colors.photoPlaceholder,
  },
  sticker: {
    position: 'absolute',
    left: -14,
    bottom: 26,
    backgroundColor: colors.brand,
    borderRadius: radius.thumb,
    paddingHorizontal: space.sm + 3,
    paddingVertical: space.xs + 2,
    ...shadow.tile,
  },
  bubble: {
    position: 'absolute',
    right: -10,
    top: 18,
    backgroundColor: colors.surface,
    borderRadius: radius.thumbLg,
    borderBottomLeftRadius: space.xs,
    paddingHorizontal: space.sm + 2,
    paddingVertical: space.xs + 2,
    ...shadow.tile,
  },
  promises: { width: 150, gap: space.md },
  promise: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2 },
  check: {
    width: sizes.introCheck,
    height: sizes.introCheck,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promiseTextBox: { flex: 1 },
  promiseText: { color: colors.ink },
});
