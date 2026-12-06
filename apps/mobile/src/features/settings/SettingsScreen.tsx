import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMirrorSelfies } from '@/features/capture/cameraPrefs';
import { leftToGive } from '@/features/invite/invites';
import { useInvites } from '@/features/invite/useInvites';
import { phoneTimeZone } from '@/features/jar/useToday';
import { usePendingUploads } from '@/features/pending/usePendingUploads';
import { useBlockedAccounts } from '@/features/safety/block';
import { useCloseFriendIds } from '@/features/settings/closeFriends';
import { appVersion } from '@/lib/appVersion';
import { openLegal } from '@/lib/auth';
import { useAuthStore } from '@/lib/authStore';
import { APP_STORE_REVIEW_URL } from '@/lib/links';
import { resetTo } from '@/lib/navigation';

import { setHideLikeCounts, useHideLikeCounts } from './likeCounts';
import { SettingsView } from './SettingsView';
import { signOutHere } from './signOut';
import { breakEnds, useSettings } from './useSettings';

/** /settings (M4-16): wires Settings to the user's data, the reminder schedule, this phone's camera
 * preference and sign-out. */
export function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const session = useAuthStore((s) => s.session);
  const userId = session?.user.id ?? '';
  const {
    account,
    reminders,
    prefs,
    saveReminder,
    savePref,
    saveBreak,
    saveVisibility,
    saveDiscoverable,
    savePrivate,
    saveShowMemberNumber,
  } = useSettings(userId);
  const hideLikeCounts = useHideLikeCounts();
  const blocked = useBlockedAccounts();
  const closeFriends = useCloseFriendIds();
  const { invites } = useInvites();
  const [mirrorSelfies, setMirrorSelfies] = useMirrorSelfies();
  const pending = usePendingUploads();
  const [saveFailed, setSaveFailed] = useState(false);
  const onSaved = { onError: () => setSaveFailed(true), onSuccess: () => setSaveFailed(false) };

  async function signOut() {
    await signOutHere(queryClient);
    resetTo(router, '/welcome');
  }

  return (
    <SettingsView
      insets={insets}
      account={account.data}
      email={session?.user.email ?? null}
      reminders={reminders.data}
      prefs={prefs.data}
      blockedCount={blocked.rows?.length}
      closeFriendsCount={closeFriends.ids?.length}
      version={appVersion()}
      failed={account.isError || reminders.isError || prefs.isError}
      saveFailed={saveFailed}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
      onRetry={() => {
        void account.refetch();
        void reminders.refetch();
        void prefs.refetch();
      }}
      onEditProfile={() => router.push('/settings/profile')}
      onReminder={(slot, change) => saveReminder.mutate({ slot, ...change }, onSaved)}
      onPref={(key, value) => savePref.mutate({ key, value }, onSaved)}
      hideLikeCounts={hideLikeCounts}
      onHideLikeCounts={(hide) => void setHideLikeCounts(userId, hide).catch(() => {})}
      onBreak={(days) =>
        saveBreak.mutate(days === null ? null : breakEnds(days, new Date(), phoneTimeZone()).toISOString(), onSaved)
      }
      mirrorSelfies={mirrorSelfies}
      onMirrorSelfies={setMirrorSelfies}
      onVisibility={(v) => saveVisibility.mutate(v, onSaved)}
      onDiscoverable={(on) => saveDiscoverable.mutate(on, onSaved)}
      onPrivate={(on) => savePrivate.mutate(on, onSaved)}
      onShowMemberNumber={(on) => saveShowMemberNumber.mutate(on, onSaved)}
      onBlocked={() => router.push('/settings/blocked')}
      onCloseFriends={() => router.push('/settings/close-friends')}
      pendingCount={pending.count}
      onPending={() => router.push('/pending')}
      onMyStickers={() => router.push({ pathname: '/stickers', params: { tab: 'mine' } })}
      onInvite={() => router.push('/invite')}
      invitesLeft={leftToGive(invites)}
      onHowItWorks={() => router.push({ pathname: '/guide', params: { from: 'settings' } })}
      onHelp={() => router.push('/settings/help')}
      onRate={Platform.OS === 'ios' ? () => void Linking.openURL(APP_STORE_REVIEW_URL).catch(() => {}) : undefined}
      onWhatsNew={() => router.push('/whats-new')}
      onLegal={() => openLegal('terms')}
      onSignOut={() => void signOut()}
      onDelete={() => router.push('/settings/delete')}
    />
  );
}
