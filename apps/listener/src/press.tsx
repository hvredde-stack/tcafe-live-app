import { useState } from "react";
import { Animated, Pressable } from "react-native";
import type { PressableProps, StyleProp, ViewStyle } from "react-native";
import { useMotion } from "./motion";

const Moving = Animated.createAnimatedComponent(Pressable);

/** A button that gives a little under the finger and springs back. */
export function Press({
  style,
  held,
  ...button
}: Omit<PressableProps, "style" | "onPressIn" | "onPressOut"> & {
  style?: StyleProp<ViewStyle>;
  /** Added while the finger is down. */
  held?: StyleProp<ViewStyle>;
}) {
  const motion = useMotion();
  const [size] = useState(() => new Animated.Value(1));
  const [down, setDown] = useState(false);
  const change = (pressed: boolean) => {
    setDown(pressed);
    if (pressed && !motion) return;
    Animated.spring(size, {
      toValue: pressed ? 0.94 : 1,
      speed: 50,
      bounciness: pressed ? 0 : 8,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Moving
      {...button}
      onPressIn={() => change(true)}
      onPressOut={() => change(false)}
      style={[style, down && held, { transform: [{ scale: size }] }]}
    />
  );
}
