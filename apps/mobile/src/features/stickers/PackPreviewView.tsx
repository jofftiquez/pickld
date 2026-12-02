import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { PillButton } from '@/components/PillButton';
import { RoundIconButton } from '@/components/RoundIconButton';
import { SecondaryButton } from '@/components/SecondaryButton';
import { hitSlopFor } from '@/lib/hitSlop';
import { stickerArtSize } from '@/features/edit/stickers/remoteStickerArt';
import { StickerImage } from '@/features/edit/stickers/StickerImage';
import { LikeButton } from '@/features/jar/LikeButton';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, sizes, space, stickerShop, stickerTool } from '@/theme/tokens';

import { COVER_LAYOUTS, PackArt } from './PackArt';
import { PackGetButton } from './PackGetButton';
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
}: PackPreviewViewProps) {
  const { t } = useTranslation();
  const ready = pack !== undefined && pack !== null;
  const tint = ready ? (stickerTool.packTint[pack.slug] ?? stickerTool.packTintDefault) : colors.background;
  const [showAll, setShowAll] = useState(false);
  // The stickers sit in equal columns across the page; the width fits wide art into its column.
  const [cloudWidth, setCloudWidth] = useState(0);
  const columns = showAll ? stickerShop.browseColumns : stickerShop.cloudColumns;
  const sampleHeight = showAll ? stickerShop.browseSampleHeight : stickerShop.cloudSampleHeight;
  const shown = ready ? (showAll ? pack.stickers : pack.stickers.slice(0, PREVIEW_STICKERS)) : [];
  const more = ready ? pack.stickers.length - PREVIEW_STICKERS : 0;
  const seeAllLabel = ready
    ? showAll
      ? t('packPreview.showFewer')
      : t('packPreview.showAll', { count: pack.stickers.length })
    : '';

  return (
    <View style={styles.screen} testID="pack-preview">
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
        <View style={[styles.hero, { backgroundColor: tint, paddingTop: insets.top + sizes.headerTop }]}>
          <View style={styles.header}>
            <PillButton
              variant="subtle"
              icon="back"
              label={t('packPreview.shop')}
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
                <View style={styles.title}>
                  <Text
                    maxFontSizeMultiplier={maxTextScale.title}
                    accessibilityRole="header"
                    style={[textStyle('screenTitle'), { color: colors.ink }]}
                  >
                    {pack.name}
                  </Text>
                  <Text style={[textStyle('bodyMedium', '700'), { color: colors.muted }]}>
                    {t('stickerShop.count', { count: pack.stickerCount })}
                  </Text>
                </View>
                <PackGetButton pack={pack} price={price} buying={buying} onBuy={onBuy} />
              </View>
              {buyFailed ? (
                <Text style={[textStyle('label', '400'), { color: colors.danger }]}>{t('packPreview.buyFailed')}</Text>
              ) : null}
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
              <View>
                <View
                  style={styles.cloud}
                  onLayout={(e) => setCloudWidth(e.nativeEvent.layout.width)}
                  accessibilityLabel={pack.labels.join(', ')}
                  accessible
                  testID="pack-preview-stickers"
                >
                  {shown.map((sticker) => (
                    <Sample
                      key={sticker.asset}
                      sticker={sticker}
                      height={sampleHeight}
                      columns={columns}
                      maxWidth={cloudWidth > 0 ? cloudWidth / columns - space.xs : undefined}
                    />
                  ))}
                </View>
                {more > 0 && !showAll ? (
                  // The last row fades into the page, so the cloud reads as cut off with more below.
                  <LinearGradient
                    colors={[colors.backgroundClear, colors.background]}
                    pointerEvents="none"
                    style={styles.fade}
                    testID="pack-preview-fade"
                  />
                ) : null}
              </View>
              {more > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={seeAllLabel}
                  onPress={() => setShowAll((all) => !all)}
                  hitSlop={hitSlopFor(undefined, stickerShop.seeAllHeight)}
                  style={styles.seeAll}
                  testID="pack-preview-show-all"
                >
                  <Text style={[textStyle('bodyMedium', '700'), { color: colors.brandText }]}>{seeAllLabel}</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** One sticker centered in its column; art wider than the column shrinks to fit it. */
function Sample({
  sticker,
  height,
  columns,
  maxWidth,
}: {
  sticker: { asset: string };
  height: number;
  columns: number;
  maxWidth: number | undefined;
}) {
  const art = stickerArtSize(sticker.asset);
  const width = art ? (height * art.width) / art.height : height;
  const scale = maxWidth !== undefined && width > maxWidth ? maxWidth / width : 1;
  return (
    <View style={[styles.cell, { width: `${100 / columns}%`, height }]}>
      <StickerImage asset={sticker.asset} width={width * scale} height={height * scale} />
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
  // Wraps at large text, so Get moves under the name instead of breaking it ("Olivi / a").
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    columnGap: space.md,
    rowGap: space.sm,
  },
  title: { flexShrink: 1 },
  like: { alignSelf: 'flex-start' },
  cloud: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm, marginTop: space.xs },
  cell: { alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: stickerShop.cloudFadeHeight },
  seeAll: { alignSelf: 'center', minHeight: stickerShop.seeAllHeight, justifyContent: 'center' },
  message: { gap: space.md, paddingVertical: space.xxl },
  center: { textAlign: 'center', color: colors.muted },
});
