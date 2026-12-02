import type { ComponentRef, ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';
import { useLargeText } from '@/lib/useLargeText';

export type TextFieldProps = {
  /** Visible label above the field; also its spoken name. Already translated. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  /** Typing is finished: the field lost focus or Return was pressed. */
  onEndEditing?: () => void;
  /** The field got focus (the keyboard is coming up). */
  onFocus?: () => void;
  /** Shows "n / max" under the field and stops input past max. */
  maxLength?: number;
  /** Multi-line bio-style field (74 px tall). */
  multiline?: boolean;
  placeholder?: string;
  accessibilityHint?: string;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  keyboardType?: TextInputProps['keyboardType'];
  autoCorrect?: boolean;
  /** Hides what's typed (a password). */
  secureTextEntry?: boolean;
  /** The keyboard's return key: `returnKeyType` names it and `onSubmitEditing` runs when it's pressed. */
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: () => void;
  /** What Return does; `blurAndSubmit` on a multi-line field closes the keyboard instead of adding a line. */
  submitBehavior?: TextInputProps['submitBehavior'];
  /** Focus the field (and show the keyboard) when it appears. */
  autoFocus?: boolean;
  testID?: string;
  /** Shown inside the field on the right, such as "✓ Available" (About). */
  trailing?: ReactNode;
  /** The input, to focus it later (the editor's New text). */
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
  onSelectionChange?: TextInputProps['onSelectionChange'];
  /** The text drawn with its own styles (the caption's green @names); `value` still counts its characters. */
  styledText?: ReactNode;
};

/** Labelled text input from EditProfile, with an optional character counter. */
export function TextField({
  label,
  value,
  onChangeText,
  onEndEditing,
  onFocus,
  maxLength,
  multiline = false,
  placeholder,
  accessibilityHint,
  autoCapitalize,
  autoComplete,
  keyboardType,
  autoCorrect,
  secureTextEntry,
  returnKeyType,
  onSubmitEditing,
  submitBehavior,
  autoFocus,
  testID,
  trailing,
  inputRef,
  onSelectionChange,
  styledText,
}: TextFieldProps) {
  const { t } = useTranslation();
  const count = value.length;
  // Large text: the trailing status goes under the field, where it can't cover what's typed (D-37).
  const large = useLargeText();
  const inside = trailing && !large;
  return (
    <View style={styles.container}>
      <Text style={[textStyle('label'), styles.label]} importantForAccessibility="no" accessibilityElementsHidden>
        {label}
      </Text>
      <View>
        <TextInput
          ref={inputRef}
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          value={styledText === undefined ? value : undefined}
          onChangeText={onChangeText}
          onSelectionChange={onSelectionChange}
          onEndEditing={onEndEditing}
          onFocus={onFocus}
          maxLength={maxLength}
          multiline={multiline}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          autoCapitalize={autoCapitalize}
          autoComplete={autoComplete}
          keyboardType={keyboardType}
          autoCorrect={autoCorrect}
          secureTextEntry={secureTextEntry}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          submitBehavior={submitBehavior}
          autoFocus={autoFocus}
          textAlignVertical={multiline ? 'top' : 'center'}
          testID={testID}
          style={[
            textStyle('body'),
            styles.input,
            multiline ? styles.multiline : styles.single,
            inside ? styles.withTrailing : null,
          ]}
        >
          {styledText}
        </TextInput>
        {inside ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {trailing && large ? <View style={styles.trailingBelow}>{trailing}</View> : null}
      {maxLength !== undefined ? (
        <Text
          style={[textStyle('caption', '500'), styles.counter]}
          accessibilityLabel={t('forms.characterCount', { count, max: maxLength })}
          accessibilityLiveRegion="polite"
        >
          {`${count} / ${maxLength}`}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6, alignSelf: 'stretch' },
  label: { color: colors.muted },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 14,
  },
  // minHeight so the field grows with 200% text instead of clipping.
  single: { minHeight: sizes.textField },
  multiline: { minHeight: sizes.textArea, paddingTop: space.md, paddingBottom: space.md },
  counter: { alignSelf: 'flex-end', color: colors.muted },
  withTrailing: { paddingRight: sizes.textFieldTrailing },
  trailingBelow: { flexDirection: 'row' },
  trailing: { position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center' },
});
