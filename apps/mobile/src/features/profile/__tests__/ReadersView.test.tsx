import { fireEvent, render, screen } from '@testing-library/react-native';

import type { ProfileRow } from '../profileModel';
import { ReadersView, type ReadersViewProps } from '../ReadersView';
import type { FollowListRow } from '../useFollowList';
import { withoutIcons } from '@/components/__tests__/testUtils';

// Reanimated needs native worklets; Dialog only uses it for its entrance.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (C: unknown) => C },
    FadeIn: { duration: () => undefined },
    FadeOut: { duration: () => undefined },
    useReducedMotion: () => false,
    useSharedValue: (value: number) => ({ value }),
    useAnimatedStyle: (fn: () => object) => fn(),
    withTiming: (to: number) => to,
  };
});

// The sheet itself is a gorhom modal; a stand-in shows its rows while open and runs the action at once.
jest.mock('../ReaderSheet', () => {
  const { Pressable, Text, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ReaderSheet: (p: import('../ReaderSheet').ReaderSheetProps) =>
      p.visible ? (
        <View testID="reader-sheet">
          <Text>{p.reader.name}</Text>
          {p.reader.reading ? (
            <Pressable testID="reader-sheet-mute" onPress={p.onToggleMute}>
              <Text>{p.reader.muted ? 'Unmute' : 'Mute'}</Text>
            </Pressable>
          ) : null}
          <Pressable testID="reader-sheet-remove" onPress={p.onRemove} />
          <Pressable testID="reader-sheet-block" onPress={p.onBlock} />
        </View>
      ) : null,
  };
});

const insets = { top: 0, right: 0, bottom: 0, left: 0 };

const dale: ProfileRow = {
  id: 'dale-id',
  username: 'dale',
  display_name: 'Dale Santos',
  bio: null,
  lid_color: '#7fad33',
  reader_count: 1,
  author_count: 1250,
  jar_count: 3,
  is_private: false,
};

function row(username: string, over: Partial<FollowListRow> = {}): FollowListRow {
  return {
    id: `${username}-id`,
    username,
    display_name: username[0]!.toUpperCase() + username.slice(1),
    avatar_path: null,
    is_following: false,
    follows_viewer: false,
    requested: false,
    ...over,
  };
}

const rows = [
  row('mika', { is_following: true, follows_viewer: true }),
  row('jun', { follows_viewer: true }),
  row('lola'),
  row('dale', { id: 'dale-id' }),
  row('kai', { requested: true }),
];

async function renderView(props: Partial<ReadersViewProps>) {
  const handlers = {
    onBack: jest.fn(),
    onSelectList: jest.fn(),
    onChangeQuery: jest.fn(),
    onOpenProfile: jest.fn(),
    onToggleReading: jest.fn(),
    onRemoveReader: jest.fn(),
    onRetry: jest.fn(),
  };
  await render(
    <ReadersView
      profile={dale}
      viewerId="dale-id"
      list="readers"
      query=""
      rows={rows}
      insets={insets}
      locale="en-US"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

describe('ReadersView', () => {
  it('shows counts on the switch and the right button per row, none on the viewer', async () => {
    await renderView({});
    expect(screen.getByText('1 Reader')).toBeTruthy();
    expect(screen.getByText('1.2k Authors')).toBeTruthy();
    expect(screen.getByTestId('follow-row-mika-button')).toHaveTextContent('Reading');
    expect(screen.getByTestId('follow-row-jun-button')).toHaveTextContent('Read back');
    expect(screen.getByTestId('follow-row-lola-button')).toHaveTextContent('Be a reader');
    expect(screen.queryByTestId('follow-row-dale-button')).toBeNull();
    expect(screen.getByTestId('follow-row-kai-button')).toHaveTextContent('Requested');
  });

  it('puts requests first on the owner’s own Readers list, with Approve and Decline (0176)', async () => {
    const requests = [
      { id: 'ana-id', username: 'ana', display_name: 'Ana', avatar_path: null, requested_at: '2026-11-23T01:00:00Z' },
    ];
    const onAnswerRequest = jest.fn();
    await renderView({ requests, onAnswerRequest });
    expect(screen.getByTestId('readers-requests')).toHaveTextContent(/1 wants to read you/);
    await fireEvent.press(screen.getByTestId('request-row-ana-approve'));
    expect(onAnswerRequest).toHaveBeenCalledWith(requests[0], true);
    await fireEvent.press(screen.getByTestId('request-row-ana-decline'));
    expect(onAnswerRequest).toHaveBeenLastCalledWith(requests[0], false);
    await renderView({ requests, onAnswerRequest, list: 'authors' });
    expect(screen.queryByTestId('readers-requests')).toBeNull();
    await renderView({ requests, onAnswerRequest, viewerId: 'mika-id' });
    expect(screen.queryByTestId('readers-requests')).toBeNull();
  });

  it('toggles reading and opens a profile', async () => {
    const { onToggleReading, onOpenProfile } = await renderView({});
    await fireEvent.press(screen.getByTestId('follow-row-jun-button'));
    expect(onToggleReading).toHaveBeenCalledWith(rows[1]);
    await fireEvent.press(screen.getByTestId('follow-row-lola-open'));
    expect(onOpenProfile).toHaveBeenCalledWith('lola');
  });

  it('each of your readers has a ··· with Remove reader (after confirming) and Block', async () => {
    const onRemoveReader = jest.fn();
    const onBlockReader = jest.fn();
    await renderView({ onRemoveReader, onBlockReader, onToggleMute: jest.fn() });
    expect(screen.getByText('Readers see the jars and moments you share with Readers or Everyone.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'More for Jun' }));
    expect(screen.getByTestId('reader-sheet')).toHaveTextContent('Jun');
    // Jun reads you but you don't read Jun: nothing of theirs is in your timelines to mute.
    expect(screen.queryByTestId('reader-sheet-mute')).toBeNull();
    await fireEvent.press(screen.getByTestId('reader-sheet-remove'));
    expect(onRemoveReader).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('readers-remove-confirm'));
    expect(onRemoveReader).toHaveBeenCalledWith(rows[1]);
    await fireEvent.press(screen.getByTestId('reader-sheet-block'));
    expect(onBlockReader).toHaveBeenCalledWith(rows[1]);
  });

  it('Mute shows for a reader you also read, and turns into Unmute once muted', async () => {
    const onToggleMute = jest.fn();
    await renderView({ onToggleMute, mutedIds: new Set(['mika-id']) });
    await fireEvent.press(screen.getByRole('button', { name: 'More for Mika' }));
    expect(screen.getByTestId('reader-sheet-mute')).toHaveTextContent('Unmute');
    await fireEvent.press(screen.getByTestId('reader-sheet-mute'));
    expect(onToggleMute).toHaveBeenCalledWith(rows[0], false);
  });

  it('offers no ··· on the authors list or on someone else’s readers', async () => {
    await renderView({ list: 'authors' });
    expect(screen.queryByTestId('follow-row-jun-more')).toBeNull();
    await renderView({ viewerId: 'mika-id' });
    expect(screen.queryByTestId('follow-row-jun-more')).toBeNull();
    expect(screen.queryByText('Readers see the jars and moments you share with Readers or Everyone.')).toBeNull();
  });

  it('says when a search matches nobody', async () => {
    await renderView({ query: 'zzz', rows: [] });
    expect(screen.getByTestId('readers-empty')).toHaveTextContent(/^No one found$/, withoutIcons);
  });

  it('your empty Authors list offers Find people; someone else’s does not (D-87)', async () => {
    const onFindPeople = jest.fn();
    await renderView({ list: 'authors', rows: [], onFindPeople });
    expect(screen.getByRole('header', { name: 'Not reading anyone yet' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Find people' }));
    expect(onFindPeople).toHaveBeenCalledTimes(1);
    await renderView({ list: 'authors', rows: [], onFindPeople, viewerId: 'mika-id' });
    expect(screen.queryByRole('button', { name: 'Find people' })).toBeNull();
  });
});
