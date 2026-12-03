import { useEffect, useRef } from 'react';
import { Keyboard, type EmitterSubscription } from 'react-native';

/**
 * For a field's onFocus: runs `scroll` once the keyboard is up, or right away when it already is. A ScrollView with
 * `automaticallyAdjustKeyboardInsets` resets its offset while the keyboard rises (more than once, as the suggestions
 * bar settles), which stops a scroll started earlier, so a screen that brings more than the field into view (the
 * editor's panel, the bio and what follows it) waits for the keyboard to finish.
 */
export function useAfterKeyboard(): (scroll: () => void) => void {
  const pending = useRef<EmitterSubscription | null>(null);
  useEffect(() => () => pending.current?.remove(), []);
  return (scroll) => {
    pending.current?.remove();
    if (Keyboard.isVisible()) {
      scroll();
      return;
    }
    pending.current = Keyboard.addListener('keyboardDidShow', () => {
      pending.current?.remove();
      scroll();
    });
  };
}
