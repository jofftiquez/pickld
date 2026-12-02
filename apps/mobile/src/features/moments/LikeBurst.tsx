import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon } from '@/components/Icon';
import { motion, shadow } from '@/theme/tokens';

export type LikeBurstProps = {
  /** Plays each time it goes up (a double tap on the photo); 0 shows nothing. */
  play: number;
};

// The big heart grows in with a small turn, beats twice like a heart (lub-dub), then fades where it is (D-58, D-77;
// Joff: green, make it beat, no bounce and no float at the end).
const GROW_MS = 220;
// The beat starts once it has grown in: a big thump, a smaller one, then rest.
const BEAT_AFTER_MS = 260;
const BEAT = { big: 0.32, small: 0.2, up: 100, down: 150 } as const;
// The heart fades once the beats are done.
const HOLD_MS = BEAT_AFTER_MS + 2 * (BEAT.up + BEAT.down) + 60;
// Three small hearts fly out from behind it: angle (degrees, 0 is up) and distance in points.
const SPARKS = [
  { angle: -50, distance: 96, size: 24 },
  { angle: 4, distance: 112, size: 32 },
  { angle: 54, distance: 92, size: 24 },
] as const;

/**
 * The heart that pops over a photo when it is double-tapped to like (Joff: double tap to like, with a cute heart).
 * With Reduce Motion the heart only fades in and out, without moving or the small hearts (NFR-A11Y-02).
 * Drawn only: the like button beside the photo says the like to screen readers.
 */
export function LikeBurst({ play }: LikeBurstProps) {
  const reduceMotion = useReducedMotion();
  const pop = useSharedValue(0);
  const beat = useSharedValue(0);
  const fade = useSharedValue(0);
  const spark = useSharedValue(0);

  useLayoutEffect(() => {
    if (play === 0) return;
    const out = { duration: motion.base, easing: Easing.out(Easing.quad) };
    if (reduceMotion) {
      fade.value = withSequence(withTiming(1, { duration: motion.fast }), withDelay(HOLD_MS, withTiming(0, out)));
      return;
    }
    pop.value = 0;
    pop.value = withTiming(1, { duration: GROW_MS, easing: Easing.out(Easing.cubic) });
    const thump = (to: number) =>
      [
        withTiming(to, { duration: BEAT.up, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: BEAT.down, easing: Easing.inOut(Easing.quad) }),
      ] as const;
    beat.value = 0;
    beat.value = withDelay(BEAT_AFTER_MS, withSequence(...thump(BEAT.big), ...thump(BEAT.small)));
    fade.value = withSequence(withTiming(1, { duration: 60 }), withDelay(HOLD_MS, withTiming(0, out)));
    spark.value = 0;
    spark.value = withDelay(80, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [play, reduceMotion, pop, beat, fade, spark]);

  // pop: 0 → 1 grows in and turns upright; beat adds the two thumps on top.
  const heart = useAnimatedStyle(() => {
    if (reduceMotion) return { opacity: fade.value };
    return {
      opacity: fade.value,
      transform: [{ scale: 0.2 + 0.8 * pop.value + beat.value }, { rotate: `${-14 * (1 - pop.value)}deg` }],
    };
  });

  if (play === 0) return null;
  return (
    <View
      style={styles.layer}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {reduceMotion ? null : SPARKS.map((s) => <Spark key={s.angle} progress={spark} {...s} />)}
      <Animated.View style={[styles.heart, heart]} testID="moments-like-burst">
        {/* A white rim around the green heart, like a sticker's, so it reads on any photo. */}
        <Icon name="heart" color="surface" size={96} filled />
        <View style={styles.fill}>
          <Icon name="heart" color="brand" size={96} filled />
        </View>
      </Animated.View>
    </View>
  );
}

function Spark({
  progress,
  angle,
  distance,
  size,
}: {
  progress: SharedValue<number>;
  angle: number;
  distance: number;
  size: 24 | 32;
}) {
  const rad = (angle * Math.PI) / 180;
  const style = useAnimatedStyle(() => ({
    // Whole for the first half of the flight, then fading out.
    opacity: progress.value === 0 ? 0 : Math.min(1, 2 * (1 - progress.value)),
    transform: [
      { translateX: Math.sin(rad) * distance * progress.value },
      { translateY: -Math.cos(rad) * distance * progress.value },
      { scale: 0.4 + 0.6 * progress.value },
      { rotate: `${angle / 2}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.spark, style]}>
      <Icon name="heart" color="brand" size={size} filled />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute', ...shadow.floating },
  fill: { ...StyleSheet.absoluteFill, transform: [{ scale: 0.82 }] },
  spark: { position: 'absolute' },
});
