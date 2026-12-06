import { StyleSheet, View } from 'react-native';

import { TextField, type TextFieldProps } from '@/components/TextField';
import { space } from '@/theme/tokens';

import { MentionSuggestions } from './MentionSuggestions';
import { useMentionInput } from './useMentionInput';

export type MentionCaptionFieldProps = Omit<TextFieldProps, 'styledText' | 'onSelectionChange'>;

/**
 * The caption field with @ mentions (0191): typing @ anywhere in it opens a list of the people the author may
 * tag (mutual readers, close friends first) under the field; picking one writes @username and shows it green.
 * `value` and `onChangeText` stay plain text, as the caption is saved.
 */
export function MentionCaptionField({ value, onChangeText, maxLength, ...field }: MentionCaptionFieldProps) {
  const mention = useMentionInput(value, onChangeText, maxLength);

  return (
    <View style={styles.root}>
      <TextField
        {...field}
        value={value}
        maxLength={maxLength}
        onChangeText={mention.input.onChangeText}
        onSelectionChange={mention.input.onSelectionChange}
        styledText={mention.input.children}
      />
      {mention.people.length > 0 && mention.query !== null ? (
        <MentionSuggestions people={mention.people} query={mention.query} onPick={mention.pick} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The list goes under the field, clear of the toolbar and right above the keyboard (as on X and Instagram).
  root: { gap: space.xs },
});
