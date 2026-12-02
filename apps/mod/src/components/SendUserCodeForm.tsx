'use client';

import { useActionState } from 'react';

import { sendUserInviteCode } from '~/app/(console)/users/actions';
import { t } from '~/i18n/t';
import type { SendResult } from '~/lib/waitlist';

import { FormNote } from './Field';
import { Button } from './ui/button';

/**
 * Email an invite code to one waiting account (INV-09), the way the Waitlist page sends them. Shown to every
 * moderator while the account can be sent one; only founders can send, and anyone else sees the founders-only
 * message.
 */
export function SendUserCodeForm({ user, again }: { user: string; again: boolean }) {
  const [state, action, pending] = useActionState<SendResult | null, FormData>(sendUserInviteCode, null);
  return (
    <form action={action} className="grid gap-1.5">
      <input type="hidden" name="user" value={user} />
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? t('waitlist.codes.sending') : t(again ? 'users.inviteCode.sendAgain' : 'users.inviteCode.send')}
      </Button>
      <p className="m-0 text-xs text-muted-foreground">{t('users.inviteCode.founders')}</p>
      {state?.result === 'sent' ? (
        <FormNote tone="ok">
          {state.total === 0 ? t('users.inviteCode.results.none') : t('users.inviteCode.results.sent')}
        </FormNote>
      ) : state ? (
        <FormNote tone="error">
          {state.result === 'send_failed'
            ? t('users.inviteCode.results.send_failed')
            : t(`waitlist.codes.results.${state.result === 'invalid_input' ? 'unknown' : state.result}`)}
        </FormNote>
      ) : null}
    </form>
  );
}
