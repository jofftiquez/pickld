import { useEffect, useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import type { GuideRect } from './useGuideTip';

export type GuideAnchorProps = {
  /** Gets the anchor's place on screen, each time it is laid out. */
  onMeasure: (rect: GuideRect) => void;
  /**
   * `fill` (the default) covers the control it sits in, such as the Now tile, so the tip points at its middle.
   * `line` is a zero-height line across the screen where the tip should hang from, under a title or a row.
   */
  shape?: 'fill' | 'line';
};

/**
 * Marks what a first-time guide tip (FR-ONB-10) points at. Invisible, takes no space and no touches; the tip itself
 * floats over the screen (GuideTip with `anchor`), so nothing on the screen moves when it opens.
 */
export function GuideAnchor({ onMeasure, shape = 'fill' }: GuideAnchorProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const report = useRef(onMeasure);
  useEffect(() => {
    report.current = onMeasure;
  });
  const measure = () => ref.current?.measureInWindow((x, y, width, height) => report.current({ x, y, width, height }));
  // Measured again a frame after mounting: a parent laid out later can move it without a new layout of its own.
  useEffect(() => {
    const frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={shape === 'line' ? styles.line : StyleSheet.absoluteFill}
      testID="guide-anchor"
    />
  );
}

const styles = StyleSheet.create({
  line: { height: 0, alignSelf: 'stretch' },
});
