import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  type SharedValue,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { colors, jar, lidColors, motion, sizes, slots } from '@/theme/tokens';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

// Geometry from the design's 48×60 jar (Main, JarLid, FullJar). The splash (SplashJar) draws the same jar.
export const VIEW_W = 48;
export const VIEW_H = 60;
export const BODY = { x: 5, y: 15, width: 38, height: 42, rx: 10 };
export const LAYER = { x: 6, width: 36, height: 5.3, bottomY: 51, step: 5 };
export const NECK = { x: 13, y: 10, width: 22, height: 5, rx: 1.5 };
// The shine: a round-capped vertical line on the glass's left side.
export const HIGHLIGHT = { x: 11, top: 24, bottom: 42, width: 2.5 };
export const STROKE_WIDTH = 2;
// A new layer pours in from just above the glass body, where the clip still hides it.
const POUR_FROM = BODY.y - LAYER.height;
// Publishing (D-77): the lid starts this far above the jar and drops shut.
export const LID = { x: 10, y: 2, width: 28, height: 8, rx: 3 };
const LID_LIFT = 10;
// The easter egg's lid hop (D-131): how far the lid jumps, and the loose spring that lets it rattle shut.
const LID_HOP = 7;
const LID_RATTLE = { damping: 5, stiffness: 320, mass: 0.6 };

export const MAX_LAYERS = slots.length;

/** Resting y of layer `i` (0 is the bottom), in viewBox units. */
export function layerY(i: number): number {
  return LAYER.bottomY - LAYER.step * i;
}

/** Ease in and out: a pouring layer gathers speed, then slows into place without a bounce. */
function pour(t: number): number {
  'worklet';
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

type PouringLayerProps = { index: number; fill: string; level: SharedValue<number>; reduceMotion: boolean };

/** A layer that can pour in. `level` counts the layers in, a fraction being one on its way, so several new layers
 * pour one after another; with Reduce Motion each fades in where it rests instead. */
function PouringLayer({ index, fill, level, reduceMotion }: PouringLayerProps) {
  const restY = layerY(index);
  const props = useAnimatedProps(() => {
    // 0 before this layer starts, 1 once it has landed.
    const shown = Math.min(1, Math.max(0, level.value - index));
    return reduceMotion
      ? { y: restY, opacity: shown }
      : { y: POUR_FROM + (restY - POUR_FROM) * pour(shown), opacity: 1 };
  });
  return (
    <AnimatedRect
      testID="jar-layer"
      x={LAYER.x}
      width={LAYER.width}
      height={LAYER.height}
      fill={fill}
      animatedProps={props}
    />
  );
}

export type JarGraphicProps = {
  /** Moments in the jar, 0–8; values outside are clamped. */
  count: number;
  lidColor?: string;
  /** Width in px; height follows the jar's 4:5 shape. Designs use 14, 22 and 52. */
  size?: number;
  /** Lighter glass and outline for dark cards (FullJar). */
  onDark?: boolean;
  /** Hide from screen readers when the count is already read next to it. */
  decorative?: boolean;
  /** No lid: a day that isn't published yet (My jars calendar), as the lid only drops shut on publishing. */
  open?: boolean;
  /** The day was just published (D-58): the lid drops shut, or fades in with Reduce Motion. Plays when it turns true. */
  closeLid?: boolean;
  /** The easter egg (D-131): each time this number grows the lid hops up and rattles back. Off with Reduce
   * Motion. */
  lidHop?: number;
  testID?: string;
};

/** Glass jar with a colored lid, filled with one layer per moment. */
export function JarGraphic({
  count,
  lidColor = lidColors.pickle,
  size = sizes.jarCardGraphic,
  onDark = false,
  decorative = false,
  open = false,
  closeLid = false,
  lidHop = 0,
  testID,
}: JarGraphicProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const layers = Math.max(0, Math.min(MAX_LAYERS, Math.round(count)));
  const clipId = `jar-${useId().replace(/:/g, '')}`;

  // The layers shown, a fraction being one on its way in. Only a count that grows after mount animates: from
  // wherever the fill is, even mid-pour, it rises at a steady pace. A smaller count shows at once.
  const level = useSharedValue(layers);
  // Layers below `pourFrom` were there from the start and never move, so a jar that doesn't fill (the calendar's)
  // draws plain shapes.
  const [pourFrom, setPourFrom] = useState(layers);
  if (layers < pourFrom) setPourFrom(layers);
  const previous = useRef(layers);
  useEffect(() => {
    if (layers > previous.current) {
      const from = Math.min(level.value, previous.current);
      level.value = withTiming(layers, {
        // Several at once (photos that synced while away, or the jar loading) share at most two pours' time.
        duration: reduceMotion ? motion.base : motion.jarLayerPour * Math.min(layers - from, 2),
        easing: Easing.linear,
        // Reduce Motion is handled here, as a fade in place; Reanimated would otherwise skip the fade too.
        reduceMotion: ReduceMotion.Never,
      });
    } else if (layers < previous.current) {
      cancelAnimation(level);
      level.value = layers;
    }
    previous.current = layers;
  }, [layers, level, reduceMotion]);

  // 1 means the lid is shut. It plays when closeLid turns true, including a graphic that mounts with it.
  const lid = useSharedValue(closeLid ? 0 : 1);
  useEffect(() => {
    if (!closeLid) return;
    lid.value = 0;
    lid.value = reduceMotion
      ? withTiming(1, { duration: motion.base })
      : withTiming(1, { duration: motion.celebrationPop, easing: Easing.out(Easing.cubic) });
  }, [closeLid, lid, reduceMotion]);
  // 0 is at rest; 1 is the top of the easter egg's hop.
  const hop = useSharedValue(0);
  const lastHop = useRef(lidHop);
  useEffect(() => {
    if (lidHop > lastHop.current && !reduceMotion) {
      hop.value = withSequence(
        withTiming(1, { duration: motion.fast, easing: Easing.out(Easing.cubic) }),
        withSpring(0, LID_RATTLE),
      );
    }
    lastHop.current = lidHop;
  }, [hop, lidHop, reduceMotion]);
  const lidProps = useAnimatedProps(() => ({
    y: reduceMotion ? LID.y : LID.y - LID_LIFT * (1 - lid.value) - LID_HOP * hop.value,
    opacity: reduceMotion ? lid.value : 1,
  }));

  const stroke = onDark ? jar.strokeOnDark : colors.ink;
  const layerColor = (i: number) => (i % 2 === 0 ? colors.brand : colors.brandLayer);

  return (
    <View
      testID={testID}
      accessible={!decorative}
      accessibilityRole={decorative ? undefined : 'image'}
      accessibilityLabel={decorative ? undefined : t('jar.moments', { count: layers, total: MAX_LAYERS })}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      accessibilityElementsHidden={decorative}
      style={{ width: size, height: (size * VIEW_H) / VIEW_W, flexShrink: 0 }}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}>
        <Defs>
          <ClipPath id={clipId}>
            <Rect {...BODY} />
          </ClipPath>
        </Defs>
        <Rect {...BODY} fill={onDark ? jar.glassOnDark : jar.glass} />
        <G clipPath={`url(#${clipId})`}>
          {Array.from({ length: layers }, (_, i) =>
            i < pourFrom ? (
              <Rect
                key={i}
                testID="jar-layer"
                x={LAYER.x}
                y={layerY(i)}
                width={LAYER.width}
                height={LAYER.height}
                fill={layerColor(i)}
              />
            ) : (
              <PouringLayer key={i} index={i} fill={layerColor(i)} level={level} reduceMotion={reduceMotion} />
            ),
          )}
        </G>
        <Rect {...BODY} fill="none" stroke={stroke} strokeWidth={STROKE_WIDTH} />
        <Rect {...NECK} fill="none" stroke={stroke} strokeWidth={STROKE_WIDTH} />
        {open ? null : (
          <AnimatedRect
            testID="jar-lid"
            x={LID.x}
            width={LID.width}
            height={LID.height}
            rx={LID.rx}
            fill={lidColor}
            animatedProps={lidProps}
          />
        )}
        <Path
          d={`M${HIGHLIGHT.x} ${HIGHLIGHT.top}V${HIGHLIGHT.bottom}`}
          stroke={jar.highlight}
          strokeWidth={HIGHLIGHT.width}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}
