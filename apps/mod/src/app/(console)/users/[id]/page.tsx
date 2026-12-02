import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { z } from 'zod';

import { colors, radius } from '@/theme/tokens';

import { BarList } from '~/components/BarList';
import { BlurredPhoto } from '~/components/BlurredPhoto';
import { DayBars } from '~/components/DayBars';
import { InviteGraph } from '~/components/InviteGraph';
import { GrantSetForm, InviteFreezeForm } from '~/components/InviteTools';
import { SendUserCodeForm } from '~/components/SendUserCodeForm';
import { SuspendForm } from '~/components/SuspendForm';
import { Tile } from '~/components/Tile';
import { t } from '~/i18n/t';
import { loadUserStats } from '~/lib/analytics';
import { actionLabel, details, when } from '~/lib/audit';
import { type InviteTree, loadInviteTree, TREE_DEPTHS, treeDepth } from '~/lib/inviteGraph';
import { loadUserInviteCode, loadUserInvites, shortDay, type UserInviteCode, type UserInviteInfo } from '~/lib/invites';
import { photoUrls } from '~/lib/photos';
import { dayLabel, monthLabel, reasonLabel } from '~/lib/queue';
import { supabase } from '~/lib/supabase';
import { loadUser, loadUserMoments, type UserDetail } from '~/lib/users';

const card = { background: colors.surface, borderRadius: radius.card, padding: 16 } as const;
const row = { padding: '10px 0', fontSize: 14, borderTop: `1px solid ${colors.divider}` } as const;

function Card({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-label={title} style={{ ...card, display: 'grid', gap: 8, alignContent: 'start' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p style={{ margin: 0, color: colors.muted, fontSize: 14 }}>{children}</p>;
}

function inviterText(by: NonNullable<UserInviteInfo['invited_by']>): ReactNode {
  if (by.inviter) {
    return (
      <Link href={`/users/${by.inviter.id}`} style={{ color: colors.brandLink, fontWeight: 700 }}>
        @{by.inviter.username}
      </Link>
    );
  }
  return t(`users.invites.kind.${by.kind}`, { note: by.note ?? '' });
}

// Their invites (INV-10): who let them in, who they let in, codes used and sets, and the pause switch.
function InvitesCard({ user, invites }: { user: string; invites: UserInviteInfo }) {
  const { invited_by: by, frozen } = invites;
  return (
    <Card
      title={t('users.invites.title')}
      action={
        <a href="#invite-tree" style={{ color: colors.brandLink, fontWeight: 700, fontSize: 14 }}>
          {t('users.tree.see')}
        </a>
      }
    >
      <dl style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '6px 12px', margin: 0, fontSize: 13 }}>
        <dt style={{ color: colors.muted }}>{t('users.invites.invitedBy')}</dt>
        <dd style={{ margin: 0 }}>
          {by ? (
            <>
              {inviterText(by)}
              <span style={{ color: colors.muted }}>
                {' · '}
                {by.code}
                {by.via_link ? ` · ${t('users.invites.viaLink')}` : ''} · {when(by.joined_at)}
              </span>
            </>
          ) : (
            t('users.invites.noInviter')
          )}
        </dd>
        <dt style={{ color: colors.muted }}>{t('users.invites.codes')}</dt>
        <dd style={{ margin: 0 }}>
          {invites.has_codes
            ? t('users.invites.codesLine', {
                used: invites.used,
                codes: invites.codes,
                sets: t('users.invites.sets', { count: invites.sets }),
              })
            : t(invites.unlocked ? 'users.invites.noCodes' : 'users.invites.locked')}
        </dd>
        {invites.link_enabled !== null ? (
          <>
            <dt style={{ color: colors.muted }}>{t('users.invites.link')}</dt>
            <dd style={{ margin: 0 }}>{t(invites.link_enabled ? 'users.invites.linkOn' : 'users.invites.linkOff')}</dd>
          </>
        ) : null}
        {frozen ? (
          <>
            <dt style={{ color: colors.muted }}>{t('users.invites.paused')}</dt>
            <dd style={{ margin: 0, color: colors.likeText }}>
              {when(frozen.at)}
              {frozen.by ? ` · @${frozen.by}` : ` · ${t('users.invites.pausedAuto')}`}
              {frozen.note ? <span style={{ display: 'block', color: colors.inkSoft }}>{frozen.note}</span> : null}
            </dd>
          </>
        ) : null}
      </dl>
      {invites.invitees.length > 0 ? (
        <>
          <h3 style={{ margin: '6px 0 0', fontSize: 13, color: colors.muted }}>
            {t('users.invites.invitees', { count: invites.invitees.length })}
          </h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {invites.invitees.map((p, i) => (
              <li key={p.id ?? `gone-${i}`} style={row}>
                {p.id && p.username ? (
                  <Link href={`/users/${p.id}`} style={{ color: colors.brandLink, fontWeight: 700 }}>
                    @{p.username}
                  </Link>
                ) : (
                  <strong>{t('users.invites.gone')}</strong>
                )}
                <span style={{ color: colors.muted }}>
                  {[
                    '',
                    p.status ? t(`users.invites.status.${p.status}`) : null,
                    p.via_link ? t('users.invites.viaLink') : null,
                    when(p.joined_at),
                  ]
                    .filter((part) => part !== null)
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {invites.has_codes ? <GrantSetForm user={user} /> : null}
      {invites.has_codes ? <InviteFreezeForm user={user} lift={frozen !== null} /> : null}
    </Card>
  );
}

function codeText(code: UserInviteCode): string {
  if (!code.code || !code.invited_at) return t('users.inviteCode.code.none');
  return t(`users.inviteCode.code.${code.code}`, {
    when: when(code.invited_at),
    until: code.expires_at ? shortDay(code.expires_at) : '',
  });
}

// Their invite code (INV-09): for an account waiting to get in, such as one that signed up in the app without a
// code and never joined the waitlist, whether it was emailed a code and a button to email one (0190).
function InviteCodeCard({ user, code }: { user: string; code: UserInviteCode }) {
  return (
    <Card title={t('users.inviteCode.title')}>
      {code.waiting ? (
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>{t('users.inviteCode.waiting')}</p>
      ) : null}
      <dl style={{ display: 'grid', gridTemplateColumns: '90px 1fr', gap: '6px 12px', margin: 0, fontSize: 13 }}>
        <dt style={{ color: colors.muted }}>{t('users.inviteCode.state')}</dt>
        <dd style={{ margin: 0 }}>{codeText(code)}</dd>
        {code.code ? (
          <>
            <dt style={{ color: colors.muted }}>{t('users.inviteCode.source')}</dt>
            <dd style={{ margin: 0 }}>
              {t(code.waitlist ? 'users.inviteCode.fromWaitlist' : 'users.inviteCode.fromPage')}
            </dd>
          </>
        ) : null}
      </dl>
      {code.waiting && !code.has_email ? <Empty>{t('users.inviteCode.noEmail')}</Empty> : null}
      {code.can_send ? <SendUserCodeForm user={user} again={code.code === 'expired'} /> : null}
    </Card>
  );
}

// Their invite tree (console only, rules 9 and 10): everyone above them up to whoever started the chain and
// everyone they brought in, `depth` levels down, as a graph to pan, zoom and click through (0145).
function TreeCard({ tree, username, depth }: { tree: InviteTree; username: string; depth: number }) {
  const me = tree.nodes.find((n) => n.id === tree.focus);
  const above = tree.nodes.filter((n) => n.type === 'person' && (n.level ?? 0) < 0).length;
  const below = tree.nodes.filter((n) => (n.level ?? 0) > 0).length;
  return (
    <div id="invite-tree" style={{ scrollMarginTop: 16 }}>
      <Card
        title={t('users.tree.title')}
        action={
          <Link href="/invite-network" style={{ color: colors.brandLink, fontWeight: 700, fontSize: 14 }}>
            {t('users.tree.network')}
          </Link>
        }
      >
        <p style={{ margin: 0, color: colors.muted, fontSize: 13 }}>{t('users.tree.subtitle')}</p>
        <div
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, justifyContent: 'space-between' }}
        >
          <dl style={{ display: 'flex', gap: 20, margin: 0, fontSize: 13 }}>
            {[
              [t('users.tree.direct'), me?.direct ?? 0],
              [t('users.tree.total'), me?.total ?? 0],
              [t('users.tree.above'), above],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt style={{ color: colors.muted }}>{label}</dt>
                <dd style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{value}</dd>
              </div>
            ))}
          </dl>
          <nav
            aria-label={t('users.tree.depth')}
            style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}
          >
            <span style={{ color: colors.muted, marginRight: 4 }}>{t('users.tree.depth')}</span>
            {TREE_DEPTHS.map((d) => (
              <Link
                key={d}
                href={`/users/${tree.focus}?depth=${d}#invite-tree`}
                scroll={false}
                aria-label={t('users.tree.depthLink', { count: d })}
                aria-current={d === depth ? 'true' : undefined}
                style={{
                  display: 'inline-grid',
                  placeItems: 'center',
                  minWidth: 32,
                  minHeight: 32,
                  borderRadius: radius.pill,
                  fontWeight: 700,
                  textDecoration: 'none',
                  background: d === depth ? colors.brandTint : colors.subtle,
                  color: d === depth ? colors.brandText : colors.ink,
                }}
              >
                {d}
              </Link>
            ))}
          </nav>
        </div>
        {above === 0 && below === 0 && tree.nodes.length <= 1 ? (
          <Empty>{t('users.tree.empty')}</Empty>
        ) : (
          <InviteGraph
            nodes={tree.nodes}
            edges={tree.edges}
            focus={tree.focus}
            layered
            height={480}
            label={t('users.tree.label', { username })}
          />
        )}
        {tree.truncated ? (
          <p style={{ margin: 0, color: colors.muted, fontSize: 12 }}>
            {below >= tree.limit
              ? t('users.tree.truncated', { count: below })
              : t('users.tree.deeper', { depth: tree.depth })}
          </p>
        ) : null}
      </Card>
    </div>
  );
}

function statusText(u: UserDetail): string {
  const s = u.suspension;
  if (!s) return t(`users.status.${u.profile.status}`);
  if (s.kind === 'child_safety') return t('users.status.childSafety');
  return t('users.status.suspendedUntil', { date: s.until ? when(s.until) : '' });
}

// One account (FR-MOD-07): who they are, whether they're suspended and why, their strikes, moments (blurred),
// reports, and every moderation action about them. Suspend and lift go through mod_suspend() and
// mod_lift_suspension() as the moderator (D-132).
export default async function User({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const depth = treeDepth((await searchParams).depth);
  const client = await supabase();
  const [user, moments, usage, invites, inviteCode, tree] = await Promise.all([
    loadUser(client, id),
    loadUserMoments(client, id),
    loadUserStats(client, id),
    loadUserInvites(client, id),
    loadUserInviteCode(client, id),
    loadInviteTree(client, id, depth),
  ]);
  if (!user) notFound();
  const photos = await photoUrls(
    client,
    moments.map((m) => m.id),
  );
  const { profile, suspension, strikes } = user;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <nav style={{ fontSize: 14 }}>
        <Link href="/users" style={{ color: colors.brandLink, fontWeight: 700 }}>
          {t('users.back')}
        </Link>
      </nav>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.52, margin: 0 }}>@{profile.username}</h1>
          <p style={{ color: colors.muted, margin: '4px 0 0', fontSize: 13 }}>
            {t('users.headline', {
              name: profile.display_name,
              month: monthLabel(profile.created_at),
              email: profile.email ?? t('users.noEmail'),
            })}
          </p>
          {profile.bio ? <p style={{ margin: '8px 0 0', fontSize: 14 }}>{profile.bio}</p> : null}
        </div>
        <span
          style={{
            borderRadius: radius.pill,
            padding: '6px 12px',
            fontSize: 13,
            fontWeight: 700,
            whiteSpace: 'nowrap',
            background: suspension ? colors.dangerTint : colors.brandTint,
            color: suspension ? colors.likeText : colors.brandText,
          }}
        >
          {statusText(user)}
        </span>
      </header>

      <dl
        aria-label={t('users.summary')}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, margin: 0 }}
      >
        <Tile
          label={t('users.tiles.moments')}
          value={String(user.moments.total)}
          hint={t('users.tiles.momentsHint', { live: user.moments.live, removed: user.moments.removed })}
        />
        <Tile label={t('users.tiles.strikes')} value={String(strikes.count)} alert={strikes.count >= 3} />
        <Tile label={t('users.tiles.reportsAgainst')} value={String(user.reports_against.length)} />
        <Tile
          label={t('users.tiles.reportsFiled')}
          value={String(user.reports_filed.total)}
          hint={t('users.tiles.week', { count: user.reports_filed.week })}
        />
        <Tile
          label={t('users.tiles.readers')}
          value={String(profile.reader_count)}
          hint={t('users.tiles.authors', { count: profile.author_count })}
        />
        <Tile label={t('users.tiles.jars')} value={String(profile.jar_count)} hint={profile.home_tz ?? undefined} />
      </dl>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 360px', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Card title={t('users.strikes.title')}>
            {strikes.items.length === 0 ? (
              <Empty>{t('users.strikes.empty')}</Empty>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {strikes.items.map((s) => (
                  <li key={s.item_id} style={row}>
                    <strong>{s.guideline ? t(`guideline.${s.guideline}`) : reasonLabel(null)}</strong>
                    <span style={{ color: colors.muted }}>
                      {' · '}
                      {t(`users.strikes.${s.kind}`)} · {t(`users.strikes.source.${s.source}`)} · {when(s.decided_at)}
                      {s.appeal ? ` · ${t(`users.strikes.appeal.${s.appeal}`)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t('users.moments.title')}>
            {moments.length === 0 ? (
              <Empty>{t('users.moments.empty')}</Empty>
            ) : (
              <ul
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: 0,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: 12,
                }}
              >
                {moments.map((m) => {
                  const pair = photos.get(m.id);
                  return (
                    <li key={m.id} style={{ display: 'grid', gap: 4, fontSize: 12 }}>
                      <BlurredPhoto
                        url={pair?.full ?? pair?.thumb ?? null}
                        label={t('detail.photo', { slot: m.slot })}
                        aspect="3 / 4"
                      />
                      <span style={{ fontWeight: 700 }}>
                        #{m.slot} · {dayLabel(m.local_date)}
                      </span>
                      <span style={{ color: colors.muted }}>
                        {t(`users.moments.visibility.${m.visibility}`)} · {t(`users.moments.status.${m.status}`)}
                        {m.hidden ? ` · ${t('users.moments.hidden')}` : ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {usage ? (
            <Card title={t('users.usage.title')}>
              <p style={{ margin: 0, fontSize: 14 }}>
                {t('users.usage.line', {
                  moments: usage.moments,
                  days: usage.active_days,
                  total: usage.moments_all_time,
                })}
                {usage.last_added_at ? (
                  <span style={{ color: colors.muted }}>
                    {' · '}
                    {t('users.usage.last', { date: when(usage.last_added_at) })}
                  </span>
                ) : null}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
                <DayBars
                  title={t('users.usage.perDay')}
                  days={usage.per_day.map((d) => ({ day: d.day, count: d.moments }))}
                />
                <BarList
                  title={t('users.usage.slots')}
                  rows={usage.per_slot.map((r) => ({ label: `#${r.slot}`, value: r.moments }))}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                <div>
                  <h3 style={{ margin: '4px 0', fontSize: 13, color: colors.muted }}>{t('users.usage.stickers')}</h3>
                  {usage.stickers.length === 0 ? (
                    <Empty>{t('users.usage.noStickers')}</Empty>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {usage.stickers.map((s) => (
                        <li key={`${s.pack}/${s.label}`} style={row}>
                          <strong>{s.label}</strong>
                          <span style={{ color: colors.muted }}>
                            {' · '}
                            {s.pack} · {t('users.usage.uses', { count: s.uses })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div>
                  <h3 style={{ margin: '4px 0', fontSize: 13, color: colors.muted }}>{t('users.usage.packs')}</h3>
                  {usage.packs.length === 0 ? (
                    <Empty>{t('users.usage.noPacks')}</Empty>
                  ) : (
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {usage.packs.map((pk) => (
                        <li key={pk.slug} style={row}>
                          <strong>{pk.name}</strong>
                          <span style={{ color: colors.muted }}>
                            {' · '}
                            {t(`users.usage.source.${pk.source}`)} · {when(pk.acquired_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
              <p style={{ margin: 0, color: colors.muted, fontSize: 12 }}>{t('users.usage.note')}</p>
            </Card>
          ) : null}

          <Card title={t('users.reports.title')}>
            {user.reports_against.length === 0 ? (
              <Empty>{t('users.reports.empty')}</Empty>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {user.reports_against.map((r) => (
                  <li key={r.id} style={row}>
                    <strong>{reasonLabel(r.reason)}</strong>
                    <span style={{ color: colors.muted }}>
                      {' · '}
                      {t('users.reports.line', {
                        target: r.target,
                        reporter: r.reporter ?? t('queue.noUser'),
                        date: when(r.created_at),
                      })}
                    </span>
                    {r.note ? <span style={{ display: 'block', color: colors.inkSoft }}>“{r.note}”</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title={t('users.history.title')}
            action={
              <Link
                href={`/audit?user=${profile.id}`}
                style={{ color: colors.brandLink, fontWeight: 700, fontSize: 14 }}
              >
                {t('users.history.audit')}
              </Link>
            }
          >
            {user.history.length === 0 ? (
              <Empty>{t('users.history.empty')}</Empty>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {user.history.map((h) => (
                  <li key={h.id} style={row}>
                    <strong>{actionLabel(h.action)}</strong>
                    <span style={{ color: colors.muted }}>
                      {' · '}
                      {h.actor ? `@${h.actor}` : t('audit.system')} · {when(h.created_at)}
                      {h.target && h.target !== 'profile' ? ` · ${h.target}` : ''}
                    </span>
                    {details(h) ? <span style={{ display: 'block', color: colors.muted }}>{details(h)}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <Card title={t('users.suspension.title')}>
            {suspension ? (
              <dl
                style={{ display: 'grid', gridTemplateColumns: '70px 1fr', gap: '6px 12px', margin: 0, fontSize: 13 }}
              >
                <dt style={{ color: colors.muted }}>{t('users.suspension.kind')}</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{t(`users.suspension.kinds.${suspension.kind}`)}</dd>
                <dt style={{ color: colors.muted }}>{t('users.suspension.until')}</dt>
                <dd style={{ margin: 0 }}>{suspension.until ? when(suspension.until) : t('users.suspension.noEnd')}</dd>
                {suspension.by ? (
                  <>
                    <dt style={{ color: colors.muted }}>{t('users.suspension.by')}</dt>
                    <dd style={{ margin: 0 }}>@{suspension.by}</dd>
                  </>
                ) : null}
                {suspension.note ? (
                  <>
                    <dt style={{ color: colors.muted }}>{t('users.suspension.note')}</dt>
                    <dd style={{ margin: 0 }}>{suspension.note}</dd>
                  </>
                ) : null}
              </dl>
            ) : (
              <Empty>{t('users.suspension.none')}</Empty>
            )}
            {user.can_suspend ? (
              <>
                <p style={{ margin: '4px 0 0', color: colors.muted, fontSize: 13 }}>{t('users.suspend.hint')}</p>
                <SuspendForm user={profile.id} lift={false} />
              </>
            ) : null}
            {user.can_lift ? (
              <>
                <p style={{ margin: '4px 0 0', color: colors.muted, fontSize: 13 }}>{t('users.lift.hint')}</p>
                <SuspendForm user={profile.id} lift />
              </>
            ) : null}
            {suspension?.kind === 'child_safety' ? <Empty>{t('users.suspension.childSafetyHint')}</Empty> : null}
          </Card>
          {inviteCode && (inviteCode.waiting || inviteCode.code) ? (
            <InviteCodeCard user={profile.id} code={inviteCode} />
          ) : null}
          {invites ? <InvitesCard user={profile.id} invites={invites} /> : null}
        </div>
      </div>

      {tree ? <TreeCard tree={tree} username={profile.username} depth={depth} /> : null}
    </div>
  );
}
