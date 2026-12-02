import { emailConfig, userClient } from '../_shared/env.ts';
import { withSentry } from '../_shared/sentry.ts';
import { sendWithResend } from '../waitlist-send/handler.ts';
import { handleBroadcast, type Recipient, Refused } from './handler.ts';

// invite_founder() raises 42501 'the founder has no profile' or 'founders only'.
function failure(where: string, error: { code?: string; message: string }): Error {
  if (error.code === '42501') return new Refused(error.message.includes('profile') ? 'no_profile' : 'not_founder');
  return new Error(`${where}: ${error.code} ${error.message}`);
}

Deno.serve(
  withSentry('broadcast', (req) =>
    handleBroadcast(req, {
      isFounder: async (jwt) => {
        const { data } = await userClient(jwt).auth.getUser(jwt);
        if (!data.user) return null;
        const meta = data.user.app_metadata ?? {};
        return meta.role === 'moderator' && meta.founder === true;
      },
      create: async (jwt, input) => {
        const { data, error } = await userClient(jwt).rpc('broadcast_create', {
          p_channel: input.channel,
          p_audience: input.audience,
          p_subject: input.subject,
          p_body: input.body,
        });
        if (error) throw failure('broadcast_create', error);
        return data as { id: string; total: number };
      },
      take: async (jwt, id, limit) => {
        const { data, error } = await userClient(jwt).rpc('broadcast_email_take', { p_id: id, p_limit: limit });
        if (error) throw failure('broadcast_email_take', error);
        return (data ?? []) as Recipient[];
      },
      mark: async (jwt, id, emails) => {
        const { data, error } = await userClient(jwt).rpc('broadcast_email_mark', { p_id: id, p_emails: emails });
        if (error) throw failure('broadcast_email_mark', error);
        return data as number;
      },
      email: emailConfig,
      send: (apiKey, emails, key) => sendWithResend(apiKey, emails, key),
    })),
);
