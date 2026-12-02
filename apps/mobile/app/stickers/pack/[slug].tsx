import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PackPreviewView } from '@/features/stickers/PackPreviewView';
import { buildPacks } from '@/features/stickers/shop';
import { useBuyPack, useClaimPack } from '@/features/stickers/usePackPreview';
import { usePackThumbs } from '@/features/stickers/usePackThumbs';
import { usePrices, useShopRows } from '@/features/stickers/useShop';
import { WEB_BASE_URL } from '@/lib/links';

// /stickers/pack/[slug] (M6-02, M6-03; FR-STK-07): Pack preview, from a locked tab in the Stickers tool or the shop.
export default function PackPreviewScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const rows = useShopRows();
  const buy = useBuyPack();
  const claim = useClaimPack();
  const thumbs = usePackThumbs();
  const pack = useMemo(
    () =>
      rows.data
        ? (buildPacks(rows.data.packs, rows.data.stickers, new Date(), rows.data.packsFree).find(
            (p) => p.slug === slug,
          ) ?? null)
        : undefined,
    [rows.data, slug],
  );
  const prices = usePrices(pack?.productId ? [pack.productId] : []);
  return (
    <PackPreviewView
      pack={pack}
      failed={rows.isError}
      price={pack?.productId ? prices.get(pack.productId) : undefined}
      buying={buy.isPending || claim.isPending}
      buyFailed={buy.isError || claim.isError}
      thumbs={pack ? thumbs.thumbs?.get(pack.id) : undefined}
      onThumb={() => {
        if (pack) thumbs.toggle(pack.id);
      }}
      insets={insets}
      // Back to the shop: the page under this one in the Stickers stack (stickers/_layout), or the shop in its place
      // when the pack is the first page there (a link opened while the app was running).
      onBack={() =>
        (navigation.getState()?.index ?? 0) > 0
          ? router.back()
          : router.replace({ pathname: '/stickers', params: { tab: 'shop' } })
      }
      onRetry={() => void rows.refetch()}
      onBuy={() => {
        if (pack?.free) claim.mutate(pack.id);
        else if (pack?.productId) buy.mutate(pack.productId);
      }}
      onShare={() => {
        if (pack) void Share.share({ message: t('packPreview.shareMessage', { name: pack.name, url: WEB_BASE_URL }) });
      }}
    />
  );
}
