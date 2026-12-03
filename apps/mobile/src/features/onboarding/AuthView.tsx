import { Image } from 'expo-image';
import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { KeyboardAvoidingView } from '@/components/KeyboardAvoidingView';
import { PrimaryButton } from '@/components/PrimaryButton';
import { RoundIconButton } from '@/components/RoundIconButton';
import { TextField } from '@/components/TextField';
import { hitSlopFor } from '@/lib/hitSlop';
import { useAfterKeyboard } from '@/lib/useAfterKeyboard';
import { maxTextScale, textStyle } from '@/theme/text';
import { colors, radius, sizes, space } from '@/theme/tokens';

import { onboardingPhotos, type OnboardingPhoto } from './photos';
import { AppleButton } from './AppleButton';

export type AuthMode = 'signUp' | 'signIn';

/** The four fanned photos above each form: tilt and how far each sits below the top. */
const FAN: Record<AuthMode, { photo: OnboardingPhoto; rotate: string; top: number }[]> = {
  signUp: [
    { photo: 'morning', rotate: '-6deg', top: 16 },
    { photo: 'ootd', rotate: '4deg', top: 0 },
    { photo: 'food', rotate: '-2deg', top: 16 },
    { photo: 'whoamiwith', rotate: '7deg', top: 2 },
  ],
  signIn: [
    { photo: 'whereami', rotate: '-6deg', top: 16 },
    { photo: 'selfie', rotate: '4deg', top: 0 },
    { photo: 'afternoon', rotate: '-2deg', top: 16 },
    { photo: 'evening', rotate: '7deg', top: 2 },
  ],
};

export type AuthViewProps = {
  mode: AuthMode;
  insets: EdgeInsets;
  email: string;
  onChangeEmail: (email: string) => void;
  /** A sign-in is in flight: buttons are disabled. */
  busy: boolean;
  /** Translated error under the email field. */
  error: string | null;
  onBack: () => void;
  /** Sign in with Apple; null where it isn't available (Android), which leaves email only. */
  onApple: (() => void) | null;
  onSubmitEmail: () => void;
  /** Sign up ↔ Sign in. */
  onSwitchMode: () => void;
  onLegal: (page: 'terms' | 'privacy') => void;
  /** Sign up's invite card (INV-06), under the title in place of the body text. */
  codeCard?: ReactNode;
  /** False hides the photo fan (Sign up with a friend's invite). */
  showFan?: boolean;
  /** Sign in only: the password typed, or null while signing in with an emailed code. */
  password?: string | null;
  onChangePassword?: (password: string) => void;
  /** Sign in only: switches between the emailed code and a password (the App Review account). */
  onTogglePassword?: () => void;
};

/** Sign up and Sign in (FR-ACC-01, FR-ACC-02, FR-PRV-04): Apple (iOS) or a 6-digit email code. Sign in also takes
 * a password, which only an account given one in the Supabase dashboard has (the App Review account). */
export function AuthView({
  mode,
  insets,
  email,
  onChangeEmail,
  busy,
  error,
  onBack,
  onApple,
  onSubmitEmail,
  onSwitchMode,
  onLegal,
  codeCard,
  showFan = true,
  password = null,
  onChangePassword,
  onTogglePassword,
}: AuthViewProps) {
  const { t } = useTranslation();
  const k = mode === 'signUp' ? 'auth.signUp' : 'auth.signIn';
  const withPassword = mode === 'signIn' && password !== null;
  const canSubmit = !busy && email.trim().length > 0 && (!withPassword || password.length > 0);
  // Typing the email or password brings the button under it (and the links below) above the keyboard.
  const scroll = useRef<ScrollViewInstance>(null);
  const reduceMotion = useReducedMotion();
  const afterKeyboard = useAfterKeyboard();
  const showSubmit = () => afterKeyboard(() => scroll.current?.scrollToEnd({ animated: !reduceMotion }));
  return (
    <KeyboardAvoidingView style={styles.screen} testID={mode === 'signUp' ? 'sign-up-screen' : 'sign-in-screen'}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <RoundIconButton icon="back" accessibilityLabel={t('auth.back')} onPress={onBack} testID="auth-back" />
        {showFan ? (
          <View style={styles.fan} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {FAN[mode].map((f, i) => (
              <Image
                key={f.photo}
                source={onboardingPhotos[f.photo]}
                contentFit="cover"
                accessible={false}
                style={[styles.fanPhoto, { marginTop: f.top, transform: [{ rotate: f.rotate }], zIndex: i % 2 }]}
              />
            ))}
          </View>
        ) : null}
        <Text
          maxFontSizeMultiplier={maxTextScale.title}
          accessibilityRole="header"
          style={[textStyle('onboardTitle'), { color: colors.ink }]}
        >
          {t(`${k}.title`)}
        </Text>
        {codeCard ?? <Text style={[textStyle('body'), styles.body]}>{t(`${k}.body`)}</Text>}
        {onApple ? (
          <>
            <View style={styles.providers}>
              <AppleButton mode={mode === 'signUp' ? 'signUp' : 'signIn'} disabled={busy} onPress={onApple} testID="auth-apple" />
            </View>
            <View style={styles.or} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={styles.rule} />
              <Text style={[textStyle('bodyMedium'), { color: colors.muted }]}>{t('auth.or')}</Text>
              <View style={styles.rule} />
            </View>
          </>
        ) : null}
        <TextField
          label={t('auth.email')}
          value={email}
          onChangeText={onChangeEmail}
          placeholder={t('auth.emailPlaceholder')}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          autoCorrect={false}
          onFocus={showSubmit}
          // Send from the keyboard: at large text the button can sit under it.
          returnKeyType={withPassword ? 'next' : 'send'}
          onSubmitEditing={() => {
            if (!withPassword && canSubmit) onSubmitEmail();
          }}
          testID="auth-email"
        />
        {withPassword ? (
          <TextField
            label={t('auth.signIn.password')}
            value={password}
            onChangeText={(v) => onChangePassword?.(v)}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            autoCorrect={false}
            onFocus={showSubmit}
            returnKeyType="go"
            onSubmitEditing={() => {
              if (canSubmit) onSubmitEmail();
            }}
            testID="auth-password"
          />
        ) : null}
        {error ? (
          <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={[textStyle('caption'), styles.error]}>
            {error}
          </Text>
        ) : mode === 'signIn' && !withPassword ? (
          <Text style={[textStyle('caption'), styles.hint]}>{t('auth.signIn.hint')}</Text>
        ) : null}
        <View style={styles.spacer} />
        <PrimaryButton
          label={
            mode === 'signUp'
              ? t('auth.signUp.email')
              : withPassword
                ? t('auth.signIn.submitPassword')
                : t('auth.signIn.send')
          }
          onPress={onSubmitEmail}
          disabled={!canSubmit}
          testID="auth-submit"
        />
        {mode === 'signIn' && onTogglePassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={withPassword ? t('auth.signIn.useCode') : t('auth.signIn.usePassword')}
            onPress={onTogglePassword}
            disabled={busy}
            hitSlop={hitSlopFor(undefined, 24)}
            style={styles.switch}
            testID="auth-password-toggle"
          >
            <Text style={[textStyle('caption'), styles.link]}>
              {withPassword ? t('auth.signIn.useCode') : t('auth.signIn.usePassword')}
            </Text>
          </Pressable>
        ) : null}
        {mode === 'signUp' ? (
          <View style={styles.footer}>
            <Text style={[textStyle('caption'), styles.footerText]}>
              {t('auth.signUp.haveAccount')}{' '}
              <Text accessibilityRole="link" onPress={onSwitchMode} style={styles.link} testID="auth-switch">
                {t('auth.signUp.signIn')}
              </Text>
            </Text>
            <Text style={[textStyle('caption'), styles.footerText]}>
              {t('auth.signUp.agree')}{' '}
              <Text accessibilityRole="link" onPress={() => onLegal('terms')} style={styles.link} testID="auth-terms">
                {t('auth.signUp.terms')}
              </Text>{' '}
              {t('auth.signUp.and')}{' '}
              <Text
                accessibilityRole="link"
                onPress={() => onLegal('privacy')}
                style={styles.link}
                testID="auth-privacy"
              >
                {t('auth.signUp.privacy')}
              </Text>
              .
            </Text>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('auth.signIn.newHere')}
            onPress={onSwitchMode}
            hitSlop={hitSlopFor(undefined, 24)}
            style={styles.switch}
            testID="auth-switch"
          >
            <Text style={[textStyle('bodyMedium', '700'), styles.link]}>{t('auth.signIn.newHere')}</Text>
          </Pressable>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, paddingHorizontal: space.xxl, gap: space.lg },
  fan: { flexDirection: 'row', justifyContent: 'center', marginTop: space.sm, marginBottom: space.xs },
  fanPhoto: {
    width: sizes.authPhoto,
    aspectRatio: 3 / 4,
    marginHorizontal: -space.xs,
    borderRadius: radius.jarTile,
    borderWidth: sizes.photoFrame,
    borderColor: colors.surface,
    backgroundColor: colors.photoPlaceholder,
  },
  body: { color: colors.inkSoft, marginTop: -space.xs },
  providers: { gap: space.md, marginTop: space.xs },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border },
  hint: { color: colors.muted, marginTop: -space.sm },
  error: { color: colors.danger, marginTop: -space.sm },
  spacer: { flex: 1, minHeight: space.lg },
  footer: { alignItems: 'center', gap: space.xs },
  footerText: { color: colors.muted, textAlign: 'center' },
  link: { color: colors.brandLink, textDecorationLine: 'underline' },
  switch: { alignItems: 'center', paddingVertical: space.sm },
});
