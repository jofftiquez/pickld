import { act, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { IntroArt, JAR_DONE } from '../IntroArt';

// The shared stand-in (animations land at once), with Reduce Motion switchable per test.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('@/features/edit/__tests__/reanimatedStandIn'),
  __esModule: true,
  default: jest.requireActual<{ default: object }>('@/features/edit/__tests__/reanimatedStandIn').default,
  useReducedMotion: jest.fn(() => false),
}));

const hidden = { includeHiddenElements: true };
const SLOT_NAMES = [
  '#whereami',
  '#mebusywith',
  '#whoamiwith',
  '#ootd',
  '#selfie',
  '#morning',
  '#afternoon',
  '#evening',
];

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});
afterEach(() => {
  jest.useRealTimers();
});

describe('IntroArt', () => {
  it('page 1: every slot ends filled with a photo and keeps its name on it', async () => {
    await render(<IntroArt step={1} />);
    // Each name shows twice: on the empty tile, and over the photo that fills it.
    for (const name of SLOT_NAMES) expect(screen.getAllByText(name, hidden)).toHaveLength(2);
  });

  it('page 2: the pill counts up from 0 to 8 as the jar fills, and "Added later" shows', async () => {
    await render(<IntroArt step={2} />);
    expect(screen.getByText('0 of 8 moments', hidden)).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(JAR_DONE);
    });
    expect(screen.getByText('8 of 8 moments', hidden)).toBeTruthy();
    expect(screen.getAllByTestId('jar-layer', hidden)).toHaveLength(8);
    expect(screen.getByText('Added later', hidden)).toBeTruthy();
  });

  it('page 2 with Reduce Motion: the jar is full from the first frame', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await render(<IntroArt step={2} />);
    expect(screen.getByText('8 of 8 moments', hidden)).toBeTruthy();
    expect(screen.getAllByTestId('jar-layer', hidden)).toHaveLength(8);
  });

  it('page 3: the sticker, bubble and the three promises', async () => {
    await render(<IntroArt step={3} />);
    for (const text of [
      'Real ako',
      'no filter, no sleep',
      'No beauty filters',
      'Private moments',
      'You pick who reads',
    ])
      expect(screen.getByText(text, hidden)).toBeTruthy();
  });

  it('stays hidden from screen readers', async () => {
    await render(<IntroArt step={3} />);
    expect(screen.queryByText('Real ako')).toBeNull();
  });
});
