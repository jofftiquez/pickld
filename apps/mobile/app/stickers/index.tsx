import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StickersHome } from '@/features/stickers/StickersHome';
import { stickersTabFrom } from '@/features/stickers/stickersTab';

// /stickers (QA item 20, D-61; FR-STK-06, FR-STK-08): the Stickers page, Mine | Shop. `?tab=shop` opens Shop;
// a missing or unknown tab opens Mine, except under a pack. Opened from Today's header, your profile, Settings
// and the editor.
export default function StickersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  // Opened as the anchor under a pack (from Today or the editor, stickers/_layout), it has no ?tab= and opens on
  // Shop, so back from the pack lands among the packs.
  const underPack =
    useNavigation()
      .getState()
      ?.routes.some((route) => route.name === 'pack/[slug]') ?? false;
  return (
    <StickersHome
      initialTab={params.tab === undefined && underPack ? 'shop' : stickersTabFrom(params)}
      insets={insets}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
      onOpenPack={(pack) => router.push({ pathname: '/stickers/pack/[slug]', params: { slug: pack.slug } })}
    />
  );
}
