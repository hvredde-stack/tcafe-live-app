import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing } from "react-native";

/** False when the phone is set to show less motion. */
export function useMotion() {
  const [motion, setMotion] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((less) =>
      setMotion(!less),
    );
    const changes = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (less) => setMotion(!less),
    );
    return () => changes.remove();
  }, []);
  return motion;
}

/** 0 to 1 again and again at one speed, from `start`. */
export function useRound(ms: number, motion: boolean, start = 0) {
  const [value] = useState(() => new Animated.Value(start));
  useEffect(() => {
    if (!motion) return;
    value.setValue(start);
    const linear = { easing: Easing.linear, useNativeDriver: true };
    const first = Animated.timing(value, {
      ...{ toValue: 1, duration: ms * (1 - start), ...linear },
    });
    const rest = Animated.loop(
      Animated.timing(value, { toValue: 1, duration: ms, ...linear }),
    );
    first.start(({ finished }) => {
      if (!finished) return;
      value.setValue(0);
      rest.start();
    });
    return () => {
      first.stop();
      rest.stop();
    };
  }, [ms, motion, start, value]);
  return value;
}
