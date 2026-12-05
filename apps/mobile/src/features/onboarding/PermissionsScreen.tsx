import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { registerPushToken } from '@/features/reminders/pushToken';
import { fetchReminderSettings, reminderQueryKeys } from '@/features/reminders/useReminderSync';
import { track } from '@/lib/analytics';
import { useAuthStore } from '@/lib/authStore';
import { formatTime } from '@/lib/format';
import { resetTo } from '@/lib/navigation';

import {
  expoPermissionApi,
  PERMISSIONS,
  type PermissionApi,
  type PermissionKind,
  type PermissionState,
} from './permissions';
import { PermissionsView } from './PermissionsView';
import { nextSetupRoute, saveSetupStep } from './setupFlow';

/** A wall-clock time in the phone's locale, e.g. "8:30 AM". */
const clock = (minutes: number) => formatTime(new Date(Date.UTC(2000, 0, 1, 0, minutes)), 'UTC');

/**
 * Permissions: reads each state on open without asking. Continue, the only way forward, always goes on to
 * the system prompts, one after another for each permission not yet decided, then moves on whatever the
 * answers (App Review 5.1.1(iv): no Allow or Not now on a message before the prompt). A permission turned
 * off for good gets a Settings link instead. Allowing notifications saves the push token; Today schedules
 * the reminders on its next open.
 */
export function PermissionsScreen({ api = expoPermissionApi }: { api?: PermissionApi }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const userId = useAuthStore((s) => s.session?.user.id);
  const [states, setStates] = useState<Record<PermissionKind, PermissionState | null>>({
    camera: null,
    photos: null,
    notifications: null,
  });
  const settings = useQuery({
    queryKey: reminderQueryKeys.settings(userId ?? ''),
    queryFn: () => fetchReminderSettings(userId ?? ''),
    enabled: !!userId,
  });
  const times = (settings.data ?? [])
    .filter((s) => s.enabled)
    .sort((a, b) => a.minutes - b.minutes)
    .map((s) => clock(s.minutes));

  useEffect(() => {
    let alive = true;
    for (const kind of PERMISSIONS) {
      void api.read(kind).then(
        (state) => alive && setStates((s) => ({ ...s, [kind]: state })),
        () => alive && setStates((s) => ({ ...s, [kind]: 'ask' })),
      );
    }
    return () => {
      alive = false;
    };
  }, [api]);

  const [asking, setAsking] = useState(false);

  const onContinue = async () => {
    if (!userId || asking) return;
    setAsking(true);
    try {
      // One prompt at a time, in the cards' order; a state still being read is asked too (the system skips
      // the prompt for one already decided).
      for (const kind of PERMISSIONS) {
        if (states[kind] === 'granted' || states[kind] === 'blocked') continue;
        const state = await api.request(kind).catch((): PermissionState => 'ask');
        setStates((s) => ({ ...s, [kind]: state }));
        if (kind === 'notifications') {
          track('notification_opt_in', { granted: state === 'granted' });
          if (state === 'granted') void registerPushToken(userId).catch(() => undefined);
        }
      }
      track('signup_step_completed', { step: 'permissions' });
      const next = nextSetupRoute('/setup/permissions');
      await saveSetupStep(userId, next);
      if (next) router.push(next);
      else resetTo(router, '/');
    } finally {
      setAsking(false);
    }
  };

  return (
    <PermissionsView
      insets={insets}
      states={states}
      times={times}
      asking={asking}
      onContinue={() => void onContinue()}
      onOpenSettings={() => void Linking.openSettings()}
      onBack={router.canGoBack() ? () => router.back() : undefined}
    />
  );
}
