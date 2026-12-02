import { Image, StyleSheet, Text } from 'react-native';

import { colors } from '@/theme/tokens';

import glyphs from './iconGlyphs.json';
import { icons, type IconName } from './icons';

/** The standard icon sizes; 96 is the heart that pops over a double-tapped photo. */
export type IconSize = 14 | 16 | 20 | 24 | 32 | 96;

export type IconProps = {
  name: IconName;
  /** A color token; icons never take raw colors. */
  color?: keyof typeof colors;
  size?: IconSize;
  /** The solid version, e.g. a liked heart. */
  filled?: boolean;
};

// Phosphor's bold weight at 16 and under keeps small icons as heavy as the large ones look.
const family = (size: IconSize, filled: boolean) =>
  filled ? 'Phosphor-Fill' : size <= 16 ? 'Phosphor-Bold' : 'Phosphor';

const logo = require('../../assets/tabs/today.png');

/** Decorative icon from the Phosphor icon font. Hidden from screen readers; the control around it carries the label. */
export function Icon({ name, color = 'ink', size = 20, filled = false }: IconProps) {
  const hidden = { accessible: false, accessibilityElementsHidden: true, testID: `icon-${name}` } as const;
  const box = { width: size, height: size };
  const glyph = icons[name];
  if (glyph === 'logo') {
    return (
      <Image
        {...hidden}
        importantForAccessibility="no"
        source={logo}
        resizeMode="contain"
        style={[box, { tintColor: colors[color] }]}
      />
    );
  }
  return (
    <Text
      {...hidden}
      importantForAccessibility="no-hide-descendants"
      // a11y-fixed-size: a glyph in a fixed button or well; the label next to it is what grows with large text.
      allowFontScaling={false}
      style={[
        styles.glyph,
        box,
        { fontFamily: family(size, filled), fontSize: size, lineHeight: size, color: colors[color] },
      ]}
    >
      {/* Typed from the JSON, so an icon missing from the trimmed fonts fails the typecheck. */}
      {String.fromCodePoint(glyphs[glyph])}
    </Text>
  );
}

const styles = StyleSheet.create({
  glyph: { textAlign: 'center', includeFontPadding: false },
});
