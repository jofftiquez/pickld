import { Stack } from 'expo-router';

import { useReduceMotion } from '@/lib/useReduceMotion';

// The Stickers page opens as one full-screen modal (it also opens over the editor), with its own stack: a pack
// pushes onto the shop like any page, so a back swipe returns to the shop. A pack opened from elsewhere (Today's
// pack tile, a locked tab in the editor, a link) has the shop under it as the anchor, so back still lands there.
export const unstable_settings = { initialRouteName: 'index' };

export default function StickersLayout() {
  const reduceMotion = useReduceMotion();
  return <Stack screenOptions={{ headerShown: false, animation: reduceMotion ? 'none' : 'default' }} />;
}
