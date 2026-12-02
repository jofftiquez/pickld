import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMentions, type TriggersConfig } from 'react-native-controlled-mentions';

import { TextField, type TextFieldProps } from '@/components/TextField';
import { fontFamilies } from '@/theme/fontFamilies';
import { colors, space } from '@/theme/tokens';

import { MentionSuggestions } from './MentionSuggestions';
import { toMarkup, toPlain } from './mentionMarkup';
import { useTaggablePeople } from './useTaggablePeople';

export type MentionCaptionFieldProps = Omit<TextFieldProps, 'styledText' | 'onSelectionChange'>;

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
 * The caption field with @ mentions (0191): typing @ anywhere in it opens a list of the people the author may
 * tag (mutual readers, close friends first) under the field; picking one writes @username and shows it green.
 * `value` and `onChangeText` stay plain text, as the caption is saved.
 */
export function MentionCaptionField({ value, onChangeText, maxLength, ...field }: MentionCaptionFieldProps) {
  const [markup, setMarkup] = useState(() => toMarkup(value));
  // The caption changed outside the field (a draft loaded): start again from its words.
  if (toPlain(markup) !== value) setMarkup(toMarkup(value));
  const { textInputProps, triggers: typed } = useMentions({
    value: markup,
    onChange: (next) => {
      const plain = toPlain(next);
      // Picking a long name can't push the caption past its limit.
      if (maxLength !== undefined && plain.length > maxLength) return;
      setMarkup(next);
      onChangeText(plain);
    },
    triggersConfig: triggers,
  });
  const keyword = typed.mention.keyword;
  const query = keyword !== undefined && TYPING.test(keyword) ? keyword : null;
  const people = useTaggablePeople(query ?? '', { enabled: query !== null, limit: 8 });
  const list = query !== null ? (people.data ?? []) : [];

  return (
    <View style={styles.root}>
      <TextField
        {...field}
        value={value}
        maxLength={maxLength}
        onChangeText={textInputProps.onChangeText}
        onSelectionChange={textInputProps.onSelectionChange}
        styledText={textInputProps.children}
      />
      {list.length > 0 && query !== null ? (
        <MentionSuggestions
          people={list}
          query={query}
          onPick={(person) => typed.mention.onSelect({ id: person.username, name: person.username })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The list goes under the field, clear of the toolbar and right above the keyboard (as on X and Instagram).
  root: { gap: space.xs },
});
