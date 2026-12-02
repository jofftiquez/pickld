import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import type { ProfileMoment } from '../profileModel';
import { buildProfileJars } from '../profileModel';
import type { ProfilePage } from '../useProfile';
import { ProfileView, type ProfileViewProps } from '../ProfileView';
import { sizes } from '@/theme/tokens';
import { withoutIcons } from '@/components/__tests__/testUtils';

// The menu's sheet stays closed in these tests; the real one needs native Reanimated.
jest.mock('@gorhom/bottom-sheet', () => ({
  ...jest.requireActual('@gorhom/bottom-sheet/mock'),
  __esModule: true,
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const insets = { top: 0, right: 0, bottom: 0, left: 0 };

function moment(over: Partial<ProfileMoment> & Pick<ProfileMoment, 'id' | 'jar_id' | 'slot'>): ProfileMoment {
  return {
    status: 'live',
    visibility: 'readers',
    is_backfilled: false,
    caption: null,
    captured_at: null,
    added_at: '2026-11-08T01:00:00Z',
    edits: {},
    like_count: 0,
    thumbUrl: null,
    fullUrl: null,
    ...over,
  };
}

const mikaJar = {
  id: 'jar-1',
  user_id: 'mika-id',
  local_date: '2026-11-08',
  tz: 'Asia/Manila',
  moment_count: 8,
  visible_count: 7,
  like_count: 0,
  comment_count: 0,
};

function page(viewerId: string, readsYou: boolean): ProfilePage {
  return {
    profile: {
      id: 'mika-id',
      username: 'mikareyes',
      display_name: 'Mika Reyes',
      bio: 'Nurse, plant parent.',
      lid_color: '#7fad33',
      reader_count: 1234,
      author_count: 203,
      jar_count: 1,
      is_private: false,
    },
    relationship: { reading: false, readsYou, muted: false, requested: false, approves: false },
    viewerId,
    jars: buildProfileJars([mikaJar], [moment({ id: 'm1', jar_id: 'jar-1', slot: 'evening' })], viewerId),
  };
}

async function renderView(props: Partial<ProfileViewProps> & Pick<ProfileViewProps, 'data'>) {
  const handlers = { onBack: jest.fn(), onOpenJar: jest.fn(), onOpenMoment: jest.fn(), onShare: jest.fn() };
  await render(<ProfileView insets={insets} onRetry={jest.fn()} locale="en-US" {...handlers} {...props} />);
  return handlers;
}

afterEach(() => {
  Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 1 } });
});

describe('ProfileView', () => {
  it('at large text the buttons move under the avatar and wrap, so Share never runs off the edge', async () => {
    await renderView({ data: page('mika-id', false), onEditProfile: jest.fn() });
    expect(screen.getByTestId('profile-actions')).not.toHaveStyle({ flexWrap: 'wrap' });
    Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 3 } });
    await renderView({ data: page('mika-id', false), onEditProfile: jest.fn() });
    expect(screen.getByTestId('profile-actions')).toHaveStyle({ flexWrap: 'wrap' });
    expect(screen.getByTestId('profile-share')).toBeTruthy();
  });

  it('shows the header, compact counts and the visible jar count to another viewer', async () => {
    await renderView({ data: page('dale-id', true) });
    expect(screen.getByTestId('profile-name')).toHaveTextContent('Mika Reyes');
    expect(screen.getByTestId('profile-username')).toHaveTextContent('@mikareyes');
    expect(screen.getByTestId('profile-reads-you')).toHaveTextContent('Reads you');
    expect(screen.getByTestId('profile-count-readers')).toHaveTextContent('1.2kReaders');
    expect(screen.getByLabelText('1234 readers')).toBeTruthy();
    // Another viewer's count is the moments they are shown (D-50), here the one evening moment.
    expect(screen.getByTestId('profile-jar-2026-11-08')).toHaveTextContent('Nov 81/8');
    expect(screen.queryByTestId('profile-edit')).toBeNull();
  });

  it('puts the name, @handle and counts on one row that wraps for long names and large text (D-142)', async () => {
    const long = page('dale-id', true);
    long.profile = {
      ...long.profile,
      display_name: 'Maria Clara Concepcion de los Santos',
      username: 'mariaclara_delossant',
    };
    await renderView({ data: long, onOpenList: jest.fn() });
    const row = screen.getByTestId('profile-header-row');
    // One row, wrapping: the counts sit right of a short name and drop under a long one.
    expect(row).toHaveStyle({ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' });
    expect(row).toHaveTextContent(
      'Maria Clara Concepcion de los Santos@mariaclara_delossantReads you1.2kReaders203Authors1Jars',
    );
    expect(screen.getByTestId('profile-counts')).toHaveStyle({ flexWrap: 'wrap' });
    // The counts keep their spoken labels and 44 pt height, and still open the lists.
    expect(screen.getByRole('button', { name: '1234 readers' })).toHaveStyle({ minHeight: sizes.minTap });
    expect(screen.getByRole('button', { name: '203 authors' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Maria Clara Concepcion de los Santos' })).toBeTruthy();
  });

  it('shows the member number with leading zeros beside the @handle, and nothing while it is hidden (0182)', async () => {
    const shown = page('dale-id', false);
    await renderView({ data: { ...shown, profile: { ...shown.profile, public_member_number: 42 } } });
    expect(screen.getByTestId('profile-member-number')).toHaveTextContent('#000000042');
    expect(screen.getByLabelText('Member number 42')).toBeTruthy();
    await renderView({ data: { ...shown, profile: { ...shown.profile, public_member_number: null } } });
    expect(screen.queryByTestId('profile-member-number')).toBeNull();
  });

  it('never tags the owner with "Reads you" and shows them their full count', async () => {
    await renderView({ data: page('mika-id', true), onEditProfile: jest.fn() });
    expect(screen.queryByTestId('profile-reads-you')).toBeNull();
    expect(screen.getByTestId('profile-jar-2026-11-08')).toHaveTextContent('Nov 88/8');
    expect(screen.getByTestId('profile-edit')).toBeTruthy();
  });

  it('centres Edit profile and Share on the cover’s bottom edge without moving the name (D-79)', async () => {
    await renderView({ data: page('mika-id', false), onEditProfile: jest.fn() });
    const actions = screen.getByTestId('profile-actions');
    // The body starts profileAvatarOverlap above the cover's bottom edge; the buttons are centred in a row
    // twice that tall from the top, so their middle is on the edge. The row is no taller than the avatar,
    // so the name below stays where it was.
    expect(actions).toHaveStyle({
      alignSelf: 'flex-start',
      alignItems: 'center',
      height: sizes.profileAvatarOverlap * 2,
    });
    expect(sizes.profileAvatarOverlap * 2).toBeLessThanOrEqual(sizes.avatarXl);
    expect(screen.getByTestId('profile-edit')).toBeTruthy();
    expect(screen.getByTestId('profile-share')).toBeTruthy();
  });

  it('opens a jar from the Jars tab and a moment from the Moments tab', async () => {
    const { onOpenJar, onOpenMoment } = await renderView({ data: page('dale-id', false) });
    await fireEvent.press(screen.getByTestId('profile-jar-2026-11-08'));
    expect(onOpenJar).toHaveBeenCalledWith('jar-1');
    await fireEvent.press(screen.getByText('Moments'));
    await fireEvent.press(screen.getByTestId('profile-moment-m1'));
    expect(onOpenMoment).toHaveBeenCalledWith('m1', 'jar-1');
  });

  it('shows Read back to someone who reads you, Reading once you read them, and opens the lists', async () => {
    const onToggleReading = jest.fn();
    const onOpenList = jest.fn();
    await renderView({ data: page('dale-id', true), onToggleReading, onOpenList });
    expect(screen.getByTestId('profile-follow')).toHaveTextContent('Read back');
    await fireEvent.press(screen.getByTestId('profile-follow'));
    expect(onToggleReading).toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('profile-count-authors'));
    expect(onOpenList).toHaveBeenCalledWith('authors');
    const reading = page('dale-id', true);
    await renderView({
      data: {
        ...reading,
        relationship: { reading: true, readsYou: true, muted: false, requested: false, approves: false },
      },
      onToggleReading,
    });
    expect(screen.getByTestId('profile-follow')).toHaveTextContent('Reading');
  });

  it('opens the relationship menu from Reading or Read back, but Be a reader acts at once', async () => {
    const onToggleReading = jest.fn();
    const onOpenRelationship = jest.fn();
    await renderView({ data: page('dale-id', false), onToggleReading, onOpenRelationship });
    await fireEvent.press(screen.getByTestId('profile-follow'));
    expect(onToggleReading).toHaveBeenCalledTimes(1);
    expect(onOpenRelationship).not.toHaveBeenCalled();

    await renderView({ data: page('dale-id', true), onToggleReading, onOpenRelationship });
    await fireEvent.press(screen.getByTestId('profile-follow'));
    expect(onOpenRelationship).toHaveBeenCalledTimes(1);

    const notReader = page('dale-id', false);
    await renderView({
      data: { ...notReader, relationship: { ...notReader.relationship, reading: true } },
      onToggleReading,
      onOpenRelationship,
    });
    await fireEvent.press(screen.getByTestId('profile-follow'));
    expect(onOpenRelationship).toHaveBeenCalledTimes(2);
    expect(onToggleReading).toHaveBeenCalledTimes(1);
  });

  it('tags someone on your Close friends list', async () => {
    await renderView({ data: page('dale-id', true), closeFriend: true });
    expect(screen.getByTestId('profile-close-friend')).toHaveTextContent('Close friend', withoutIcons);
    await renderView({ data: page('dale-id', true) });
    expect(screen.queryByTestId('profile-close-friend')).toBeNull();
  });

  it('keeps Invite friends, Stickers and Settings behind the menu button on your own profile only', async () => {
    const menu = { onOpenStickers: jest.fn(), onOpenInvite: jest.fn(), onSettings: jest.fn(), invitesLeft: 3 };
    await renderView({ data: page('mika-id', false), ...menu });
    // Nothing sits between the bio and the tabs any more, so the grid starts higher.
    expect(screen.queryByRole('button', { name: 'Stickers' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Invite friends/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Menu' })).toBeTruthy();
    await renderView({ data: page('dale-id', false), ...menu });
    expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  });

  it('shows a Together tab on your own profile always, on others only when they share some (0177)', async () => {
    const tagged = {
      moment_id: 't1',
      jar_id: 'jar-dale',
      author_id: 'dale-id',
      author_username: 'dale',
      author_name: 'Dale Santos',
      slot: 'whereami' as const,
      local_date: '2026-11-07',
      tz: 'Asia/Manila',
      captured_at: null,
      added_at: '2026-11-07T01:00:00Z',
      edits: {},
      thumbUrl: null,
    };
    const together = { moments: [tagged], failed: false, onRetry: jest.fn() };
    const { onOpenMoment } = await renderView({ data: page('mika-id', false), together });
    await fireEvent.press(screen.getByRole('tab', { name: 'Together' }));
    await fireEvent.press(screen.getByTestId('together-moment-t1'));
    expect(onOpenMoment).toHaveBeenCalledWith('t1', 'jar-dale');
    await renderView({ data: page('dale-id', false), together });
    expect(screen.queryByRole('tab', { name: 'Together' })).toBeNull();
    await renderView({ data: { ...page('dale-id', false), togetherCount: 1 }, together });
    expect(screen.getByRole('tab', { name: 'Together' })).toBeTruthy();
  });

  it('opens the profile photo large when tapped, and only when there is one', async () => {
    await renderView({ data: page('dale-id', false) });
    expect(screen.queryByRole('imagebutton', { name: 'View profile photo' })).toBeNull();
    await renderView({
      data: { ...page('dale-id', false), images: { avatar: 'https://example.test/a.jpg', cover: null } },
    });
    expect(screen.queryByTestId('profile-photo-viewer')).toBeNull();
    await fireEvent.press(screen.getByRole('imagebutton', { name: 'View profile photo' }));
    expect(screen.getByRole('image', { name: 'Mika Reyes’s profile photo' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close photo' }));
    expect(screen.queryByTestId('profile-photo-viewer')).toBeNull();
  });

  it('has no follow button on your own profile', async () => {
    await renderView({ data: page('mika-id', false), onToggleReading: jest.fn() });
    expect(screen.queryByTestId('profile-follow')).toBeNull();
  });

  it('says so when another person has shared nothing', async () => {
    await renderView({ data: { ...page('dale-id', false), jars: [] }, onAddMoment: jest.fn() });
    expect(screen.getByTestId('profile-empty')).toHaveTextContent(/^Nothing shared with you yet$/);
    expect(screen.queryByTestId('profile-add-moment')).toBeNull();
  });

  it('opens on Moments with the moments of a jar not published yet, when there is no jar to show (0188)', async () => {
    const shown = moment({ id: 'open-1', jar_id: 'jar-open', slot: 'morning' });
    const { onOpenMoment } = await renderView({
      data: {
        ...page('dale-id', false),
        jars: [],
        moments: [{ jar: { id: 'jar-open', tz: 'Asia/Manila', local_date: '2026-11-15' }, moment: shown }],
      },
      today: '2026-11-15',
    });
    expect(screen.queryByTestId('profile-empty')).toBeNull();
    await fireEvent.press(screen.getByTestId('profile-moment-open-1'));
    expect(onOpenMoment).toHaveBeenCalledWith('open-1', 'jar-open');
    await fireEvent.press(within(screen.getByTestId('profile-tabs')).getByText('Jars'));
    expect(screen.getByTestId('profile-empty')).toHaveTextContent(/^Nothing shared with you yet$/);
  });

  it('offers Add a moment on your own empty grid (D-87)', async () => {
    const onAddMoment = jest.fn();
    await renderView({ data: { ...page('mika-id', false), jars: [] }, onAddMoment });
    expect(screen.getByTestId('profile-empty')).toHaveTextContent(/^No jars yetAdd a moment$/);
    await fireEvent.press(screen.getByRole('button', { name: 'Add a moment' }));
    expect(onAddMoment).toHaveBeenCalledTimes(1);
  });

  it('groups the Moments tab under day headers with the header role (D-146)', async () => {
    const jars = [
      { ...mikaJar, id: 'j15', local_date: '2026-11-15' },
      { ...mikaJar, id: 'j14', local_date: '2026-11-14' },
      { ...mikaJar, id: 'j13', local_date: '2026-11-13' },
      { ...mikaJar, id: 'j02', local_date: '2023-03-02' },
    ];
    const data: ProfilePage = {
      ...page('mika-id', false),
      jars: buildProfileJars(
        jars,
        [
          moment({ id: 'a', jar_id: 'j15', slot: 'morning' }),
          moment({ id: 'b', jar_id: 'j14', slot: 'evening' }),
          moment({ id: 'c', jar_id: 'j13', slot: 'evening' }),
          moment({ id: 'd', jar_id: 'j13', slot: 'morning' }),
          moment({ id: 'e', jar_id: 'j02', slot: 'evening', is_backfilled: true, added_at: '2026-11-15T02:00:00Z' }),
        ],
        'mika-id',
      ),
    };
    await renderView({ data, today: '2026-11-15' });
    await fireEvent.press(screen.getByText('Moments'));
    const list = within(screen.getByTestId('profile-grid-moments'));
    expect(list.getAllByRole('header').map((h) => h.props.children)).toEqual([
      'Today',
      'Yesterday',
      'Fri, Nov 13',
      'Mar 2, 2023',
    ]);
    expect(screen.getByTestId('profile-day-2026-11-13')).toContainElement(screen.getByTestId('profile-moment-c'));
    expect(screen.getByTestId('profile-day-2026-11-13')).toContainElement(screen.getByTestId('profile-moment-d'));
    expect(screen.getByTestId('profile-day-2023-03-02')).toContainElement(screen.getByTestId('profile-moment-e'));
    expect(screen.getByRole('button', { name: '#evening, Nov 13' })).toBeTruthy();
  });

  it('says the profile is not available when RLS returns nothing', async () => {
    await renderView({ data: null });
    expect(screen.getByText('This profile isn’t available')).toBeTruthy();
  });
});
