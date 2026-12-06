import { useState } from 'react';
import { useMentions, type TriggersConfig } from 'react-native-controlled-mentions';

import { fontFamilies } from '@/theme/fontFamilies';
import { colors } from '@/theme/tokens';

import { toMarkup, toPlain } from './mentionMarkup';
import { useTaggablePeople, type TaggablePerson } from './useTaggablePeople';

// Created once, as the library asks. A space ends the @word, so the list closes once a name is done.
const triggers: TriggersConfig<'mention'> = {
  mention: {
    trigger: '@',
    allowedSpacesCount: 0,
    isInsertSpaceAfterMention: true,
    textStyle: { color: colors.brandLink, fontFamily: fontFamilies.bold },
  },
};

// What an @word may hold (0172): letters, digits, dots and underscores, up to 20.
const TYPING = /^[A-Za-z0-9._]{0,20}$/;

/**
 * @ mentions for a text input (0191): the caption field and the comment box. Typing @ anywhere opens a list of the
 * people the writer may tag (mutual readers, close friends first); picking one writes @username and shows it green.
 * `value` and `onChangeText` stay plain text, as captions and comments are saved. Spread `input` onto the TextInput
 * and draw `input.children` inside it in place of `value`.
 */
export function useMentionInput(value: string, onChangeText: (text: string) => void, maxLength?: number) {
  const [markup, setMarkup] = useState(() => toMarkup(value));
  // The text changed outside the input (a draft loaded, a sent comment cleared): start again from its words.
  if (toPlain(markup) !== value) setMarkup(toMarkup(value));
  const { textInputProps, triggers: typed } = useMentions({
    value: markup,
    onChange: (next) => {
      const plain = toPlain(next);
      // Picking a long name can't push the text past its limit.
      if (maxLength !== undefined && plain.length > maxLength) return;
      setMarkup(next);
      onChangeText(plain);
    },
    triggersConfig: triggers,
  });
  const keyword = typed.mention.keyword;
  const query = keyword !== undefined && TYPING.test(keyword) ? keyword : null;
  const people = useTaggablePeople(query ?? '', { enabled: query !== null, limit: 8 });
  return {
    input: {
      onChangeText: textInputProps.onChangeText,
      onSelectionChange: textInputProps.onSelectionChange,
      children: textInputProps.children,
    },
    /** What was typed after the @, or null when no @word is being typed. */
    query,
    /** The people to offer for `query`; empty when there is none. */
    people: query !== null ? (people.data ?? []) : [],
    pick: (person: TaggablePerson) => typed.mention.onSelect({ id: person.username, name: person.username }),
  };
}
