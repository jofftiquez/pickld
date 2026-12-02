// The caption field keeps picked people as react-native-controlled-mentions markup, `{@}[username](username)`,
// so it can draw them green and find the @word being typed outside them. Captions are saved and read as plain
// text with @username (0172 caption_mentioned), so the field turns one into the other at its edges.
import { replaceTriggerValues } from 'react-native-controlled-mentions';

// As caption_mentioned (0172) and captionParts: an @ not stuck to a word, then 3 to 20 letters, digits, dots
// and underscores.
const MENTION = /(^|[^A-Za-z0-9._@])@([A-Za-z0-9._]{3,20})/g;

/** A plain caption with every @username as markup, so names already in it show green. A full stop after a name
 * stays outside it. */
export function toMarkup(caption: string): string {
  return caption.replace(MENTION, (_match, lead: string, word: string) => {
    const name = word.replace(/\.+$/, '');
    return name.length < 3 ? `${lead}@${word}` : `${lead}{@}[${name}](${name})${word.slice(name.length)}`;
  });
}

/** The caption as saved: markup back to @username. */
export function toPlain(markup: string): string {
  return replaceTriggerValues(markup, ({ name }) => `@${name}`);
}
