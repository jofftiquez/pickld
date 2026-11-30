import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { RelationshipSheet, type RelationshipSheetProps } from '../RelationshipSheet';
import { withoutIcons } from '@/components/__tests__/testUtils';

jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  useReducedMotion: () => false,
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
}));
jest.mock('react-native-gesture-handler', () => ({
  GestureHandlerRootView: jest.requireActual('react-native').View,
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
jest.mock('@gorhom/bottom-sheet', () => {
  const actual = jest.requireActual('@gorhom/bottom-sheet/mock');
  const { forwardRef, useImperativeHandle } = jest.requireActual<typeof import('react')>('react');
  const Sheet = forwardRef<{ close: () => void }, { onClose: () => void; children: ReactNode }>(
    function Sheet(props, ref) {
      useImperativeHandle(ref, () => ({ close: () => props.onClose() }));
      return <>{props.children}</>;
    },
  );
  return {
    ...actual,
    __esModule: true,
    default: Sheet,
    BottomSheetView: ({ children }: { children: ReactNode }) => children,
    BottomSheetBackdrop: () => null,
    useBottomSheetTimingConfigs: (config: object) => config,
  };
});

async function renderSheet(over: Partial<RelationshipSheetProps>) {
  const handlers = { onClose: jest.fn(), onToggleCloseFriend: jest.fn(), onToggleReading: jest.fn() };
  await render(
    <RelationshipSheet
      visible
      name="Mika Reyes"
      relationship={{ reading: true, readsYou: true, requested: false }}
      closeFriend={false}
      {...handlers}
      {...over}
    />,
  );
  return handlers;
}

describe('RelationshipSheet', () => {
  it('adds a reader to Close friends, and stopping reading closes the sheet first', async () => {
    const { onClose, onToggleCloseFriend, onToggleReading } = await renderSheet({});
    const row = screen.getByTestId('relationship-close-friends');
    expect(row.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
    await fireEvent.press(row);
    expect(onToggleCloseFriend).toHaveBeenCalledWith(true);
    await fireEvent.press(screen.getByText('Stop reading'));
    expect(onClose).toHaveBeenCalled();
    expect(onToggleReading).toHaveBeenCalledTimes(1);
  });

  it('won’t add someone who doesn’t read you, but still takes a listed one off', async () => {
    const notReader = { reading: true, readsYou: false, requested: false };
    const { onToggleCloseFriend } = await renderSheet({ relationship: notReader });
    const row = screen.getByTestId('relationship-close-friends');
    expect(row.props.accessibilityHint).toBe('Only people who read you can be close friends.');
    expect(row.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByTestId('relationship-close-friends'));
    expect(onToggleCloseFriend).not.toHaveBeenCalled();

    const listed = await renderSheet({ relationship: notReader, closeFriend: true });
    await fireEvent.press(screen.getByTestId('relationship-close-friends'));
    expect(listed.onToggleCloseFriend).toHaveBeenCalledWith(false);
  });

  it('offers Read back to a reader you don’t read yet', async () => {
    await renderSheet({ relationship: { reading: false, readsYou: true, requested: false } });
    expect(screen.getByTestId('relationship-readBack')).toHaveTextContent('Read back', withoutIcons);
    expect(screen.queryByText('Stop reading')).toBeNull();
  });
});
