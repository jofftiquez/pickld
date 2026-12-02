'use client';

import { useActionState } from 'react';

import { continueBroadcast } from '~/app/(console)/broadcast/actions';
import { t } from '~/i18n/t';
import type { SendResult } from '~/lib/broadcasts';

import { Button } from './ui/button';

/** Sends the rest of an email broadcast that stopped part way (0189). Founders only. */
export function ContinueBroadcastForm({ id, left }: { id: string; left: number }) {
  const [state, action, pending] = useActionState<SendResult | null, FormData>(continueBroadcast, null);
  return (
    <form action={action} className="flex flex-wrap items-center justify-end gap-2">
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        disabled={pending}
        aria-label={t('broadcast.list.continueLabel', { count: left })}
      >
        {pending ? t('broadcast.sending') : t('broadcast.list.continue')}
      </Button>
      {state && state.result !== 'sent' ? (
        <span role="alert" className="text-xs text-destructive">
          {state.result === 'send_failed'
            ? t('broadcast.results.send_failed', { count: state.sent })
            : t(`broadcast.results.${state.result}`)}
        </span>
      ) : null}
    </form>
  );
}
