import type { Metadata } from 'next';
import Link from 'next/link';

import { colors, radius } from '@/theme/tokens';

import { Footer } from '~/components/Footer';
import { Header } from '~/components/Header';
import { column } from '~/components/Page';
import { t } from '~/i18n/t';
import { storeLinks } from '~/lib/env';
import { stopToken } from '~/lib/welcomeStop';

import { stopEmails } from './actions';

// pickld.me/email/stop?t=<token>: the Stop these emails link in every welcome email (0193). Opening it only asks;
// the button stops them, so a mail scanner that follows links changes nothing. Kept on the web, never opened in
// the app (apple-app-site-association).

export const metadata: Metadata = { title: t('emailStop.metaTitle'), robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<{ t?: string; status?: string }> };

const heading = { margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em' } as const;
const body = { margin: 0, fontSize: 15, lineHeight: 1.5, color: colors.inkSoft } as const;

export default async function EmailStopPage({ searchParams }: Props) {
  const { t: raw, status } = await searchParams;
  const token = stopToken(raw);
  const stores = storeLinks();
  const state = status === 'stopped' ? 'stopped' : status === 'invalid' || !token ? 'invalid' : 'ask';

  return (
    <div style={column}>
      <Header getAppUrl={stores.appStore ?? stores.googlePlay} />
      <main style={{ padding: '28px 22px 24px', flex: 1, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h1 style={heading}>{t(`emailStop.${state}.title`)}</h1>
        <p style={body}>{t(`emailStop.${state}.body`)}</p>
        {state === 'ask' ? (
          <form action={stopEmails} style={{ marginTop: 8 }}>
            <input type="hidden" name="t" value={token ?? ''} />
            <button
              type="submit"
              style={{
                height: 54,
                width: '100%',
                border: 0,
                borderRadius: radius.pill,
                background: colors.brand,
                color: colors.surface,
                fontWeight: 800,
                fontSize: 16,
                fontFamily: 'inherit',
                cursor: 'pointer',
              }}
            >
              {t('emailStop.ask.button')}
            </button>
          </form>
        ) : null}
        <p style={{ margin: '4px 0 0', fontSize: 13, color: colors.muted }}>
          {t('emailStop.help')} <a href={`mailto:${t('emailStop.support')}`}>{t('emailStop.support')}</a> ·{' '}
          <Link href="/privacy">{t('legal.privacy')}</Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}
