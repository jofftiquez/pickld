import type { Metadata } from 'next';

import { colors } from '@/theme/tokens';

import { Page } from '~/components/Page';
import { t } from '~/i18n/t';

// pickld.me/day/today, the button in the welcome emails (0192). With the app installed the universal link opens
// Today; opened anywhere else (such as email on a computer), this asks to open it on the phone.

export const metadata: Metadata = { title: t('openApp.metaTitle'), robots: { index: false, follow: false } };

export default function DayLinkPage() {
  return (
    <Page appUrl="pickld://">
      <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{t('openApp.title')}</h1>
      <p style={{ margin: 0, fontSize: 14, color: colors.inkSoft }}>{t('openApp.body')}</p>
    </Page>
  );
}
