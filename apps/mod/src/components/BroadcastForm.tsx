'use client';

import { useActionState, useState } from 'react';

import { sendBroadcast } from '~/app/(console)/broadcast/actions';
import { t } from '~/i18n/t';
import { AUDIENCES, type Audience, type Channel, LIMITS, type SendResult } from '~/lib/broadcasts';

import { Field, FormNote } from './Field';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect, NativeSelectOption } from './ui/native-select';
import { Textarea } from './ui/textarea';

function resultNote(state: SendResult, channel: Channel, audience: Audience) {
  if (state.result === 'sent') {
    if (channel === 'push') {
      return (
        <FormNote tone="ok">
          {audience === 'me' ? t('broadcast.results.queuedTest') : t('broadcast.results.queued', { count: state.left })}
        </FormNote>
      );
    }
    return (
      <FormNote tone="ok">
        {t('broadcast.results.sent', { count: state.sent })}
        {state.left > 0 ? ` ${t('broadcast.results.left', { count: state.left })}` : ''}
      </FormNote>
    );
  }
  if (state.result === 'send_failed') {
    return <FormNote tone="error">{t('broadcast.results.send_failed', { count: state.sent })}</FormNote>;
  }
  return <FormNote tone="error">{t(`broadcast.results.${state.result}`)}</FormNote>;
}

/**
 * Write an email or a push (0189) with a live preview. A test to yourself sends at once; any other audience needs
 * the confirm box, which names how many people it reaches. Only founders can send.
 */
export function BroadcastForm({ channel, counts }: { channel: Channel; counts: Record<Audience, number> }) {
  const [state, action, pending] = useActionState<SendResult | null, FormData>(sendBroadcast, null);
  const [audience, setAudience] = useState<Audience>('me');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const limits = LIMITS[channel];
  const count = counts[audience];
  const key = `broadcast.${channel}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(260px,360px)] gap-4">
      <form action={action} className="grid content-start gap-3">
        <input type="hidden" name="channel" value={channel} />
        <Field label={t('broadcast.audience')}>
          <NativeSelect
            name="audience"
            value={audience}
            onChange={(e) => setAudience(e.target.value as Audience)}
            wrapperClassName="w-full"
          >
            {AUDIENCES[channel].map((a) => (
              <NativeSelectOption key={a} value={a}>
                {t(`broadcast.audiences.${channel}.${a}`, { count: counts[a] })}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t(`${key}.subject`)} hint={t('broadcast.counter', { used: subject.length, max: limits.subject })}>
          <Input
            name="subject"
            required
            maxLength={limits.subject}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t(`${key}.subjectPlaceholder`)}
          />
        </Field>
        <Field label={t(`${key}.message`)} hint={t('broadcast.counter', { used: body.length, max: limits.body })}>
          <Textarea
            name="body"
            required
            maxLength={limits.body}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={t(`${key}.bodyPlaceholder`)}
            className={channel === 'email' ? 'min-h-40' : 'min-h-20'}
          />
        </Field>
        {audience === 'me' ? null : (
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="confirm" required className="size-5 accent-primary" />
            {t(`${key}.confirm`, { count })}
          </label>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending || (audience !== 'me' && count === 0)}>
            {pending ? t('broadcast.sending') : audience === 'me' ? t('broadcast.test') : t(`${key}.button`, { count })}
          </Button>
          <span className="text-xs text-muted-foreground">{t(`${key}.note`)}</span>
        </div>
        {state ? resultNote(state, channel, audience) : null}
      </form>

      <section aria-label={t('broadcast.preview')} className="grid content-start gap-2">
        <h3 className="m-0 text-xs font-bold text-muted-foreground">{t('broadcast.preview')}</h3>
        {channel === 'email' ? (
          <div className="rounded-card bg-muted p-4">
            <p className="m-0 mb-3 text-center text-xl font-extrabold tracking-[-0.03em] text-primary">
              {t('broadcast.brand')}
            </p>
            <div className="rounded-card bg-card p-5 shadow-xs">
              <p className="m-0 mb-2 text-lg leading-tight font-extrabold [overflow-wrap:anywhere]">
                {subject || t('broadcast.email.subjectPlaceholder')}
              </p>
              {(body || t('broadcast.email.bodyPlaceholder'))
                .trim()
                .split(/\n\s*\n/)
                .map((p, i) => (
                  <p
                    key={i}
                    className="m-0 mb-2.5 text-sm whitespace-pre-line text-muted-foreground [overflow-wrap:anywhere]"
                  >
                    {p.trim()}
                  </p>
                ))}
            </div>
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">
              {t(`broadcast.email.footer.${audience}`)}
            </p>
          </div>
        ) : (
          <div className="rounded-card bg-muted p-4">
            <div className="flex gap-3 rounded-tile bg-card p-3 shadow-xs">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-sm font-extrabold text-primary-foreground"
              >
                {t('broadcast.push.icon')}
              </span>
              <div className="min-w-0 text-sm">
                <p className="m-0 flex justify-between gap-2 text-xs text-muted-foreground">
                  <span className="font-semibold">{t('broadcast.brand')}</span>
                  <span>{t('broadcast.push.now')}</span>
                </p>
                <p className="m-0 font-bold [overflow-wrap:anywhere]">
                  {subject || t('broadcast.push.subjectPlaceholder')}
                </p>
                <p className="m-0 [overflow-wrap:anywhere]">{body || t('broadcast.push.bodyPlaceholder')}</p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
