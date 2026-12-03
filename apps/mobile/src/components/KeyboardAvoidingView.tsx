import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView as NativeKeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type KeyboardAvoidingViewProps = {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  testID?: string;
};

/**
 * A screen whose bottom (the comment bar, a footer button) stays above the keyboard on iOS. Use it for what is pinned
 * below a list; fields inside a scrolling form use their ScrollView's `automaticallyAdjustKeyboardInsets` instead.
 *
 * React Native's own view measures the screen from its parent, and in a sheet (Comments) the parent starts some 60 pt
 * below the window's top without saying so (onLayout and measureInWindow both give 0), so it stopped that far short and
 * the bar slid under the keyboard. This one takes the screen to reach the window's bottom, as full screens and iPhone
 * sheets do, so whatever it lacks of the window's height lies above it.
 */
export function KeyboardAvoidingView({ style, children, testID }: KeyboardAvoidingViewProps) {
  const window = useWindowDimensions();
  const [above, setAbove] = useState(0);
  return (
    <NativeKeyboardAvoidingView
      style={style}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={above}
      onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout;
        setAbove(Math.max(0, window.height - y - height));
      }}
      testID={testID}
    >
      {children}
    </NativeKeyboardAvoidingView>
  );
}
