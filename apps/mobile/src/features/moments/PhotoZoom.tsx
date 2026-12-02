import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';
import { scheduleOnRN } from 'react-native-worklets';

import { useReduceMotion } from '@/lib/useReduceMotion';
import { colors, motion } from '@/theme/tokens';

// Pinch to zoom a timeline photo (Joff), as on Instagram: while two fingers pinch, a copy of the photo is drawn above
// the whole screen (on iOS the tab bar too, as toasts are), following the fingers, over a dimmed page; letting go
// brings it back to its place.

/** How far a photo zooms in; it never shrinks below its size in the feed. */
const MAX_ZOOM = 3;
/** The page behind is fully dimmed by this much zoom. */
const DIM_AT = 1.6;

type ViewRef = ComponentRef<typeof View>;

type Frame = { x: number; y: number; width: number; height: number };

export type PhotoZoom = {
  /** Two fingers went down on `photo` at the focal point (`focalX`, `focalY`, in the photo's own points). */
  begin: (
    content: ReactNode,
    photo: RefObject<ViewRef | null>,
    focalX: number,
    focalY: number,
    onDone: () => void,
  ) => void;
  /** The pinch moved: its scale and focal point, in the photo's own points. */
  move: (scale: number, focalX: number, focalY: number) => void;
  /** The fingers lifted: the photo goes back to its place, then `onDone` from `begin` runs. */
  end: () => void;
};

/** The timeline's zoom, for its photos; none outside the Moments timeline. */
export const PhotoZoomContext = createContext<PhotoZoom | null>(null);

type Shown = { content: ReactNode; frame: Frame };

/**
 * Owns the zoom for one screen: give `api` to its photos through `PhotoZoomContext`, render `layer` last so it sits
 * above everything, and stop the list scrolling while `zooming`.
 */
export function usePhotoZoomHost() {
  const reduceMotion = useReduceMotion();
  const layerRef = useRef<ViewRef>(null);
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const [shown, setShown] = useState<Shown | null>(null);
  const [zooming, setZooming] = useState(false);
  // Where the pinch started and the photo's size; read on every move, so kept out of React state.
  const gesture = useRef({ originX: 0, originY: 0, width: 0, height: 0, onDone: () => {} });

  const finish = useCallback(() => {
    setShown(null);
    setZooming(false);
    gesture.current.onDone();
  }, []);

  const api = useMemo<PhotoZoom>(
    () => ({
      begin: (content, photo, focalX, focalY, onDone) => {
        scale.set(1);
        tx.set(0);
        ty.set(0);
        gesture.current = { originX: focalX, originY: focalY, width: 0, height: 0, onDone };
        setZooming(true);
        // The copy is placed over the photo, measured against the layer it is drawn in: the window itself on iOS.
        photo.current?.measureInWindow((x, y, width, height) => {
          const place = (lx: number, ly: number) => {
            gesture.current.width = width;
            gesture.current.height = height;
            setShown({ content, frame: { x: x - lx, y: y - ly, width, height } });
          };
          if (layerRef.current) layerRef.current.measureInWindow(place);
          else place(0, 0);
        });
      },
      move: (pinch, focalX, focalY) => {
        const g = gesture.current;
        if (g.width === 0) return;
        const k = Math.min(MAX_ZOOM, Math.max(1, pinch));
        // The point under the fingers when they went down stays under them: it is scaled about the photo's centre,
        // then moved by however far the fingers have moved together.
        tx.set(focalX - g.originX + (g.originX - g.width / 2) * (1 - k));
        ty.set(focalY - g.originY + (g.originY - g.height / 2) * (1 - k));
        scale.set(k);
      },
      end: () => {
        if (reduceMotion) {
          finish();
          return;
        }
        const back = { duration: motion.base };
        tx.set(withTiming(0, back));
        ty.set(withTiming(0, back));
        scale.set(
          withTiming(1, back, (done) => {
            if (done) scheduleOnRN(finish);
          }),
        );
      },
    }),
    [finish, reduceMotion, scale, tx, ty],
  );

  const zoomed = shown ? <ZoomedPhoto shown={shown} scale={scale} tx={tx} ty={ty} /> : null;
  const layer =
    Platform.OS === 'ios' ? (
      zoomed && (
        <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {zoomed}
          </View>
        </FullWindowOverlay>
      )
    ) : (
      <View ref={layerRef} style={StyleSheet.absoluteFill} pointerEvents="none" collapsable={false}>
        {zoomed}
      </View>
    );
  return { api, layer, zooming };
}

function ZoomedPhoto({
  shown,
  scale,
  tx,
  ty,
}: {
  shown: Shown;
  scale: SharedValue<number>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
}) {
  const dim = useAnimatedStyle(() => ({ opacity: Math.min(1, (scale.value - 1) / (DIM_AT - 1)) }));
  const photo = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));
  const { frame } = shown;
  return (
    <View style={StyleSheet.absoluteFill} testID="moments-zoom">
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dim]} />
      <Animated.View
        style={[styles.photo, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }, photo]}
      >
        {shown.content}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: colors.scrim },
  photo: { position: 'absolute' },
});
