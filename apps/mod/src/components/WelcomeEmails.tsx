'use client';

import { useActionState } from 'react';

import { setWelcomeEmails, testWelcomeEmails } from '~/app/(console)/broadcast/welcomeActions';
import { t } from '~/i18n/t';
import { WELCOME_STEPS, type WelcomeResult, type WelcomeStatus } from '~/lib/welcomeEmails';

import { FormNote } from './Field';
import { Button } from './ui/button';

function note(state: WelcomeResult) {
  if (state.result === 'test_sent')
    return <FormNote tone="ok">{t('welcome.results.test_sent', { count: state.sent })}</FormNote>;
  if (state.result === 'on' || state.result === 'off')
    return <FormNote tone="ok">{t(`welcome.results.${state.result}`)}</FormNote>;
  return <FormNote tone="error">{t(`welcome.results.${state.result}`)}</FormNote>;
}

/**
 * Welcome emails (0192): on or off, a test of every email to yourself, and what each step did. Every moderator
 * sees it; Postgres and fn:welcome-email let only founders change or test it.
 */
export function WelcomeEmails({ status, when }: { status: WelcomeStatus; when: string | null }) {
  const [switched, switchAction, switching] = useActionState<WelcomeResult | null, FormData>(setWelcomeEmails, null);
  const [tested, testAction, testing] = useActionState<WelcomeResult | null, FormData>(testWelcomeEmails, null);
  const on = status.from !== null;

  return (
    <div className="grid gap-3">
      <p className="m-0 text-sm font-semibold">
        {on ? t('welcome.onSince', { when: when ?? '' }) : t('welcome.off')} ·{' '}
        <span className="font-normal text-muted-foreground">
          {t('welcome.today', { sent: status.sent_today, cap: status.cap })}
        </span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <form action={switchAction}>
          <input type="hidden" name="on" value={on ? 'false' : 'true'} />
          <Button type="submit" variant={on ? 'secondary' : 'default'} disabled={switching}>
            {t(on ? 'welcome.turnOff' : 'welcome.turnOn')}
          </Button>
        </form>
        <form action={testAction}>
          <Button type="submit" variant="secondary" disabled={testing}>
            {testing ? t('broadcast.sending') : t('welcome.test')}
          </Button>
        </form>
      </div>
      {switched ? note(switched) : null}
      {tested ? note(tested) : null}
      <table className="w-full max-w-[720px] text-sm">
        <caption className="sr-only">{t('welcome.stepsCaption')}</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th className="py-1.5 font-bold">{t('welcome.columns.email')}</th>
            <th className="py-1.5 font-bold">{t('welcome.columns.when')}</th>
            <th className="py-1.5 text-right font-bold">{t('welcome.columns.sent')}</th>
            <th className="py-1.5 text-right font-bold">{t('welcome.columns.skipped')}</th>
          </tr>
        </thead>
        <tbody>
          {WELCOME_STEPS.map((step) => (
            <tr key={step} className="border-t border-border">
              <td className="py-1.5 font-semibold">{t(`welcome.steps.${step}.subject`)}</td>
              <td className="py-1.5 text-muted-foreground">{t(`welcome.steps.${step}.when`)}</td>
              <td className="py-1.5 text-right tabular-nums">{status.steps[step]?.sent ?? 0}</td>
              <td className="py-1.5 text-right tabular-nums">{status.steps[step]?.skipped ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
