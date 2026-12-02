import { emailConfig, siteUrl, userClient } from '../_shared/env.ts';
import { withSentry } from '../_shared/sentry.ts';
import { handleWaitlistSend, Refused, type Released, sendWithResend } from './handler.ts';

// invite_founder() raises 42501 'the founder has no profile' or 'founders only'.
function refusal(error: { code?: string; message: string }): Error | null {
  if (error.code !== '42501') return null;
  return new Refused(error.message.includes('profile') ? 'no_profile' : 'not_founder');
}

Deno.serve(
  withSentry('waitlist-send', (req) =>
    handleWaitlistSend(req, {
      isFounder: async (jwt) => {
        const { data } = await userClient(jwt).auth.getUser(jwt);
        if (!data.user) return null;
        const meta = data.user.app_metadata ?? {};
        return meta.role === 'moderator' && meta.founder === true;
      },
      release: async (jwt, count, resendExpired) => {
        const { data, error } = await userClient(jwt).rpc('waitlist_release', {
          p_count: count,
          p_resend_expired: resendExpired,
        });
        if (error) throw refusal(error) ?? new Error(`waitlist_release: ${error.code} ${error.message}`);
        return (data ?? []) as Released[];
      },
      releaseTo: async (jwt, emails) => {
        const { data, error } = await userClient(jwt).rpc('waitlist_release_to', { p_emails: emails });
        if (error) throw refusal(error) ?? new Error(`waitlist_release_to: ${error.code} ${error.message}`);
        return (data ?? []) as Released[];
      },
      markSent: async (jwt, emails) => {
        const { data, error } = await userClient(jwt).rpc('waitlist_mark_sent', { p_emails: emails });
        if (error) throw new Error(`waitlist_mark_sent: ${error.code} ${error.message}`);
        return data as number;
      },
      releaseUser: async (jwt, user) => {
        const { data, error } = await userClient(jwt).rpc('user_invite_release', { p_user: user });
        if (error) throw refusal(error) ?? new Error(`user_invite_release: ${error.code} ${error.message}`);
        return (data ?? []) as Released[];
      },
      markUserSent: async (jwt, user) => {
        const { data, error } = await userClient(jwt).rpc('user_invite_mark_sent', { p_user: user });
        if (error) throw new Error(`user_invite_mark_sent: ${error.code} ${error.message}`);
        return data as number;
      },
      email: emailConfig,
      site: siteUrl,
      send: (apiKey, emails, key) => sendWithResend(apiKey, emails, key),
    })),
);
