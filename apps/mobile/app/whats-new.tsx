import Constants from 'expo-constants';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';

import { releases } from '@/features/changelog/releases';
import { releasesUpTo } from '@/features/changelog/whatsNew';
import { WhatsNewView } from '@/features/changelog/WhatsNewView';
import { mailtoUrl } from '@/features/settings/helpModel';
import { appVersion } from '@/lib/appVersion';

const fromSchema = z.enum(['update', 'settings']).catch('settings');

// What's new: once by itself after an update (a sheet with only that update's notes, from=update), or from
// Settings (every update this build knows, newest first).
export default function WhatsNewRoute() {
  const router = useRouter();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const from = fromSchema.parse(useLocalSearchParams<{ from?: string }>().from);
  const installed = Constants.expoConfig?.version ?? '';
  const known = releasesUpTo(releases, installed);
  const sheet = from === 'update' && Platform.OS === 'ios';
  return (
    <WhatsNewView
      // An iOS sheet starts below the status bar.
      insets={sheet ? { ...insets, top: 0 } : insets}
      mode={from}
      releases={from === 'update' ? known.slice(0, 1) : known}
      installed={installed}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/today'))}
      onEmail={() =>
        void Linking.openURL(
          mailtoUrl(
            t('help.mail.feedbackSubject'),
            t('help.mail.body', { version: appVersion(), platform: Platform.OS, os: String(Platform.Version) }),
          ),
        ).catch(() => undefined)
      }
    />
  );
}
