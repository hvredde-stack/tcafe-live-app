import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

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
