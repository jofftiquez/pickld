import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme/tokens';

export type StreakJarArtProps = {
  /** `growthStage`: 0 a seed, 1–2 a sprout, 3 more leaves, 4 a bud, 5 a flower, 6 two flowers and sparkles. */
  stage: number;
  /** On a break the jar naps: closed eyes and a couple of z's. */
  asleep?: boolean;
  /** Width in px; the height follows the 120 × 154 drawing. */
  size: number;
};

// Drawn on a 120 × 154 canvas (y from -14): the jar sits low, the plant grows from its mouth at y 58.
const MOUTH = 58;
const HEIGHTS = [6, 16, 26, 36, 44, 50, 54];

/** A teardrop leaf from (x, y), `len` long, pointing `angle` degrees off upright. */
function Leaf({ x, y, len, angle, color }: { x: number; y: number; len: number; angle: number; color: string }) {
  const w = len * 0.42;
  return (
    <Path
      transform={`translate(${x} ${y}) rotate(${angle})`}
      d={`M0 0 C ${w} ${-len * 0.25}, ${w} ${-len * 0.8}, 0 ${-len} C ${-w} ${-len * 0.8}, ${-w} ${-len * 0.25}, 0 0 Z`}
      fill={color}
    />
  );
}

function Flower({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <G>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = ((i * 72 - 90) * Math.PI) / 180;
        return (
          <Circle key={i} cx={cx + Math.cos(a) * r * 0.85} cy={cy + Math.sin(a) * r * 0.85} r={r * 0.62} fill={color} />
        );
      })}
      <Circle cx={cx} cy={cy} r={r * 0.5} fill={colors.streakFlowerCenter} />
    </G>
  );
}

function Sparkle({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <Path
      d={`M${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z`}
      fill={colors.streakPetal}
    />
  );
}

function Plant({ stage }: { stage: number }) {
  if (stage <= 0) {
    return (
      <G>
        <Ellipse cx={60} cy={MOUTH - 2} rx={6} ry={4.5} fill={colors.streakSeed} />
        <Path
          d={`M60 ${MOUTH - 5} q 0 -6 5 -7`}
          stroke={colors.streakLeaf}
          strokeWidth={2.4}
          fill="none"
          strokeLinecap="round"
        />
      </G>
    );
  }
  const h = HEIGHTS[Math.min(stage, 6)] ?? 0;
  const top = MOUTH - h;
  const pair = (y: number, len: number) => (
    <>
      <Leaf x={60} y={y} len={len} angle={-55} color={colors.streakLeaf} />
      <Leaf x={60} y={y} len={len} angle={55} color={colors.brandLayer} />
    </>
  );
  return (
    <G>
      <Path
        d={`M60 ${MOUTH} C 58 ${MOUTH - h * 0.4}, 62 ${MOUTH - h * 0.7}, 60 ${top}`}
        stroke={colors.streakLeaf}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      {pair(top + 2, 10 + stage * 1.8)}
      {stage >= 3 ? (
        <>
          <Leaf x={60} y={top + h * 0.45} len={12} angle={-55} color={colors.streakLeaf} />
          <Leaf x={60} y={top + h * 0.55} len={12} angle={55} color={colors.brandLayer} />
        </>
      ) : null}
      {stage >= 4 ? <Leaf x={60} y={top + h * 0.75} len={10} angle={55} color={colors.brandLayer} /> : null}
      {stage === 4 ? <Circle cx={60} cy={top - 3} r={4.5} fill={colors.streakPetalPink} /> : null}
      {stage >= 5 ? <Flower cx={60} cy={top - 6} r={9} color={colors.streakPetal} /> : null}
      {stage >= 6 ? (
        <>
          <Path
            d={`M60 ${top + 14} q 14 -4 18 -18`}
            stroke={colors.streakLeaf}
            strokeWidth={2.4}
            fill="none"
            strokeLinecap="round"
          />
          <Flower cx={79} cy={top - 6} r={6.5} color={colors.streakPetalPink} />
        </>
      ) : null}
    </G>
  );
}

/** The calm streak's picture (0194): a Pickld jar with a face, and a plant that grows with the run. Decorative:
 * the count and words beside it say the same. */
export function StreakJarArt({ stage, asleep = false, size }: StreakJarArtProps) {
  const clip = `streak-jar-${useId().replace(/:/g, '')}`;
  const ink = colors.ink;
  return (
    <Svg
      width={size}
      height={(size * 154) / 120}
      viewBox="0 -14 120 154"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID={`streak-art-${stage}${asleep ? '-asleep' : ''}`}
    >
      <Defs>
        <ClipPath id={clip}>
          <Rect x={28} y={66} width={64} height={62} rx={18} />
        </ClipPath>
      </Defs>
      <Circle cx={60} cy={74} r={56} fill={colors.brandTint} />
      <Plant stage={stage} />
      <Rect x={28} y={66} width={64} height={62} rx={18} fill={colors.surface} />
      <G clipPath={`url(#${clip})`}>
        {[0, 1, 2, 3].map((i) => (
          <Rect
            key={i}
            x={28}
            y={128 - (i + 1) * 9}
            width={64}
            height={9.5}
            fill={i % 2 ? colors.brandLayer : colors.brand}
          />
        ))}
      </G>
      <Rect x={28} y={66} width={64} height={62} rx={18} fill="none" stroke={ink} strokeWidth={3} />
      <Rect x={40} y={58} width={40} height={9} rx={3} fill={colors.surface} stroke={ink} strokeWidth={3} />
      <Path d="M37 78 v14" stroke={ink} strokeOpacity={0.18} strokeWidth={3} strokeLinecap="round" />
      {asleep ? (
        <>
          <Path
            d="M47 88 q 4 3 8 0 M65 88 q 4 3 8 0"
            stroke={ink}
            strokeWidth={2.4}
            fill="none"
            strokeLinecap="round"
          />
          {/* Two little z's, drawn as strokes. */}
          <Path
            d="M86 52 h7 l-7 8 h7 M95 42 h5 l-5 6 h5"
            stroke={colors.brandText}
            strokeWidth={2}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path d="M57 96 q 3 1.5 6 0" stroke={ink} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <Circle cx={51} cy={87} r={3} fill={ink} />
          <Circle cx={69} cy={87} r={3} fill={ink} />
          <Circle cx={52} cy={86} r={0.9} fill={colors.surface} />
          <Circle cx={70} cy={86} r={0.9} fill={colors.surface} />
          <Path d="M56 94 q 4 4 8 0" stroke={ink} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        </>
      )}
      <Ellipse cx={45} cy={94} rx={4} ry={2.4} fill={colors.streakBlush} />
      <Ellipse cx={75} cy={94} rx={4} ry={2.4} fill={colors.streakBlush} />
      {stage === 5 ? <Sparkle x={96} y={34} r={4.5} /> : null}
      {stage >= 6 ? (
        <>
          <Sparkle x={24} y={40} r={6} />
          <Sparkle x={98} y={78} r={4.5} />
          <Sparkle x={30} y={70} r={3.5} />
        </>
      ) : null}
    </Svg>
  );
}
