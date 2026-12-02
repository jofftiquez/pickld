import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { PRESSED_OPACITY } from '@/components/BaseButton';
import { Icon } from '@/components/Icon';
import { textStyle } from '@/theme/text';
import { colors, radius, shadow, sizes, space } from '@/theme/tokens';

import type { TaggablePerson } from './useTaggablePeople';

export type MentionSuggestionsProps = {
  people: readonly TaggablePerson[];
  /** What was typed after the @, bolded where a username starts with it. */
  query: string;
  onPick: (person: TaggablePerson) => void;
};

/**
 * The @ list (0191; as on Instagram and X): people the author may tag, close friends first and starred, each
 * with their photo, name and @username. It sits under the caption field, above the keyboard: three rows show and
 * the rest scroll.
 */
export function MentionSuggestions({ people, query, onPick }: MentionSuggestionsProps) {
  const { t } = useTranslation();
  return (
    <ScrollView
      style={styles.list}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      accessibilityLabel={t('edit.mentionSuggestions')}
      testID="editor-caption-mentions"
    >
      {people.map((person) => {
        const starts = query.length > 0 && person.username.toLowerCase().startsWith(query.toLowerCase());
        return (
          <Pressable
            key={person.id}
            onPress={() => onPick(person)}
            accessibilityRole="button"
            accessibilityLabel={t(person.closeFriend ? 'edit.mentionSuggestionClose' : 'edit.mentionSuggestion', {
              name: person.displayName,
              username: person.username,
            })}
            testID={`editor-caption-mention-${person.username}`}
          >
            {({ pressed }) => (
              <View style={[styles.person, pressed ? { opacity: PRESSED_OPACITY } : null]}>
                <Avatar name={person.displayName} uri={person.avatarUrl} size="sm" decorative />
                <View style={styles.names}>
                  <Text style={[textStyle('bodyMedium', '700'), styles.name]} numberOfLines={1}>
                    {person.displayName}
                  </Text>
                  <Text style={[textStyle('bodySmall'), styles.username]} numberOfLines={1}>
                    @
                    {starts ? (
                      <>
                        <Text style={[textStyle('bodySmall', '700'), styles.name]}>
                          {person.username.slice(0, query.length)}
                        </Text>
                        {person.username.slice(query.length)}
                      </>
                    ) : (
                      person.username
                    )}
                  </Text>
                </View>
                {person.closeFriend ? <Icon name="star" color="brandLink" size={16} filled /> : null}
              </View>
            )}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Three rows and a half, so a fourth one peeks out and says the list scrolls.
  list: {
    maxHeight: 3.5 * (sizes.minTap + space.xs) + space.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.mentionList,
    borderWidth: 1,
    borderColor: colors.divider,
    ...shadow.card,
  },
  content: { paddingVertical: space.xs },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: sizes.minTap + space.xs,
    paddingHorizontal: space.md,
  },
  names: { flex: 1, minWidth: 0 },
  name: { color: colors.ink },
  username: { color: colors.muted },
});
