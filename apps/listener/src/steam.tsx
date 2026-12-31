import { Animated, Image, StyleSheet, View } from "react-native";
import type { DimensionValue } from "react-native";
import wisp from "../assets/chai/steam.webp";
import { useMotion, useRound } from "./motion";

/**
 * From the left, how wide and how tall, where in its way it begins, and turned
 * round. Only the small one is turned: two that face each other look like a
 * flame.
 */
const wisps = [
  ["6%", "40%", "88%", 0, false],
  ["42%", "42%", "100%", 0.38, false],
  ["32%", "30%", "64%", 0.7, true],
] as const;

/** Steam from hot tea: wisps that rise, spread and go, one after another. */
export function Steam({
  rise,
  ms = 5600,
  strength = 1,
}: {
  /** How far a wisp rises on its way. */
  rise: number;
  ms?: number;
  strength?: number;
}) {
  const motion = useMotion();
  if (!motion)
    return (
      <View style={[StyleSheet.absoluteFill, { opacity: strength * 0.8 }]}>
        <Image source={wisp} style={[styles.wisp, { left: "18%" }]} />
      </View>
    );
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: strength }]}
    >
      {wisps.map(([left, width, height, start, turned]) => (
        <Wisp
          key={start}
          {...{ left, width, height, start, turned, rise, ms }}
        />
      ))}
    </View>
  );
}

function Wisp({
  left,
  width,
  height,
  start,
  turned,
  rise,
  ms,
}: {
  left: DimensionValue;
  width: DimensionValue;
  height: DimensionValue;
  start: number;
  turned: boolean;
  rise: number;
  ms: number;
}) {
  const way = useRound(ms, true, start);
  const over = (outputRange: number[]) =>
    way.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange });
  const side = turned ? -1 : 1;
  return (
    <Animated.Image
      source={wisp}
      style={[
        styles.wisp,
        {
          ...{ left, width, height, opacity: over([0, 1, 0.75, 0]) },
          transform: [
            { translateY: over([rise * 0.35, 0, -rise * 0.4, -rise]) },
            { translateX: over([0, side * 2, side * -1, side * 5]) },
            { scaleX: over([0.7, 0.95, 1.1, 1.4].map((wide) => wide * side)) },
          ],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  wisp: {
    ...{ position: "absolute", bottom: 0, width: "62%", height: "100%" },
    resizeMode: "stretch",
  },
});
