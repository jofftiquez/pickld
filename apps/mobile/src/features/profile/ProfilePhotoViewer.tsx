import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';

import { RoundIconButton } from '@/components/RoundIconButton';
import { photoSource } from '@/lib/image/photoCache';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { textStyle } from '@/theme/text';
import { colors, motion, radius, sizes, space } from '@/theme/tokens';

/** How far a pinch zooms the photo in. */
const MAX_ZOOM = 3;
/** A drag down this far, or this fast, closes the viewer. */
const CLOSE_DISTANCE = 120;
const CLOSE_VELOCITY = 800;

export type ProfilePhotoViewerProps = {
  visible: boolean;
  /** The avatar URL; the viewer only opens when there is one. */
  uri: string;
  /** Whose photo it is, e.g. "Mika Reyes", for the screen reader. */
  name: string;
  insets: EdgeInsets;
  onClose: () => void;
};

/**
 * A profile photo tapped open (Joff, as on Instagram): the photo large and round over the dimmed profile.
 * Pinch zooms it up to 3× and lets go back to its size; a tap, a drag down or Close shuts it. It fades in and
 * out, which is all it does with Reduce Motion on too.
 */
export function ProfilePhotoViewer({ visible, uri, name, insets, onClose }: ProfilePhotoViewerProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const size = Math.min(sizes.profilePhotoZoom, width - 2 * space.xl);
  const scale = useSharedValue(1);
  const dragY = useSharedValue(0);
  const back = { duration: reduceMotion ? 0 : motion.fast };

  const close = () => {
    scale.set(1);
    dragY.set(0);
    onClose();
  };

  const pinch = usePinchGesture({
    runOnJS: true,
    testID: 'profile-photo-pinch',
    onUpdate: (e) => scale.set(Math.min(MAX_ZOOM, Math.max(1, e.scale))),
    onDeactivate: () => scale.set(withTiming(1, back)),
  });
  const pan = usePanGesture({
    runOnJS: true,
    maxPointers: 1,
    activeOffsetY: [-space.sm, space.sm],
    testID: 'profile-photo-pan',
    onUpdate: (e) => dragY.set(Math.max(0, e.translationY)),
    onDeactivate: (e) => {
      if (!e.canceled && (e.translationY > CLOSE_DISTANCE || e.velocityY > CLOSE_VELOCITY)) close();
      else dragY.set(withTiming(0, back));
    },
  });
  const tap = useTapGesture({ runOnJS: true, testID: 'profile-photo-tap', onActivate: close });
  const gestures = useSimultaneousGestures(pinch, pan, tap);

  const photo = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }, { scale: scale.value }],
  }));
  // The page shows through more as the photo is dragged away.
  const backdrop = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, dragY.value / (CLOSE_DISTANCE * 3)) }));

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
        <GestureDetector gesture={gestures}>
          <View style={styles.stage} testID="profile-photo-viewer">
            <Animated.View
              accessible
              accessibilityRole="image"
              accessibilityLabel={t('profile.photoA11y', { name })}
              style={[styles.photo, { width: size, height: size }, photo]}
            >
              <Image source={photoSource(uri)} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
            </Animated.View>
          </View>
        </GestureDetector>
        <View style={[styles.close, { top: insets.top + space.xl }]}>
          <RoundIconButton
            icon="close"
            variant="glass"
            accessibilityLabel={t('profile.photoClose')}
            onPress={close}
            testID="profile-photo-close"
          />
        </View>
        <Text
          style={[textStyle('bodySmall'), styles.hint, { bottom: insets.bottom + space.xxl }]}
          importantForAccessibility="no"
          accessibilityElementsHidden
        >
          {t('profile.photoHint')}
        </Text>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { backgroundColor: colors.photoViewer },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photo: { borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.brandTint },
  close: { position: 'absolute', right: space.lg },
  hint: { position: 'absolute', left: space.xl, right: space.xl, textAlign: 'center', color: colors.onDarkMuted },
});
