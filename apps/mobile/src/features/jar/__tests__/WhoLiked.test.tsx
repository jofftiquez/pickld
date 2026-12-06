import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useAuthStore } from '@/lib/authStore';

import type { JarPageData } from '../jarPage';
import { JarPageView } from '../JarPageView';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (...a: unknown[]) => mockRpc(...a),
    functions: { invoke: async () => ({ data: { data: { profiles: [] } }, error: null }) },
  }),
}));

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const jar = (viewerId: string): JarPageData => ({
  jar: {
    id: 'jar-1',
    user_id: 'dale-id',
    local_date: '2026-11-08',
    tz: 'Asia/Manila',
    moment_count: 1,
    visible_count: 1,
    like_count: 2,
    comment_count: 0,
  },
  author: { username: 'dale', display_name: 'Dale Santos' },
  moments: [],
  viewerId,
});

let client: QueryClient;
afterEach(() => client.clear());

async function setup(viewerId: string) {
  const onToggleLike = jest.fn();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <QueryClientProvider client={client}>
      <JarPageView
        data={jar(viewerId)}
        insets={insets}
        locale="en-US"
        onBack={jest.fn()}
        onShare={jest.fn()}
        onRetry={jest.fn()}
        onToggleLike={onToggleLike}
      />
    </QueryClientProvider>,
  );
  return { onToggleLike };
}

// Liked by (design study #2): the owner sees who liked their post as names; nobody else gets a list.
describe('Liked by', () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockRpc.mockResolvedValue({
      data: [
        {
          id: 'aya-id',
          username: 'aya',
          display_name: 'Aya Tanaka',
          avatar_path: null,
          liked_at: '2026-11-08T12:00:00Z',
        },
        {
          id: 'mika-id',
          username: 'mika',
          display_name: 'Mika Reyes',
          avatar_path: null,
          liked_at: '2026-11-08T10:00:00Z',
        },
      ],
      error: null,
    });
  });

  it('the owner’s count opens the names, newest first, and the heart still likes', async () => {
    useAuthStore.getState().setSession({ user: { id: 'dale-id' } } as Session);
    const { onToggleLike } = await setup('dale-id');
    await fireEvent.press(screen.getByRole('button', { name: 'Like' }));
    expect(onToggleLike).toHaveBeenCalledWith({ kind: 'jar' });
    expect(mockRpc).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: '2 likes' }));
    await waitFor(() => expect(screen.getByTestId('who-liked-aya')).toBeTruthy());
    expect(mockRpc).toHaveBeenCalledWith('who_liked', { p_target: 'jar', p_target_id: 'jar-1' });
    const rows = screen.getAllByTestId(/^who-liked-(aya|mika)$/).map((n) => n.props.testID as string);
    expect(rows).toEqual(['who-liked-aya', 'who-liked-mika']);
    expect(onToggleLike).toHaveBeenCalledTimes(1);
  });

  it('for a reader the count is part of one like button, and no list is read', async () => {
    useAuthStore.getState().setSession({ user: { id: 'reader-id' } } as Session);
    const { onToggleLike } = await setup('reader-id');
    await fireEvent.press(screen.getByRole('button', { name: '2 likes' }));
    expect(onToggleLike).toHaveBeenCalledWith({ kind: 'jar' });
    expect(screen.queryByTestId('who-liked-sheet')).toBeNull();
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
