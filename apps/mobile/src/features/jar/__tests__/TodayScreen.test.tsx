// Gesture-handler's own jest mocks for its native module (the day swipe on Today).
import 'react-native-gesture-handler/jestSetup';
import type { Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useAuthStore } from '@/lib/authStore';
import { reportNetworkResult } from '@/lib/connectivity';
import { requestUploads } from '@/lib/queue/runner';
import { replaceItem, retryItem, type QueueItem } from '@/lib/queue/store';

import TodayScreen from '../../../../app/(tabs)/today';
import type { TodayJar } from '../useToday';
import { withoutIcons } from '@/components/__tests__/testUtils';

// The real Today route with its hooks (useToday, useRollover, useIsOffline); only the edges are fakes:
// Supabase, the SQLite queue, the router and the phone zone.

const USER = '6f1c1f7e-8a43-4c1e-9d0b-3c0f5d1e2a10';

type Row = Record<string, unknown>;
/** The SQLite queue's change listeners, so a test can report an upload leaving the queue. */
const mockQueueListeners = new Set<(change: string) => void>();
const mockBackend = {
  offline: false,
  /** profiles.status and, through my_profile(), suspended_until (FR-SAF-06). */
  profileStatus: 'active',
  suspendedUntil: null as string | null,
  jars: [] as Row[],
  moments: [] as Row[],
  queue: [] as Partial<QueueItem>[],
  /** While set, reads of moments wait for it (a slow jar re-read). */
  momentsGate: null as Promise<void> | null,
  updates: [] as { table: string; values: Row; eq: [string, unknown][] }[],
  /** ensure_jar calls (a line written before the first upload made the jar). */
  ensured: [] as Row[],
};
// The jar's visibility menu is a bottom sheet (own tests); here only the props Today gives it matter.
const mockSheet: { props: import('@/features/publish/JarVisibilitySheet').JarVisibilitySheetProps | null } = {
  props: null,
};

// Moment options' bottom sheet needs the full Reanimated and gesture-handler mocks; it has its own tests.
jest.mock('@/features/onboarding/FirstMomentTip', () => ({ FirstMomentTip: () => null }));
jest.mock('@/features/publish/JarVisibilitySheet', () => ({
  JarVisibilitySheet: (props: NonNullable<typeof mockSheet.props>) => {
    mockSheet.props = props;
    return null;
  },
}));
jest.mock('@/lib/supabase', () => {
  const answer = (table: string) =>
    mockBackend.offline
      ? { data: null, error: { message: 'TypeError: Network request failed', code: '' } }
      : {
          data:
            table === 'profiles'
              ? {
                  display_name: 'Dale Cruz',
                  avatar_path: null,
                  reader_count: 312,
                  lid_color: 'brand',
                  status: mockBackend.profileStatus,
                }
              : table === 'jars'
                ? mockBackend.jars
                : mockBackend.moments,
          error: null,
        };
  const query = (table: string) => {
    let update: (typeof mockBackend.updates)[number] | null = null;
    const builder = {
      select: () => builder,
      update: (values: Row) => {
        update = { table, values, eq: [] };
        mockBackend.updates.push(update);
        return builder;
      },
      eq: (column: string, value: unknown) => {
        update?.eq.push([column, value]);
        return builder;
      },
      order: () => builder,
      limit: () => builder,
      single: async () => answer(table),
      // Awaitable like supabase-js's query builder.
      then: (resolve: (value: unknown) => unknown) =>
        (table === 'moments' && mockBackend.momentsGate ? mockBackend.momentsGate : Promise.resolve())
          .then(() => answer(table))
          .then(resolve),
    };
    return builder;
  };
  const client = {
    from: query,
    rpc: (name: string, args?: Row) => {
      if (name === 'ensure_jar' && args) {
        mockBackend.ensured.push(args);
        const jar = { id: 'jar-new', local_date: args.local_date, tz: args.tz, ends_at: null, line: null };
        mockBackend.jars = [jar];
        return Promise.resolve({ data: jar, error: null });
      }
      if (name !== 'my_profile') throw new Error(`unexpected rpc ${name}`);
      const builder = {
        select: () => builder,
        maybeSingle: async () => ({ data: { suspended_until: mockBackend.suspendedUntil }, error: null }),
      };
      return builder;
    },
    functions: { invoke: async () => ({ data: { data: { moments: [] } }, error: null }) },
  };
  return { getSupabase: () => client };
});
jest.mock('@/lib/queue/store', () => ({
  // Pending uploads' count reads it (FR-CAP-04).
  isHeldForEditing: jest.requireActual<typeof import('@/lib/queue/store')>('@/lib/queue/store').isHeldForEditing,
  listQueue: async () => mockBackend.queue,
  subscribeQueue: (listener: (change: string) => void) => {
    mockQueueListeners.add(listener);
    return () => mockQueueListeners.delete(listener);
  },
  retryItem: jest.fn(async () => ({})),
  replaceItem: jest.fn(async () => ({})),
  removeItem: jest.fn(async () => {}),
}));
jest.mock('@/lib/queue/runner', () => ({ requestUploads: jest.fn(async () => {}) }));
jest.mock('@/lib/monitoring', () => ({ captureError: jest.fn() }));
jest.mock('expo-localization', () => ({
  ...jest.requireActual<object>('expo-localization'),
  getCalendars: () => [{ timeZone: 'Asia/Manila' }],
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: () => {} }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@/components/JarGraphic', () => ({ JarGraphic: () => null, MAX_LAYERS: 8 }));

const HOUR = 3_600_000;

function liveMoment(slot: string): Row {
  return {
    id: `m-${slot}`,
    slot,
    status: 'live',
    visibility: 'readers',
    is_backfilled: false,
    captured_at: '2026-11-10T00:30:00Z',
    added_at: '2026-11-10T00:31:00Z',
  };
}

function queued(id: number, slot: QueueItem['slot'], state: QueueItem['state']): Partial<QueueItem> {
  return {
    id,
    slot,
    state,
    localDate: '2026-11-10',
    photoUri: `file:///q/${slot}.webp`,
    thumbUri: null,
    capturedAt: '2026-11-10T04:30:00Z',
    visibility: 'readers',
  };
}

function newClient(): QueryClient {
  // The app's defaults (queryClient.ts), without retries so a failed fetch settles at once.
  return new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity, staleTime: 30_000, networkMode: 'offlineFirst', retry: false } },
  });
}

async function renderScreen(client: QueryClient) {
  await render(
    <QueryClientProvider client={client}>
      <TodayScreen />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockBackend.offline = false;
  mockBackend.profileStatus = 'active';
  mockBackend.suspendedUntil = null;
  mockBackend.jars = [];
  mockBackend.moments = [];
  mockBackend.queue = [];
  mockBackend.momentsGate = null;
  mockBackend.updates = [];
  mockBackend.ensured = [];
  mockSheet.props = null;
  reportNetworkResult(null);
  useAuthStore.setState({ status: 'signedIn', session: { user: { id: USER } } as Session, error: null });
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('Today screen', () => {
  it('Publish opens Publish review while the jar is unpublished (M3-01)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [
      {
        id: 'jar-10',
        local_date: '2026-11-10',
        tz: 'Asia/Manila',
        ends_at: null,
        visibility: 'readers',
        published_at: null,
      },
    ];
    mockBackend.moments = [liveMoment('ootd')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('1 of 8 moments')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(mockPush).toHaveBeenCalledWith('/publish');
  });

  it('an upload leaving the queue re-reads the owner’s jar pages, not other people’s', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [
      {
        id: 'jar-10',
        local_date: '2026-11-10',
        tz: 'Asia/Manila',
        ends_at: null,
        visibility: 'readers',
        published_at: null,
      },
    ];
    const client = newClient();
    // A jar page opened while the upload was still running, and someone else's jar page.
    client.setQueryData(['jarPage', USER, 'jar-10'], { moments: [] });
    client.setQueryData(['jarPage', 'someone-else', 'jar-10'], { moments: [] });
    await renderScreen(client);
    await waitFor(() => expect(mockQueueListeners.size).toBeGreaterThan(0));
    await act(async () => mockQueueListeners.forEach((listener) => listener('removed')));
    expect(client.getQueryState(['jarPage', USER, 'jar-10'])?.isInvalidated).toBe(true);
    expect(client.getQueryState(['jarPage', 'someone-else', 'jar-10'])?.isInvalidated).toBe(false);
  });

  // FR-ONB-10: the slot never goes empty between the queue dropping the photo and the jar returning the moment.
  it('an upload leaving the queue keeps its tile filled until the jar has the moment', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.queue = [queued(21, 'whereami', 'uploading')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('Uploading')).toBeTruthy());
    await waitFor(() => expect(mockQueueListeners.size).toBeGreaterThan(0));

    // The upload lands: the queue is empty, and the jar's re-read is still on its way.
    let release = () => {};
    mockBackend.momentsGate = new Promise<void>((resolve) => (release = resolve));
    mockBackend.queue = [];
    mockBackend.moments = [liveMoment('whereami')];
    await act(async () => mockQueueListeners.forEach((listener) => listener('removed')));
    await act(() => jest.advanceTimersByTimeAsync(100));
    expect(screen.getByText('Uploading')).toBeTruthy();

    await act(async () => release());
    await waitFor(() => expect(screen.queryByText('Uploading')).toBeNull());
    expect(screen.getByText('1 of 8 moments')).toBeTruthy();
  });

  // Joff: the line row is there while the day's first photo is still uploading, so the guide's tip above the
  // grid doesn't move down when the jar arrives. A line saved meanwhile makes the jar first.
  it('the line row shows while the first photo uploads, and saving it makes that jar first', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.queue = [{ ...queued(21, 'whereami', 'uploading'), tz: 'Asia/Manila' }];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('Uploading')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Add a line for the day' }));
    await fireEvent.changeText(screen.getByTestId('day-line-input'), 'Rain all day');
    await fireEvent.press(screen.getByTestId('day-line-save'));
    await waitFor(() =>
      expect(mockBackend.updates).toContainEqual({
        table: 'jars',
        values: { line: 'Rain all day' },
        eq: [['id', 'jar-new']],
      }),
    );
    expect(mockBackend.ensured).toEqual([{ local_date: '2026-11-10', tz: 'Asia/Manila' }]);
  });

  it('an empty day keeps the line’s cell, turned off until a moment is added', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByTestId('today-subtitle')).toBeTruthy());
    const tile = screen.getByRole('button', { name: 'Add a line for the day' });
    expect(tile).toBeDisabled();
    expect(tile.props.accessibilityHint).toBe('Add a moment first');
  });

  it('the header’s stickers button opens the Stickers page (D-61)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    await renderScreen(newClient());
    await fireEvent.press(await screen.findByRole('button', { name: 'Stickers' }));
    expect(mockPush).toHaveBeenCalledWith('/stickers');
  });

  // Joff: the day arrows. Still in a jar from Los Angeles (Mon, Nov 9 there) while the phone reads Tue, Nov 10
  // in Manila, Previous day follows the jar's own date; there is no next day after Today.
  it('Previous day opens the day before the open jar’s own date; Next day is off', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-9', local_date: '2026-11-09', tz: 'America/Los_Angeles', ends_at: null }];
    mockBackend.moments = [liveMoment('ootd')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('1 of 8 moments')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Next day' }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Previous day, Sun, Nov 8' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/day/[date]', params: { date: '2026-11-08', via: 'step' } });
  });

  // The travel rule the other way: flown west from Auckland, Today's jar is a day ahead of the phone in Manila.
  // Today is that jar's date, and the day before it, still the phone's own date, is a past day.
  it('with the open jar a day ahead of the phone, the header shows its date and Previous day the phone’s', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T20:00:00+08:00') }); // 01:00 on Wed, Nov 11 in Auckland
    mockBackend.jars = [
      { id: 'jar-11', local_date: '2026-11-11', tz: 'Pacific/Auckland', ends_at: '2026-11-11T11:00:00Z' },
    ];
    mockBackend.moments = [liveMoment('ootd')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('1 of 8 moments')).toBeTruthy());
    expect(screen.getByTestId('today-subtitle')).toHaveTextContent(/^Wed, Nov 11/);
    await fireEvent.press(screen.getByRole('button', { name: 'Previous day, Tue, Nov 10' }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/day/[date]', params: { date: '2026-11-10', via: 'step' } });
  });

  it('a published jar: the Published line, likes and chip; the chip changes who can see it (M3-02)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.moments = [liveMoment('ootd')];
    mockBackend.jars = [
      {
        id: 'jar-10',
        local_date: '2026-11-10',
        tz: 'Asia/Manila',
        ends_at: null,
        visibility: 'readers',
        published_at: '2026-11-10T05:30:00Z',
        like_count: 21,
      },
    ];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('1 of 8 moments')).toBeTruthy());
    // 05:30 UTC is 1:30 PM in Manila, the phone's zone.
    expect(screen.getByText('Shared with readers')).toBeTruthy();
    expect(screen.getByText('21 likes ·')).toBeTruthy();
    expect(screen.getByText('Published 1:30 PM')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
    expect(mockSheet.props?.visible).toBe(false);

    await fireEvent.press(screen.getByRole('button', { name: 'Published, Shared with readers' }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockSheet.props).toEqual(
      expect.objectContaining({ visible: true, visibility: 'readers', readerCount: 312 }),
    );

    await act(async () => mockSheet.props?.onChange('everyone'));
    expect(mockBackend.updates).toEqual([
      { table: 'jars', values: expect.objectContaining({ visibility: 'everyone' }), eq: [['id', 'jar-10']] },
    ]);
    await waitFor(() => expect(mockSheet.props?.visible).toBe(false));
    // The card's words open the same menu.
    await fireEvent.press(screen.getByTestId('today-published-text'));
    expect(mockSheet.props?.visible).toBe(true);
  });

  it('no jar yet: Publish is off', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [
      { id: 'jar-09', local_date: '2026-11-09', tz: 'Asia/Manila', ends_at: null, published_at: null },
    ];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('0 of 8 moments')).toBeTruthy());
    expect(screen.getByRole('button', { name: 'Publish' }).props.accessibilityState).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });

  it('at 00:00 Manila switches to an empty jar for the new date, without a restart (FR-JAR-04)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T23:59:30+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.moments = [liveMoment('ootd'), liveMoment('selfie')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('2 of 8 moments')).toBeTruthy());
    expect(screen.getByText('Tue, Nov 10 · Good evening, Dale')).toBeTruthy();

    await act(() => jest.advanceTimersByTime(30_000));
    // The server still has yesterday's jar; it is closed now, so Today is a new, empty day.
    await waitFor(() => expect(screen.getByText('0 of 8 moments')).toBeTruthy());
    expect(screen.getByText('Wed, Nov 11 · Good evening, Dale')).toBeTruthy();
    expect(screen.getByRole('button', { name: '#ootd, empty' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '#selfie, empty' })).toBeTruthy();
  });

  it('offline: renders the persisted jar, waiting and failed tiles, and the banner count (NFR-OFF-01, NFR-OFF-03)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.offline = true;
    mockBackend.queue = [queued(21, 'whereami', 'queued'), queued(22, 'morning', 'failed')];
    // What PersistQueryClientProvider restores from SQLite after a restart: last known data, stale.
    const client = newClient();
    const cached: TodayJar = {
      hasAnyJar: true,
      jar: { id: 'jar-10', localDate: '2026-11-10', tz: 'Asia/Manila', endsAt: null },
      moments: [{ ...(liveMoment('ootd') as Omit<TodayJar['moments'][number], 'thumbUrl'>), thumbUrl: null }],
    };
    const updatedAt = Date.now() - 2 * HOUR;
    client.setQueryData(['jar', USER, '2026-11-10'], cached, { updatedAt });
    client.setQueryData(
      ['me', USER],
      { displayName: 'Dale Cruz', avatarUrl: null, readerCount: 312, lidColor: 'brand' },
      { updatedAt },
    );
    await renderScreen(client);

    // The refetch failed with a network error: the banner counts the one waiting moment (failed needs Retry).
    await waitFor(() =>
      expect(screen.getByTestId('offline-banner')).toHaveTextContent(
        'You’re offline. 1 moment is saved on your phone and will upload when you’re back.',
        withoutIcons,
      ),
    );
    expect(screen.getByText('3 of 8 moments')).toBeTruthy();
    expect(screen.getByText('in today’s jar · 312 readers')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^#ootd, .*, readers can see it$/ })).toBeTruthy();
    expect(screen.getByText('Waiting for connection')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Retry #morning' }));
    await waitFor(() => expect(requestUploads).toHaveBeenCalledTimes(1));
    expect(retryItem).toHaveBeenCalledWith(22);
  });

  it('online: no banner even with moments in the queue', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.queue = [queued(21, 'whereami', 'uploading')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('Uploading')).toBeTruthy());
    expect(screen.queryByTestId('offline-banner')).toBeNull();
  });

  it('a suspended account sees the notice with the end date, and its own jar (FR-SAF-06)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.moments = [liveMoment('whereami')];
    mockBackend.profileStatus = 'suspended';
    // 16:30 UTC is already Nov 17 in Manila, the phone's zone.
    mockBackend.suspendedUntil = '2026-11-16T16:30:00Z';
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByTestId('suspension-banner')).toBeTruthy());
    expect(screen.getByText('Your account is suspended until Tue, Nov 17.')).toBeTruthy();
    expect(screen.getByLabelText(/You can still look at your own days\.$/)).toBeTruthy();
  });

  it('a suspension with no end date says so', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.profileStatus = 'suspended';
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('Your account is suspended.')).toBeTruthy());
  });

  it('an active account sees no suspension notice', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.suspendedUntil = '2026-11-16T16:30:00Z';
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText(/Dale/)).toBeTruthy());
    expect(screen.queryByTestId('suspension-banner')).toBeNull();
  });

  it('a checking tile and a removed tile open /moment/<id>; the removed slot can be captured again (M2-21)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.moments = [
      { ...liveMoment('mebusywith'), id: 'm-checking', status: 'checking' },
      { ...liveMoment('ootd'), id: 'm-removed', status: 'removed' },
    ];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByRole('button', { name: '#ootd, removed, tap to see why' })).toBeTruthy());
    expect(screen.getByText('1 of 8 moments')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('tile-mebusywith'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/moment/[id]', params: { id: 'm-checking' } });
    await fireEvent.press(screen.getByTestId('tile-ootd'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/moment/[id]', params: { id: 'm-removed' } });
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('a live tile and a photo still on the phone open the moment preview on their slot (QA item 3, D-54)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.moments = [liveMoment('ootd')];
    mockBackend.queue = [queued(31, 'selfie', 'queued')];
    await renderScreen(newClient());
    await waitFor(() => expect(screen.getByText('2 of 8 moments')).toBeTruthy());

    await fireEvent.press(screen.getByTestId('tile-ootd'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/moment/preview', params: { slot: 'ootd' } });
    await fireEvent.press(screen.getByTestId('tile-selfie'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/moment/preview', params: { slot: 'selfie' } });
    expect(screen.getByTestId('tile-ootd').props.accessibilityHint).toBe('Opens the moment preview');
  });

  it('an upload that ended as a conflict asks to Replace; the old photo shows until the swap (M2-22)', async () => {
    jest.useFakeTimers({ now: new Date('2026-11-10T14:00:00+08:00') });
    mockBackend.jars = [{ id: 'jar-10', local_date: '2026-11-10', tz: 'Asia/Manila', ends_at: null }];
    mockBackend.moments = [
      liveMoment('ootd'),
      { ...liveMoment('selfie'), id: 'm-new', status: 'checking', replaces: 'm-selfie' },
      liveMoment('selfie'),
    ];
    mockBackend.queue = [queued(31, 'ootd', 'conflict')];
    await renderScreen(newClient());

    await waitFor(() => expect(screen.getByRole('header', { name: 'Replace your #ootd photo?' })).toBeTruthy());
    // The old photos hold their slots: the conflict's local photo and the server's pending replacement don't show.
    expect(screen.getByRole('button', { name: /^#ootd, .*, readers can see it$/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^#selfie, .*, readers can see it$/ })).toBeTruthy();
    expect(screen.getByText('2 of 8 moments')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(requestUploads).toHaveBeenCalledTimes(1));
    expect(replaceItem).toHaveBeenCalledWith(31);
    expect(screen.queryByRole('header', { name: 'Replace your #ootd photo?' })).toBeNull();
  });
});
