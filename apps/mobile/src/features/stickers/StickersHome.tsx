import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { ScreenToolbar } from '@/components/ScreenToolbar';
import { SegmentedControl } from '@/components/SegmentedControl';
import { colors, space } from '@/theme/tokens';

import { MyStickersPane } from './MyStickersPane';
import type { ShopPack } from './shop';
import { StickerShopPane } from './StickerShopPane';
import type { StickersTab } from './stickersTab';

export type StickersHomeProps = {
  /** From `?tab=`; the switch then follows taps. */
  initialTab: StickersTab;
  insets: EdgeInsets;
  onClose: () => void;
  onOpenPack: (pack: ShopPack) => void;
};

/**
 * The Stickers page (D-61; FR-STK-06, FR-STK-08): one title with a Mine | Shop switch over My stickers and
 * the Sticker shop. Opened from Today's header, your profile, Settings and the editor's shop banner.
 */
export function StickersHome({ initialTab, insets, onClose, onOpenPack }: StickersHomeProps) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<StickersTab>(initialTab);
  // The page draws the top inset; each pane keeps the bottom one for its scroll padding.
  const paneInsets = { ...insets, top: 0 };
  return (
    <View style={styles.screen} testID="stickers-home">
      <ScreenToolbar
        topInset={insets.top}
        back={{
          icon: 'close',
          accessibilityLabel: t('stickersHome.close'),
          onPress: onClose,
          testID: 'stickers-close',
        }}
        title={t('stickersHome.title')}
      />
      <View style={styles.switch}>
        <SegmentedControl
          segments={[
            { key: 'mine', label: t('stickersHome.mine') },
            { key: 'shop', label: t('stickersHome.shop') },
          ]}
          selected={tab}
          onSelect={setTab}
          accessibilityLabel={t('stickersHome.sections')}
          testID="stickers-tabs"
        />
      </View>
      {tab === 'mine' ? (
        <MyStickersPane insets={paneInsets} onShop={() => setTab('shop')} />
      ) : (
        <StickerShopPane insets={paneInsets} onOpenPack={onOpenPack} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  switch: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md },
});
