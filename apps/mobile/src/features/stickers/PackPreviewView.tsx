import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { ListRow } from '@/components/ListRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { RoundIconButton } from '@/components/RoundIconButton';
import { SecondaryButton } from '@/components/SecondaryButton';
import { stickerArtSize } from '@/features/edit/stickers/remoteStickerArt';
import { StickerImage } from '@/features/edit/stickers/StickerImage';
import { LikeButton } from '@/features/jar/LikeButton';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, sizes, space, stickerShop, stickerTool } from '@/theme/tokens';

import { COVER_LAYOUTS, PackArt } from './PackArt';
import type { ShopPack } from './shop';
import type { PackThumb } from './usePackThumbs';

/** How many stickers the cloud shows before "See all" (PackPreview). */
export const PREVIEW_STICKERS = 12;

export type PackPreviewViewProps = {
  /** Undefined while loading; null when no pack has this slug. */
  pack: ShopPack | null | undefined;
  failed?: boolean;
  /**
   * The store's price for the pack, or undefined when the store has none (nothing to buy). While the pack is free
   * (pack.free, 0187) it shows struck through beside "Free for now".
   */
  price?: string;
  buying?: boolean;
  buyFailed?: boolean;
  /** The pack's likes (stored as pack_thumbs) and the viewer's own; undefined while loading or offline (no button then). */
  thumbs?: PackThumb | undefined;
  onThumb?: () => void;
  insets: EdgeInsets;
  onBack: () => void;
  onRetry: () => void;
  /** Buys the pack, or claims it when it's free right now (pack.free). */
  onBuy: () => void;
  onShare: () => void;
  /** Opens the sticker shop (the Stickers page's Shop tab). */
  onOpenShop: () => void;
};

/**
 * Pack preview (PackPreview; FR-STK-07): a cover of the pack's stickers, large, on its color (no photo, D-81),
 * its story, a like heart with its count, its first stickers with \"See all\" for the rest, and \"Get <pack> · <price>\"
 * (or the price struck through, \"Free for now\" and \"Get <pack> for free\" while the shop gives packs away, 0187).
 * Locked tabs in the Stickers tool and every pack in the shop open it.
 */
export function PackPreviewView({
  pack,
  failed = false,
  price,
  buying = false,
  buyFailed = false,
  thumbs,
  onThumb,
  insets,
  onBack,
  onRetry,
  onBuy,
  onShare,
  onOpenShop,
}: PackPreviewViewProps) {
  const { t } = useTranslation();
  const ready = pack !== undefined && pack !== null;
  const tint = ready ? (stickerTool.packTint[pack.slug] ?? stickerTool.packTintDefault) : colors.background;
  const [showAll, setShowAll] = useState(false);
  const shown = ready ? (showAll ? pack.stickers : pack.stickers.slice(0, PREVIEW_STICKERS)) : [];
  const more = ready ? pack.stickers.length - PREVIEW_STICKERS : 0;
  const canBuy = ready && !pack.owned && pack.onSale && !!pack.productId && !!price;

  return (
    <View style={styles.screen} testID="pack-preview">
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
        <View style={[styles.hero, { backgroundColor: tint, paddingTop: insets.top + sizes.headerTop }]}>
          <View style={styles.header}>
            <RoundIconButton
              icon="back"
              accessibilityLabel={t('packPreview.back')}
              onPress={onBack}
              testID="pack-preview-back"
            />
            {ready ? (
              <RoundIconButton
                icon="share"
                accessibilityLabel={t('packPreview.share', { name: pack.name })}
                onPress={onShare}
                testID="pack-preview-share"
              />
            ) : null}
          </View>
          {ready ? (
            <View style={styles.stage}>
              <PackArt samples={pack.stickers} layouts={COVER_LAYOUTS} testID="pack-preview-cover" />
            </View>
          ) : null}
        </View>

        <View style={styles.content}>
          {!ready ? (
            <View style={styles.message}>
              <Text style={[textStyle('body'), styles.center]}>
                {pack === null ? t('packPreview.missing') : failed ? t('packPreview.failed') : t('packPreview.loading')}
              </Text>
              {failed && pack === undefined ? (
                <SecondaryButton label={t('packPreview.retry')} onPress={onRetry} testID="pack-preview-retry" />
              ) : null}
            </View>
          ) : (
            <>
              <View style={styles.titleRow}>
                <Text
                  maxFontSizeMultiplier={maxTextScale.title}
                  accessibilityRole="header"
                  style={[textStyle('screenTitle'), styles.title]}
                >
                  {pack.name}
                </Text>
                <Text style={[textStyle('bodyMedium', '700'), { color: colors.muted }]}>
                  {t('stickerShop.count', { count: pack.stickerCount })}
                </Text>
              </View>
              {pack.description ? (
                <Text style={[textStyle('body', '400'), { color: colors.muted }]}>{pack.description}</Text>
              ) : null}
              {thumbs && onThumb ? (
                <View style={styles.like}>
                  <LikeButton
                    count={thumbs.thumbs}
                    liked={thumbs.mine}
                    height={sizes.minTap}
                    onPress={onThumb}
                    testID="pack-like"
                  />
                </View>
              ) : null}
              <View
                style={styles.cloud}
                accessibilityLabel={pack.labels.join(', ')}
                accessible
                testID="pack-preview-stickers"
              >
                {shown.map((sticker) => (
                  <Sample
                    key={sticker.asset}
                    sticker={sticker}
                    height={showAll ? stickerShop.browseSampleHeight : stickerShop.cloudSampleHeight}
                  />
                ))}
              </View>
              {more > 0 ? (
                <SecondaryButton
                  variant="outline"
                  label={
                    showAll ? t('packPreview.showFewer') : t('packPreview.showAll', { count: pack.stickers.length })
                  }
                  onPress={() => setShowAll((all) => !all)}
                  testID="pack-preview-show-all"
                />
              ) : null}
              <View style={styles.shopLink}>
                <ListRow
                  label={t('packPreview.allPacks')}
                  accessibilityHint={t('packPreview.allPacksHint')}
                  onPress={onOpenShop}
                  divider={false}
                  testID="pack-preview-shop"
                />
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {ready ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space.md }]}>
          {pack.owned ? (
            <Text style={[textStyle('bodyMedium', '700'), styles.center, { color: colors.brandText }]}>
              {t('packPreview.owned')}
            </Text>
          ) : pack.free ? (
            <>
              <View style={styles.free} testID="pack-preview-free">
                {price ? (
                  <Text
                    accessibilityLabel={t('packPreview.usually', { price })}
                    style={[textStyle('bodyMedium', '700'), styles.was]}
                    testID="pack-preview-was"
                  >
                    {price}
                  </Text>
                ) : null}
                <Text style={[textStyle('bodyMedium', '800'), { color: colors.brandText }]}>
                  {t('stickerShop.freeForNow')}
                </Text>
              </View>
              <PrimaryButton
                label={buying ? t('packPreview.buying') : t('packPreview.claim', { name: pack.name })}
                onPress={onBuy}
                disabled={buying}
                testID="pack-preview-buy"
              />
              <Text
                style={[textStyle('label', '400'), styles.center, { color: buyFailed ? colors.danger : colors.muted }]}
              >
                {buyFailed ? t('packPreview.buyFailed') : t('packPreview.claimKeep')}
              </Text>
            </>
          ) : canBuy ? (
            <>
              <PrimaryButton
                label={buying ? t('packPreview.buying') : t('packPreview.buy', { name: pack.name, price })}
                onPress={onBuy}
                disabled={buying}
                testID="pack-preview-buy"
              />
              <Text
                style={[textStyle('label', '400'), styles.center, { color: buyFailed ? colors.danger : colors.muted }]}
              >
                {buyFailed ? t('packPreview.buyFailed') : t('packPreview.keep')}
              </Text>
            </>
          ) : (
            <Text style={[textStyle('label', '400'), styles.center]}>{t('packPreview.notForSale')}</Text>
          )}
        </View>
      ) : null}
    </View>
  );
}

function Sample({ sticker, height }: { sticker: { asset: string }; height: number }) {
  const art = stickerArtSize(sticker.asset);
  return (
    <View>
      <StickerImage asset={sticker.asset} width={art ? (height * art.width) / art.height : height} height={height} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  hero: {
    borderBottomLeftRadius: stickerShop.heroRadius,
    borderBottomRightRadius: stickerShop.heroRadius,
    paddingHorizontal: space.xl,
    paddingBottom: space.md,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  stage: { height: stickerShop.heroStageHeight },
  content: { paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.md },
  // Wraps at large text, so the sticker count moves under the name instead of breaking it ("Olivi / a").
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  title: { color: colors.ink, flexShrink: 1 },
  like: { alignSelf: 'flex-start' },
  cloud: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: space.xs,
    rowGap: space.xs,
    marginTop: space.xs,
  },
  shopLink: { marginTop: space.sm, borderTopWidth: 1, borderTopColor: colors.divider },
  footer: { paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, backgroundColor: colors.background },
  free: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: space.sm },
  was: { color: colors.muted, textDecorationLine: 'line-through' },
  message: { gap: space.md, paddingVertical: space.xxl },
  center: { textAlign: 'center', color: colors.muted },
});
