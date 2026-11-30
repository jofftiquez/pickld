import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from 'expo-apple-authentication';
import { StyleSheet, View } from 'react-native';

import { radius, sizes } from '@/theme/tokens';

const DISABLED_OPACITY = 0.5;

export type AppleButtonProps = {
  /** Sign up says "Continue with Apple", sign in "Sign in with Apple"; Apple localizes both. */
  mode: 'signUp' | 'signIn';
  onPress: () => void;
  disabled?: boolean;
  testID?: string;
};

/** Apple's own Sign in with Apple button: black, with Apple's logo and wording (Apple's guidelines). */
export function AppleButton({ mode, onPress, disabled = false, testID }: AppleButtonProps) {
  return (
    <View
      pointerEvents={disabled ? 'none' : 'auto'}
      accessibilityState={{ disabled }}
      style={[styles.wrap, disabled ? { opacity: DISABLED_OPACITY } : null]}
    >
      <AppleAuthenticationButton
        buttonType={mode === 'signUp' ? AppleAuthenticationButtonType.CONTINUE : AppleAuthenticationButtonType.SIGN_IN}
        buttonStyle={AppleAuthenticationButtonStyle.BLACK}
        cornerRadius={sizes.buttonPrimary / 2}
        onPress={onPress}
        testID={testID}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch', borderRadius: radius.pill },
  button: { height: sizes.buttonPrimary, alignSelf: 'stretch' },
});
