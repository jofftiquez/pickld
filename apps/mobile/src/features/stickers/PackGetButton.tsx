import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DISABLED_OPACITY, PRESSED_OPACITY } from '@/components/BaseButton';
import { hitSlopFor } from '@/lib/hitSlop';
import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import type { ShopPack } from './shop';

export type PackGetButtonProps = {
  pack: ShopPack;
  /** The store's price, or undefined when the store has none (nothing to buy). */
  price?: string;
  buying: boolean;
  onBuy: () => void;
};

/**
 * The pack's main action beside its name on Pack preview, like the App Store's GET pill: "Free ~~₱49~~" while
 * the shop gives packs away (0187), the store price for a paid pack (the store's own purchase sheet takes the
 * payment), and "Owned" or "Earned" once the pack is the user's.
 */
export function PackGetButton({ pack, price, buying, onBuy }: PackGetButtonProps) {
  const { t } = useTranslation();
  const [pressed, setPressed] = useState(false);
  if (pack.owned) {
    return (
      <View style={[styles.pill, styles.owned]} testID="pack-preview-owned">
        <Text style={[textStyle('bodySmall', '700'), { color: colors.brandText }]}>
          {pack.tier === 'earned' ? t('packPreview.earned') : t('packPreview.owned')}
        </Text>
      </View>
    );
  }
  if (!pack.free && !(pack.onSale && pack.productId && price)) {
    return (
      <Text style={[textStyle('label', '400'), styles.note]} testID="pack-preview-not-for-sale">
        {t('packPreview.notForSale')}
      </Text>
    );
  }
  const label = textStyle('bodySmall', '700');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        pack.free
          ? price
            ? t('packPreview.claimUsually', { name: pack.name, price })
            : t('packPreview.claim', { name: pack.name })
          : t('packPreview.buy', { name: pack.name, price })
      }
      accessibilityState={{ disabled: buying }}
      disabled={buying}
      onPress={onBuy}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={hitSlopFor(undefined, sizes.pillButton)}
      testID="pack-preview-buy"
      style={[
        styles.pill,
        styles.get,
        pressed && !buying ? { opacity: PRESSED_OPACITY } : null,
        buying ? { opacity: DISABLED_OPACITY } : null,
      ]}
    >
      {buying ? (
        <Text style={[label, styles.onBrand]}>{t('packPreview.buying')}</Text>
      ) : pack.free ? (
        <>
          <Text style={[label, styles.onBrand]}>{t('packPreview.free')}</Text>
          {price ? (
            <Text style={[textStyle('bodySmall', '400'), styles.onBrand, styles.was]} testID="pack-preview-was">
              {price}
            </Text>
          ) : null}
        </>
      ) : (
        <Text style={[label, styles.onBrand]}>{price}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.xs,
    minHeight: sizes.pillButton,
    minWidth: sizes.minTap,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
  },
  // White on brand: the primary-button pairing, by decision (AGENTS rule 12).
  get: { backgroundColor: colors.brand },
  onBrand: { color: colors.surface },
  was: { textDecorationLine: 'line-through' },
  owned: { backgroundColor: colors.brandTint },
  note: { color: colors.muted, textAlign: 'right' },
});
