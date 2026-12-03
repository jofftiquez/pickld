import '../global.css';
import '@/i18n';

import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useState } from 'react';
import { LogBox } from 'react-native';

import { SplashOverlay } from '@/components/SplashOverlay';
import { ToastHost } from '@/components/ToastHost';
import { useWhatsNewOnce } from '@/features/changelog/useWhatsNewOnce';
import { usePushTaps } from '@/features/notifications/usePushTaps';
import { startAuth } from '@/lib/authBootstrap';
import { useAuthStore } from '@/lib/authStore';
import { configurePhotoCache } from '@/lib/image/photoCache';
import { createQueryClient, persistOptions } from '@/lib/queryClient';
import { deviceNetwork } from '@/lib/network';
import { startUploadRunner } from '@/lib/queue/runner';
import { getSupabase } from '@/lib/supabase';
import { startTelemetry } from '@/lib/telemetry';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { fontFiles } from '@/theme/fonts';

void SplashScreen.preventAutoHideAsync();
// The dev warning toast only says "Open debugger to view warnings" and covers the bottom of the screen
// (and every screenshot). Warnings still print in Metro and the debugger; crash screens still show.
LogBox.ignoreAllLogs();
// Reminders and pushes that arrive while Pickld is open still show as a banner, quietly (FR-NOT-01).
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export default function RootLayout() {
  const [loaded] = useFonts(fontFiles);
  const [splashVisible, setSplashVisible] = useState(true);
  const hideSplash = useCallback(() => setSplashVisible(false), []);
  // The native launch screen hides once the splash overlay (mounted after the fonts load) is on screen
  // behind it, not as soon as the fonts load: hiding it earlier showed a blank frame between the two.
  const hideNativeSplash = useCallback(() => SplashScreen.hideAsync(), []);
  const [queryClient] = useState(createQueryClient);
  const reduceMotion = useReduceMotion();
  const signedIn = useAuthStore((s) => s.status === 'signedIn');
  // The splash's jar fills until the stored session is read: the first screen can't be chosen before then.
  const authReady = useAuthStore((s) => s.status !== 'loading');

  useEffect(() => startTelemetry(), []);
  useEffect(() => configurePhotoCache(), []);
  useEffect(() => startAuth(getSupabase), []);
  useEffect(() => startUploadRunner(getSupabase, { network: deviceNetwork }), []);
  // After the stack has mounted (fonts loaded) and only signed in.
  usePushTaps(loaded && signedIn);
  // Once after an update, when the splash has gone.
  useWhatsNewOnce(loaded && signedIn && !splashVisible);

  if (!loaded) return null;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Signed-out screens. Signing in drops them from the history, so a back swipe can't return to them. */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="intro/[step]" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="check-email" />
        </Stack.Protected>
        {/* The camera covers the tabs; Reduce Motion swaps the slide for no animation (rule 11). */}
        <Stack.Screen
          name="camera"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'slide_from_bottom' }}
        />
        {/* Photos' Share → Pickld (FR-CAP-02) opens over whatever was on screen, like the camera. */}
        <Stack.Screen
          name="shared-photo"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'fade' }}
        />
        <Stack.Screen
          name="crop"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'fade' }}
        />
        <Stack.Screen
          name="edit/[momentId]"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'fade' }}
        />
        <Stack.Screen name="moment/[id]" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        {/* From a tile the preview fades in (and grows a little, in the screen); a fade stays with Reduce Motion (D-77). */}
        <Stack.Screen name="moment/preview" options={{ animation: 'fade' }} />
        <Stack.Screen name="jar/[id]" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="u/[username]/index" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="u/[username]/readers" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="settings/profile" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="settings/blocked" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="settings/close-friends" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="invite" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        {/* How Pickld works (FR-ONB-10) opens over the screen it came from. */}
        <Stack.Screen
          name="guide"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'slide_from_bottom' }}
        />
        {/* What's new: a sheet when it opens by itself after an update (swiped down, it's closed), pushed from Settings. */}
        <Stack.Screen
          name="whats-new"
          options={({ route }) =>
            (route.params as { from?: string } | undefined)?.from === 'update'
              ? { presentation: 'modal', animation: reduceMotion ? 'none' : 'default' }
              : { animation: reduceMotion ? 'none' : 'default' }
          }
        />
        {/* A sheet over the moment it is about (the moment viewer): swiped down, the moment is still there. */}
        <Stack.Screen
          name="comments/[jarId]"
          options={{ presentation: 'modal', animation: reduceMotion ? 'none' : 'default' }}
        />
        <Stack.Screen name="notifications" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="my-days" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        {/* Opened by stepping from Today (‹ or a swipe), the day page fades in instead of sliding against the swipe. */}
        <Stack.Screen
          name="day/[date]"
          options={({ route }) => ({
            animation: reduceMotion
              ? 'none'
              : (route.params as { via?: string } | undefined)?.via === 'step'
                ? 'fade'
                : 'default',
          })}
        />
        <Stack.Screen name="pending" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        <Stack.Screen name="unpublished" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        {/* The Stickers page also opens over the editor (a full-screen modal), so it presents as a modal too; its
            packs push inside it (stickers/_layout). */}
        <Stack.Screen
          name="stickers"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'slide_from_bottom' }}
        />
        {/* Invites (INV-06): Scan QR opens from Sign up and Waiting; a pickld.me/i/… link passes through /i/[token]. */}
        <Stack.Screen
          name="scan"
          options={{ presentation: 'fullScreenModal', animation: reduceMotion ? 'none' : 'slide_from_bottom' }}
        />
        <Stack.Screen name="i/[token]" options={{ animation: 'none' }} />
        <Stack.Screen name="waiting" options={{ animation: 'none', gestureEnabled: false }} />
        <Stack.Screen name="publish" options={{ animation: reduceMotion ? 'none' : 'default' }} />
        {/* Celebrations fade in; Reduce Motion keeps the fade and drops the confetti (NFR-A11Y-02). */}
        <Stack.Screen name="full-jar" options={{ presentation: 'transparentModal', animation: 'fade' }} />
        <Stack.Screen name="sticker-unlocked" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
      </Stack>
      <ToastHost />
      {splashVisible ? <SplashOverlay ready={authReady} onShown={hideNativeSplash} onHidden={hideSplash} /> : null}
    </PersistQueryClientProvider>
  );
}
