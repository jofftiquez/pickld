import { fireEvent, render, screen } from '@testing-library/react-native';

import type { NotificationRow } from '../notificationsModel';
import { NotificationsView, type NotificationsViewProps } from '../NotificationsView';
import type { NotificationsData } from '../useNotifications';
import { withoutIcons } from '@/components/__tests__/testUtils';

const insets = { top: 0, right: 0, bottom: 0, left: 0 };
const NOW = new Date('2026-11-12T07:00:00Z');
const mika = { id: 'm', username: 'mika', display_name: 'Mika Reyes' };
const aya = { id: 'a', username: 'aya', display_name: 'Aya' };
const jun = { id: 'j', username: 'jun', display_name: 'Jun' };

function row(over: Partial<NotificationRow> & Pick<NotificationRow, 'id' | 'type'>): NotificationRow {
  return {
    read_at: null,
    created_at: '2026-11-12T06:48:00Z',
    jar_id: null,
    moment_id: null,
    comment_id: null,
    actor: null,
    jar: null,
    comment: null,
    ...over,
  };
}

async function setup(over: Partial<NotificationsViewProps> = {}, data: Partial<NotificationsData> = {}) {
  const props: NotificationsViewProps = {
    data: {
      rows: [
        row({ id: '1', type: 'new_reader', actor: mika }),
        row({ id: '2', type: 'like', actor: aya, jar_id: 'j1', jar: { local_date: '2026-11-08' } }),
        row({ id: '3', type: 'like', actor: jun, jar_id: 'j1', jar: { local_date: '2026-11-08' } }),
      ],
      avatars: {},
      thumbs: {},
      jarMoment: {},
      reading: [],
      tagAnswers: {},
      ...data,
    },
    reminderSlot: 'afternoon',
    now: NOW,
    tz: 'Asia/Manila',
    insets,
    onClose: jest.fn(),
    onRefresh: jest.fn(),
    onCapture: jest.fn(),
    onOpen: jest.fn(),
    onFollow: jest.fn(),
    locale: 'en-US',
    ...over,
  };
  await render(<NotificationsView {...props} />);
  return props;
}

describe('NotificationsView', () => {
  it('chips show one kind at a time; with a single kind there are none', async () => {
    const tag = row({ id: '4', type: 'tag', actor: aya, jar_id: 'j1', moment_id: 'mo1' });
    const comment = row({
      id: '5',
      type: 'comment',
      actor: jun,
      jar_id: 'j1',
      comment: { body: 'Nice', jar_id: 'j1' },
    });
    await setup({}, { rows: [tag, comment] });
    expect(screen.getByRole('radio', { name: 'All' }).props.accessibilityState).toEqual({ checked: true });
    expect(screen.queryByRole('radio', { name: 'Requests' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Mentions' }));
    expect(screen.getByText(/tagged you in a moment/, withoutIcons)).toBeTruthy();
    expect(screen.queryByText(/commented/, withoutIcons)).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
    expect(screen.getByText(/commented/, withoutIcons)).toBeTruthy();

    await setup({}, { rows: [tag] });
    expect(screen.queryByTestId('notifications-filters')).toBeNull();
  });

  it('opens the related screen when a row is tapped', async () => {
    const props = await setup();
    await fireEvent.press(screen.getByLabelText('Unread, Aya and Jun liked your Sunday, 12m'));
    expect(props.onOpen).toHaveBeenCalledWith({ pathname: '/jar/[id]', params: { id: 'j1' } });
    await fireEvent.press(screen.getByLabelText('Unread, Mika Reyes started reading your days, 12m'));
    expect(props.onOpen).toHaveBeenCalledWith({ pathname: '/u/[username]', params: { username: 'mika' } });
  });

  it('counts the people who liked, not the likes: one alone has no "and 0 others"', async () => {
    const moment = { jar_id: 'j1', moment_id: 'mo1', jar: { local_date: '2026-11-08' } };
    const jar2 = { jar_id: 'j2', jar: { local_date: '2026-11-09' } };
    await setup(
      {},
      {
        rows: [
          row({ id: '1', type: 'like', actor: aya, ...moment }),
          row({ id: '2', type: 'like', actor: aya, ...moment }),
          row({ id: '3', type: 'like', actor: aya, ...jar2 }),
          row({ id: '4', type: 'like', actor: jun, ...jar2 }),
          row({ id: '5', type: 'like', actor: mika, ...jar2 }),
        ],
      },
    );
    expect(screen.getByLabelText('Unread, Aya liked your moment, 12m')).toBeTruthy();
    expect(screen.getByLabelText('Unread, Aya and 2 others liked your Monday, 12m')).toBeTruthy();
  });

  it('offers Read back to a new reader the viewer does not read yet, and not once they do', async () => {
    const props = await setup();
    await fireEvent.press(screen.getByTestId('notification-follow'));
    expect(props.onFollow).toHaveBeenCalledWith(expect.objectContaining({ type: 'new_reader' }));
    await setup({}, { reading: ['m'] });
    expect(screen.queryByTestId('notification-follow')).toBeNull();
  });

  it('says who joined with an invite, and offers to read them when the viewer does not yet (0135)', async () => {
    const props = await setup({}, { rows: [row({ id: '9', type: 'invite_joined', actor: mika })] });
    expect(screen.getByLabelText('Unread, Mika Reyes joined with your invite. Say hi?, 12m')).toBeTruthy();
    expect(screen.getByText('Be a reader')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('notification-follow'));
    expect(props.onFollow).toHaveBeenCalledWith(expect.objectContaining({ type: 'invite_joined' }));
  });

  it('answers a tag from its row, and says once it is on the profile (0191)', async () => {
    const tag = row({ id: '7', type: 'tag', actor: aya, jar_id: 'j1', moment_id: 'm1' });
    const onTagAnswer = jest.fn();
    await setup({ onTagAnswer }, { rows: [tag] });
    await fireEvent.press(screen.getByLabelText('Add Aya’s moment to your profile'));
    expect(onTagAnswer).toHaveBeenLastCalledWith(expect.objectContaining({ momentId: 'm1' }), true);
    await fireEvent.press(screen.getByLabelText('Remove your tag from Aya’s moment'));
    expect(onTagAnswer).toHaveBeenLastCalledWith(expect.objectContaining({ momentId: 'm1' }), false);

    await setup({ onTagAnswer }, { rows: [tag], tagAnswers: { m1: 'approved' } });
    expect(screen.getByTestId('notification-tag-added')).toHaveTextContent(/On your profile/, withoutIcons);
    expect(screen.queryByTestId('notification-tag-add')).toBeNull();
    // The author took it back: nothing left to answer.
    await setup({ onTagAnswer }, { rows: [tag], tagAnswers: { m1: 'declined' } });
    expect(screen.queryByTestId('notification-tag-add')).toBeNull();
    expect(screen.queryByTestId('notification-tag-added')).toBeNull();
  });

  it('pins the reminder card only while the slot is empty, and Capture opens that slot', async () => {
    const props = await setup();
    await fireEvent.press(screen.getByLabelText('Capture your #afternoon'));
    expect(props.onCapture).toHaveBeenCalledWith('afternoon');
    await setup({ reminderSlot: null });
    expect(screen.queryByTestId('notifications-reminder')).toBeNull();
  });

  it('shows the empty state, with the pull-to-refresh hint, when there is nothing (D-87)', async () => {
    await setup({}, { rows: [] });
    expect(screen.getByTestId('notifications-empty')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'No notifications yet' })).toBeTruthy();
    // The title says it all; no line repeats it.
    expect(screen.getByTestId('notifications-empty')).toHaveTextContent(
      /^No notifications yetPull down to refresh$/,
      withoutIcons,
    );
    expect(screen.getByTestId('notifications-empty-refresh-hint')).toHaveTextContent(
      'Pull down to refresh',
      withoutIcons,
    );
  });
});
