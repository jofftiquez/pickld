import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { settingsQueryKeys } from '@/features/settings/useSettings';

import { recordPublish, shouldAskForRating, useRatingAfterPublish, type RatingState } from '../ratingPrompt';

const mockDisk = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockDisk.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockDisk.set(k, v),
  },
}));
const mockRequestReview = jest.fn(async () => undefined);
jest.mock('expo-store-review', () => ({
  isAvailableAsync: async () => true,
  requestReview: () => mockRequestReview(),
}));
jest.mock('expo-constants', () => ({ expoConfig: { version: '4.0.5' } }));
jest.mock('@/lib/useScreenFocused', () => ({ useScreenFocused: () => true }));
jest.mock('@/features/jar/useToday', () => ({
  ...jest.requireActual('@/features/jar/useToday'),
  phoneTimeZone: () => 'Asia/Manila',
}));

const prefs = { break_until: null, quiet_hours: true, quiet_start: '22:00:00', quiet_end: '07:00:00' };
const due: RatingState = { publishes: 3, askedAt: null, askedVersion: null };
// 13:00 in Manila (UTC+8).
const noon = new Date('2026-12-06T05:00:00Z');
const ask = (state: RatingState, over: Partial<Parameters<typeof shouldAskForRating>[1]> = {}) =>
  shouldAskForRating(state, { now: noon, tz: 'Asia/Manila', version: '4.0.5', prefs, ...over });

describe('shouldAskForRating', () => {
  it('waits for the third publish', () => {
    expect(ask({ ...due, publishes: 2 })).toBe(false);
    expect(ask(due)).toBe(true);
  });

  it('asks at most once per version and 120 days', () => {
    const at = (days: number) => new Date(noon.getTime() - days * 86_400_000).toISOString();
    expect(ask({ ...due, askedAt: at(200), askedVersion: '4.0.5' })).toBe(false);
    expect(ask({ ...due, askedAt: at(119), askedVersion: '4.0.4' })).toBe(false);
    expect(ask({ ...due, askedAt: at(121), askedVersion: '4.0.4' })).toBe(true);
  });

  it('never on a break, but once it has ended', () => {
    expect(ask(due, { prefs: { ...prefs, break_until: '2026-12-08T16:00:00Z' } })).toBe(false);
    expect(ask(due, { prefs: { ...prefs, break_until: '2026-12-01T16:00:00Z' } })).toBe(true);
  });

  it('never in quiet hours, on the phone’s own clock', () => {
    // 23:30 in Manila: quiet. 07:00 in Manila is 23:00 UTC, inside 22:00–07:00 on a UTC clock but not on Manila's.
    expect(ask(due, { now: new Date('2026-12-06T15:30:00Z') })).toBe(false);
    expect(ask(due, { now: new Date('2026-12-06T23:00:00Z') })).toBe(true);
    expect(ask(due, { now: new Date('2026-12-06T15:30:00Z'), prefs: { ...prefs, quiet_hours: false } })).toBe(true);
  });

  it('not when the settings could not be read', () => {
    expect(ask(due, { prefs: null })).toBe(false);
  });
});

describe('useRatingAfterPublish', () => {
  beforeEach(() => {
    mockDisk.clear();
    mockRequestReview.mockClear();
    jest.useFakeTimers({ now: noon, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
  });
  afterEach(() => jest.useRealTimers());

  async function mount() {
    const client = new QueryClient();
    client.setQueryData(settingsQueryKeys.prefs('u1'), prefs);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return await renderHook(({ celebrating }: { celebrating: boolean }) => useRatingAfterPublish('u1', celebrating), {
      wrapper,
      initialProps: { celebrating: true },
    });
  }

  it('asks once the third publish’s celebration ends, and not again in the same version', async () => {
    for (let i = 0; i < 3; i += 1) await recordPublish('u1');
    const first = await mount();
    expect(mockRequestReview).not.toHaveBeenCalled();
    await first.rerender({ celebrating: false });
    await waitFor(() => expect(mockRequestReview).toHaveBeenCalledTimes(1));

    await recordPublish('u1');
    const second = await mount();
    await second.rerender({ celebrating: false });
    await waitFor(() => expect(JSON.parse(mockDisk.get('ratingPrompt:u1')!).publishes).toBe(4));
    await new Promise((r) => setImmediate(r));
    expect(mockRequestReview).toHaveBeenCalledTimes(1);
  });

  it('stays quiet after only two publishes', async () => {
    for (let i = 0; i < 2; i += 1) await recordPublish('u1');
    const view = await mount();
    await view.rerender({ celebrating: false });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    expect(mockRequestReview).not.toHaveBeenCalled();
  });
});
