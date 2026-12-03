import { colors, radius } from '@/theme/tokens';

import { BroadcastForm } from '~/components/BroadcastForm';
import { Card } from '~/components/Card';
import { ContinueBroadcastForm } from '~/components/ContinueBroadcastForm';
import { PageHeader } from '~/components/PageHeader';
import { WelcomeEmails } from '~/components/WelcomeEmails';
import { Table } from '~/components/Table';
import { t } from '~/i18n/t';
import { when } from '~/lib/audit';
import { type Broadcast, loadAudiences, loadBroadcasts } from '~/lib/broadcasts';
import { supabase } from '~/lib/supabase';
import { loadWelcomeEmails } from '~/lib/welcomeEmails';

const panel = { background: colors.surface, borderRadius: radius.card, padding: 16 } as const;

function progress(b: Broadcast): string {
  const parts = [t('broadcast.list.sent', { sent: b.sent, total: b.total })];
  if (b.waiting > 0) parts.push(t(`broadcast.list.waiting.${b.channel}`, { count: b.waiting }));
  if (b.skipped > 0) parts.push(t('broadcast.list.skipped', { count: b.skipped }));
  return parts.join(' · ');
}

// Broadcasts (0189): founders email members, the waitlist or themselves, and push a short notice such as "update
// the app" to members or themselves. Every moderator sees the page and the list; Postgres and fn:broadcast let only
// founders send. Each send writes an audit row with its counts. Welcome emails (0193) are switched and tested here too.
export default async function BroadcastPage() {
  const client = await supabase();
  const [audiences, broadcasts, welcome] = await Promise.all([
    loadAudiences(client),
    loadBroadcasts(client),
    loadWelcomeEmails(client),
  ]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader title={t('broadcast.title')} subtitle={t('broadcast.subtitle')} />

      <section aria-label={t('broadcast.push.title')} style={{ ...panel, display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('broadcast.push.title')}</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13, maxWidth: 720 }}>{t('broadcast.push.body')}</p>
        <BroadcastForm channel="push" counts={{ members: audiences.push_members, waitlist: 0, me: 1 }} />
      </section>

      <section aria-label={t('broadcast.email.title')} style={{ ...panel, display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('broadcast.email.title')}</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13, maxWidth: 720 }}>{t('broadcast.email.body')}</p>
        <BroadcastForm
          channel="email"
          counts={{ members: audiences.email_members, waitlist: audiences.email_waitlist, me: 1 }}
        />
      </section>

      <section aria-label={t('welcome.title')} style={{ ...panel, display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('welcome.title')}</h2>
        <p style={{ margin: 0, color: colors.muted, fontSize: 13, maxWidth: 720 }}>{t('welcome.body')}</p>
        <WelcomeEmails status={welcome} when={welcome.from ? when(welcome.from) : null} />
      </section>

      <section style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{t('broadcast.list.title')}</h2>
        <Card label={t('broadcast.list.title')}>
          <Table
            columns={[
              { key: 'subject', label: t('broadcast.list.columns.subject') },
              { key: 'channel', label: t('broadcast.list.columns.channel'), width: 160 },
              { key: 'progress', label: t('broadcast.list.columns.progress'), width: 260 },
              { key: 'when', label: t('broadcast.list.columns.when'), width: 170 },
              { key: 'action', label: '', width: 130 },
            ]}
            empty={t('broadcast.list.empty')}
            rows={broadcasts.map((b) => ({
              key: b.id,
              cells: [
                <span key="subject" style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {b.subject}
                </span>,
                t(`broadcast.list.channel.${b.channel}`, { audience: t(`broadcast.list.audience.${b.audience}`) }),
                <span key="progress" style={{ color: colors.muted }}>
                  {progress(b)}
                </span>,
                <span key="when" style={{ color: colors.muted }}>
                  {b.author ? t('broadcast.list.by', { when: when(b.created_at), who: b.author }) : when(b.created_at)}
                </span>,
                b.channel === 'email' && b.waiting > 0 ? (
                  <ContinueBroadcastForm key="action" id={b.id} left={b.waiting} />
                ) : (
                  ''
                ),
              ],
            }))}
          />
        </Card>
      </section>
    </div>
  );
}
