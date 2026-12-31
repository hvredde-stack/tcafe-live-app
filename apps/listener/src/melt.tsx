import { useRef, useState } from "react";
import { Animated, Easing, StyleSheet } from "react-native";
import type { View } from "react-native";
import { captureRef, releaseCapture } from "react-native-view-shot";
import { useMotion } from "./motion";

/**
 * Lets the whole screen melt into its next look: a picture of the old one lies
 * on top and fades away. Without the picture the change is just at once.
 */
export function useMelt() {
  const motion = useMotion();
  const page = useRef<View>(null);
  const [old, setOld] = useState("");
  const [seen] = useState(() => new Animated.Value(1));
  const busy = useRef(false);
  /** The change that waits until the picture covers the screen. */
  const due = useRef<(() => void) | null>(null);

  const melt = async (change: () => void) => {
    if (!motion) return change();
    if (busy.current) {
      // Pressed again: only the last change counts.
      if (due.current) due.current = change;
      else change();
      return;
    }
    busy.current = true;
    due.current = change;
    try {
      const picture = await captureRef(page, { format: "jpg", quality: 0.9 });
      seen.setValue(1);
      setOld(picture);
    } catch {
      busy.current = false;
      settle();
    }
  };
  const settle = () => {
    due.current?.();
    due.current = null;
  };
  const gone = () => {
    if (old) releaseCapture(old);
    setOld("");
    busy.current = false;
  };
  const covered = () => {
    settle();
    Animated.timing(seen, {
      ...{ toValue: 0, duration: 450, delay: 50 },
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(gone);
  };
  const cover = old ? (
    <Animated.Image
      source={{ uri: old }}
      style={[StyleSheet.absoluteFill, { opacity: seen }]}
      fadeDuration={0}
      onLoad={covered}
      onError={() => {
        settle();
        gone();
      }}
      accessible={false}
    />
  ) : null;
  return { page, melt, cover };
}
