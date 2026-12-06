import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useAuthStore } from '@/lib/authStore';

import { PeopleTheyRead } from '../PeopleTheyRead';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (...a: unknown[]) => mockRpc(...a),
    functions: { invoke: async () => ({ data: { data: { profiles: [] } }, error: null }) },
  }),
}));
const mockSetReading = jest.fn(async (..._a: unknown[]) => 'reading');
jest.mock('../useFollow', () => ({ setReading: (...a: unknown[]) => mockSetReading(...a) }));

let client: QueryClient;
afterEach(() => client.clear());

async function setup() {
  const handlers = { onClose: jest.fn(), onOpenProfile: jest.fn(), onOpenSettings: jest.fn() };
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <PeopleTheyRead authorId="mika-id" authorName="Mika Reyes" authorUsername="mika" {...handlers} />
    </QueryClientProvider>,
  );
  return handlers;
}

// People Mika reads (design study #12): suggestions through someone the viewer chose, each with its reason and ✕.
describe('People Mika reads', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.getState().setSession({ user: { id: 'dale-id' } } as Session);
  });

  it('lists who Mika reads with why, reads one, removes another, and leads to the Discover switch', async () => {
    mockRpc.mockResolvedValue({
      data: [
        { id: 'aya-id', username: 'aya', display_name: 'Aya Tanaka', avatar_path: null },
        { id: 'ben-id', username: 'ben', display_name: 'Ben Cruz', avatar_path: null },
      ],
      error: null,
    });
    const { onOpenSettings } = await setup();
    await waitFor(() => expect(screen.getByRole('header', { name: 'People Mika Reyes reads' })).toBeTruthy());
    expect(mockRpc).toHaveBeenCalledWith('people_they_read', { p_author: 'mika-id', max_count: 10 });
    expect(screen.getByLabelText('Aya Tanaka, Read by @mika. Open profile')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('people-they-read-aya-read'));
    expect(mockSetReading).toHaveBeenCalledWith('dale-id', 'aya-id', true);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reading Aya Tanaka' })).toBeTruthy());

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Ben Cruz from suggestions' }));
    expect(screen.queryByTestId('people-they-read-ben')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'About these suggestions' }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('shows nothing when Mika reads nobody the viewer could be offered', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    await setup();
    await waitFor(() => expect(mockRpc).toHaveBeenCalled());
    expect(screen.queryByTestId('people-they-read')).toBeNull();
  });
});
