import { emailConfig, serviceClient, siteUrl, userClient, welcomeEmailSecret } from '../_shared/env.ts';
import { withSentry } from '../_shared/sentry.ts';
import { sendWithResend } from '../waitlist-send/handler.ts';
import { type Due, handleWelcomeEmail } from './handler.ts';

Deno.serve(
  withSentry('welcome-email', (req) =>
    handleWelcomeEmail(req, {
      secret: welcomeEmailSecret,
      take: async (limit) => {
        const { data, error } = await serviceClient().rpc('welcome_email_take', { p_limit: limit });
        if (error) throw new Error(`welcome_email_take: ${error.code} ${error.message}`);
        return (data ?? []) as Due[];
      },
      release: async (users, steps) => {
        const { error } = await serviceClient().rpc('welcome_email_release', { p_users: users, p_steps: steps });
        if (error) throw new Error(`welcome_email_release: ${error.code} ${error.message}`);
      },
      founder: async (jwt) => {
        const client = userClient(jwt);
        const { data } = await client.auth.getUser(jwt);
        if (!data.user) return null;
        const meta = data.user.app_metadata ?? {};
        if (meta.role !== 'moderator' || meta.founder !== true || !data.user.email) return false;
        const { data: me } = await client.from('profiles').select('display_name').eq('id', data.user.id).maybeSingle();
        return { email: data.user.email, name: (me?.display_name as string | undefined) ?? 'there' };
      },
      email: emailConfig,
      send: (apiKey, emails, key) => sendWithResend(apiKey, emails, key),
      site: siteUrl,
    })),
);
