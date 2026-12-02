import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { MentionCaptionField } from '../mention/MentionCaptionField';
import { toMarkup, toPlain } from '../mention/mentionMarkup';
import type { TaggablePerson } from '../mention/useTaggablePeople';

const people: TaggablePerson[] = [
  { id: 'u1', username: 'marco_dl', displayName: 'Marco Dela Cruz', avatarUrl: null, closeFriend: true },
  { id: 'u2', username: 'mae.ty', displayName: 'Mae Ty', avatarUrl: null, closeFriend: false },
];
const asked: string[] = [];
jest.mock('../mention/useTaggablePeople', () => ({
  useTaggablePeople: (query: string, { enabled }: { enabled: boolean }) => {
    if (enabled) asked.push(query);
    return { data: enabled ? people : undefined };
  },
}));

function Field({ start = '' }: { start?: string }) {
  const [caption, setCaption] = useState(start);
  return (
    <>
      <MentionCaptionField label="Caption" value={caption} onChangeText={setCaption} maxLength={40} testID="caption" />
      <Text testID="saved">{caption}</Text>
    </>
  );
}

/** The caption as the screen holds it: plain text, as saved. */
function saved(): unknown {
  return screen.getByTestId('saved').props.children;
}

async function type(text: string, cursor = text.length) {
  const input = screen.getByTestId('caption');
  await fireEvent.changeText(input, text);
  await fireEvent(input, 'selectionChange', { nativeEvent: { selection: { start: cursor, end: cursor } } });
}

beforeEach(() => {
  asked.length = 0;
});

describe('caption @ list', () => {
  it('opens at an @ typed in the middle of the caption, not only at its end', async () => {
    await render(<Field />);
    await type('picnic @ma at the bay', 'picnic @ma'.length);
    expect(screen.getByTestId('editor-caption-mentions')).toBeTruthy();
    expect(asked.at(-1)).toBe('ma');
  });

  it('puts the picked username in place of the @word and saves plain text', async () => {
    await render(<Field />);
    await type('picnic @ma at the bay', 'picnic @ma'.length);
    await fireEvent.press(screen.getByTestId('editor-caption-mention-marco_dl'));
    expect(saved()).toBe('picnic @marco_dl at the bay');
    expect(screen.queryByTestId('editor-caption-mentions')).toBeNull();
  });

  it('adds a space after a name picked at the end, so the list closes', async () => {
    await render(<Field />);
    await type('with @m');
    await fireEvent.press(screen.getByTestId('editor-caption-mention-mae.ty'));
    expect(saved()).toBe('with @mae.ty ');
  });

  it('stays closed for an @ inside a word, such as an email address', async () => {
    await render(<Field />);
    await type('mail me@ma');
    expect(screen.queryByTestId('editor-caption-mentions')).toBeNull();
  });

  it('marks close friends for screen readers', async () => {
    await render(<Field />);
    await type('@');
    expect(screen.getByLabelText('Tag Marco Dela Cruz, @marco_dl, close friend')).toBeTruthy();
    expect(screen.getByLabelText('Tag Mae Ty, @mae.ty')).toBeTruthy();
  });

  it('won’t pick a name that pushes the caption past its limit', async () => {
    await render(<Field />);
    const long = 'a very long caption that is nearly @m'; // 37 of 40
    await type(long);
    await fireEvent.press(screen.getByTestId('editor-caption-mention-marco_dl'));
    expect(saved()).toBe(long);
  });
});

describe('caption markup', () => {
  it('round-trips a saved caption, its @names and the words around them', () => {
    const caption = 'Lunch with @mara.lim and @jun_d. Then @ab, mail me@x.com';
    expect(toPlain(toMarkup(caption))).toBe(caption);
    expect(toMarkup(caption)).toBe('Lunch with {@}[mara.lim](mara.lim) and {@}[jun_d](jun_d). Then @ab, mail me@x.com');
  });
});
