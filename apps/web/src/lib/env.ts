import { z } from 'zod';

// Server-only configuration (see .env.example). The anon key is a public value, but it stays on the
// server anyway: pages are rendered there and the browser only gets HTML and signed photo URLs.
const supabase = z.object({ SUPABASE_URL: z.url(), SUPABASE_ANON_KEY: z.string().min(20) });

/** The Supabase project, or null when the site runs without one (the coming-soon deploy): shared links 404. */
export function env() {
  return supabase.safeParse(process.env).data ?? null;
}

const optionalUrl = z.url().optional().catch(undefined);

/** Pickld's App Store listing (live since 4.0.0), for the Smart App Banner and the store link. */
export const APP_STORE_ID = '690953885';

/** Store listings; static pages read them at build time, so they never need the Supabase settings. */
export function storeLinks() {
  return {
    appStore:
      optionalUrl.parse(process.env.APP_STORE_URL || undefined) ?? `https://apps.apple.com/app/id${APP_STORE_ID}`,
    googlePlay:
      optionalUrl.parse(process.env.PLAY_STORE_URL || undefined) ??
      'https://play.google.com/store/apps/details?id=me.pickld.app',
  };
}

/** The public origin, for absolute link-preview URLs (og:url, og:image). */
export function siteUrl(): string {
  return optionalUrl.parse(process.env.SITE_URL || undefined) ?? 'https://pickld.me';
}

/** App identity for universal links / app links (M4-15); null until the founders set them. */
export function appIdentity() {
  const team = z
    .string()
    .regex(/^[A-Z0-9]{10}$/)
    .safeParse(process.env.APPLE_TEAM_ID);
  const certs = (process.env.ANDROID_CERT_SHA256 ?? '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  return { appleTeamId: team.success ? team.data : null, androidCerts: certs };
}

/** The iOS bundle id (the existing App Store listing's) and the Android package (apps/mobile/app.config.ts). */
export const IOS_BUNDLE_ID = 'com.teamops.apps.Pickld';
export const ANDROID_PACKAGE = 'me.pickld.app';

/**
 * Changelog preview: when CHANGELOG_PREVIEW is "true", /changelog also lists the updates still in TestFlight (for
 * tests and previews). Production leaves it unset, so the page describes only what is on the App Store.
 */
export function changelogPreview(): boolean {
  return process.env.CHANGELOG_PREVIEW === 'true';
}

/**
 * The waitlist switch: open only when WAITLIST_OPEN is "true". Closed, the forms are hidden, the
 * waitlist pages 404 and the server actions refuse. Static pages read it at build time and the actions at
 * request time, so a deploy sets it for both.
 */
export function waitlistOpen(): boolean {
  return process.env.WAITLIST_OPEN === 'true';
}

/**
 * The waitlist form's server settings (INV-12): Supabase Auth on SUPABASE_URL with the anon key, and the
 * Turnstile secret that checks the form's captcha token. Null until TURNSTILE_SECRET_KEY is set, and the form
 * then says try later, so a missing secret never skips the captcha.
 */
export function waitlistEnv() {
  const parsed = supabase
    .extend({
      TURNSTILE_SECRET_KEY: z.string().min(20),
      TURNSTILE_VERIFY_URL: z.url().default('https://challenges.cloudflare.com/turnstile/v0/siteverify'),
    })
    .safeParse({ ...process.env, TURNSTILE_VERIFY_URL: process.env.TURNSTILE_VERIFY_URL || undefined });
  return parsed.success ? parsed.data : null;
}

/**
 * The Turnstile widget's public site key, read when the page renders. Unset, it is Cloudflare's always-pass
 * test key: harmless in production, because tokens from it fail against a real secret.
 */
export function turnstileSiteKey(): string {
  return process.env.TURNSTILE_SITE_KEY || '1x00000000000000000000AA';
}
