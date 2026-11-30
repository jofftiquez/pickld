import { StyleSheet, type ImageStyle, type Insets, type TextStyle, type ViewStyle } from 'react-native';
import { getDefaultNormalizer, type screen } from '@testing-library/react-native';

import { sizes } from '@/theme/tokens';

export type Element = ReturnType<typeof screen.getByRole>;

export function flatStyle(el: Element): ViewStyle {
  return StyleSheet.flatten(el.props.style) ?? {};
}

/**
 * For toHaveTextContent on a view with icons: icons are glyphs in the Private Use Area of the Phosphor font, so
 * they show up in text content as invisible characters. This leaves them out and compares only the words.
 */
export const withoutIcons = {
  normalizer: (text: string) => getDefaultNormalizer()(text.replace(/[\uE000-\uF8FF]/g, '')),
};

/** The color an <Icon> draws in: its glyph's text color, or the tint on the "P" logo image. */
export function iconColor(el: Element): unknown {
  const style: TextStyle & ImageStyle = StyleSheet.flatten(el.props.style) ?? {};
  return style.color ?? style.tintColor;
}

/** Asserts the visual box plus hitSlop is at least 44 × 44 in both directions. */
export function expectMinTapArea(el: Element): void {
  const style = flatStyle(el);
  const slop: Insets = el.props.hitSlop ?? {};
  const height = Number(style.height ?? style.minHeight ?? 0);
  const width = Number(style.width ?? style.minWidth ?? 0);
  expect(height + (slop.top ?? 0) + (slop.bottom ?? 0)).toBeGreaterThanOrEqual(sizes.minTap);
  expect(width + (slop.left ?? 0) + (slop.right ?? 0)).toBeGreaterThanOrEqual(sizes.minTap);
}
