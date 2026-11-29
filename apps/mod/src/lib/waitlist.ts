import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

// public.mod_waitlist_summary(), mod_waitlist(), mod_waitlist_export() and mod_waitlist_remove() (0091).
// The waitlist table has no client grants; these functions are the only way in, and they refuse non-moderators.
export const STATES = ['all', 'email_only', 'waiting', 'admitted', 'member'] as const;
export type WaitlistState = (typeof STATES)[number];

const Summary = z.object({
  total: z.number(),
  email_only: z.number(),
  waiting: z.number(),
  admitted: z.number(),
  members: z.number(),
  today: z.number(),
  last_7_days: z.number(),
  per_day: z.array(z.object({ day: z.string(), count: z.number() })),
  sources: z.array(z.object({ source: z.string(), count: z.number() })),
});
export type WaitlistSummary = z.infer<typeof Summary>;

const Row = z.object({
  email: z.string(),
  source: z.string(),
  created_at: z.string(),
  state: z.enum(STATES).exclude(['all']),
});
export type WaitlistRow = z.infer<typeof Row>;

export async function loadSummary(client: SupabaseClient): Promise<WaitlistSummary> {
  const { data, error } = await client.rpc('mod_waitlist_summary');
  if (error) throw new Error(error.message);
  return Summary.parse(data);
}

export async function loadWaitlist(
  client: SupabaseClient,
  query: string,
  state: WaitlistState,
  page: { size: number; offset: number },
): Promise<{ rows: WaitlistRow[]; total: number }> {
  const { data, error } = await client.rpc('mod_waitlist', {
    p_query: query,
    p_state: state,
    p_limit: page.size,
    p_offset: page.offset,
  });
  if (error) throw new Error(error.message);
  const rows = z.array(Row.extend({ total: z.number() })).parse(data);
  return { rows, total: rows[0]?.total ?? 0 };
}

/** The whole list, oldest first, for the CSV download. Postgres writes the export to the audit log. */
export async function exportWaitlist(client: SupabaseClient): Promise<WaitlistRow[]> {
  const { data, error } = await client.rpc('mod_waitlist_export');
  if (error) throw new Error(error.message);
  return z.array(Row).parse(data);
}

// A spreadsheet runs a cell that starts with = + - @ as a formula; a leading quote keeps it as text.
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: WaitlistRow[]): string {
  const lines = [['email', 'source', 'joined_at', 'state'].join(',')];
  for (const r of rows) lines.push([r.email, r.source, r.created_at, r.state].map(cell).join(','));
  return `${lines.join('\r\n')}\r\n`;
}

export const REMOVE_RESULTS = ['removed', 'not_found', 'note', 'unknown'] as const;
export type RemoveResult = (typeof REMOVE_RESULTS)[number];

// public.mod_waitlist_codes() (0143): codes for the email waitlist, sent by the waitlist-send function (INV-09).
const Codes = z.object({ ready: z.number(), sent: z.number(), used: z.number(), expired: z.number() });
export type WaitlistCodes = z.infer<typeof Codes>;

export async function loadCodes(client: SupabaseClient): Promise<WaitlistCodes> {
  const { data, error } = await client.rpc('mod_waitlist_codes');
  if (error) throw new Error(error.message);
  return Codes.parse(data);
}

// public.mod_waitlist_invites() (0183): per email, when its code went out, whether it was used or ran out, and
// whether "Send code to selected" would give it one now.
const Invite = z.object({
  email: z.string(),
  invited_at: z.string().nullable(),
  code: z.enum(['sent', 'used', 'expired']).nullable(),
  can_send: z.boolean(),
});
export type WaitlistInvite = z.infer<typeof Invite>;

/** Keyed by lowercase email, since the waitlist matches any letter case. */
export async function loadInvites(client: SupabaseClient, emails: string[]): Promise<Map<string, WaitlistInvite>> {
  if (emails.length === 0) return new Map();
  const { data, error } = await client.rpc('mod_waitlist_invites', { p_emails: emails });
  if (error) throw new Error(error.message);
  return new Map(
    z
      .array(Invite)
      .parse(data)
      .map((i) => [i.email.toLowerCase(), i]),
  );
}

export const SEND_ERRORS = ['not_founder', 'no_profile', 'email_not_configured', 'invalid_input', 'unknown'] as const;
export type SendResult =
  { result: 'sent' | 'send_failed'; sent: number; total: number } | { result: (typeof SEND_ERRORS)[number] };
