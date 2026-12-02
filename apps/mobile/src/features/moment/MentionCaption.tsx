import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

import { fontFamilies } from '@/theme/fontFamilies';
import { colors } from '@/theme/tokens';

import { captionParts, type MomentTag } from './momentTags';

export type MentionCaptionProps = {
  caption: string;
  /** Tags the viewer may see on this moment (0172): only these @names link. */
  tags: readonly MomentTag[];
  onOpenProfile?: (username: string) => void;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  testID?: string;
};

/** A caption whose tagged @names open the person's profile (0191); every other word stays plain text. */
export function MentionCaption({ caption, tags, onOpenProfile, style, numberOfLines, testID }: MentionCaptionProps) {
  return (
    <Text style={style} numberOfLines={numberOfLines} testID={testID}>
      {captionParts(caption, tags).map((part, i) =>
        part.kind === 'mention' && part.tag && onOpenProfile ? (
          <Text
            key={i}
            style={styles.mention}
            onPress={() => part.tag && onOpenProfile(part.tag.username)}
            accessibilityRole="link"
            testID={`${testID ?? 'caption'}-mention-${part.tag.username}`}
          >
            {part.text}
          </Text>
        ) : (
          part.text
        ),
      )}
    </Text>
  );
}

const styles = StyleSheet.create({
  mention: { color: colors.brandLink, fontFamily: fontFamilies.bold },
});
