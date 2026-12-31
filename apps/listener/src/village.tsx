import { useEffect, useId, useState } from "react";
import { Animated, Easing, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import { useRound } from "./motion";
import { Steam } from "./steam";
import type { Theme } from "./themes";

/** Where the picture of the village lies on the screen. */
export interface Ground {
  left: number;
  top: number;
  wide: number;
  tall: number;
}

/**
 * What moves in the village: steam from the tea cart's kettle, fireflies and
 * the light of the oil lamps at night, egrets on their way home in the evening
 * and butterflies by day.
 */
export function Village({
  id,
  ground,
  motion,
  quiet,
}: {
  id: Theme["id"];
  ground: Ground;
  motion: boolean;
  /** Under a grey sky and in the snow the animals stay at home. */
  quiet: boolean;
}) {
  const { left, top, wide, tall } = ground;
  return (
    <>
      <View
        style={{
          ...{ position: "absolute", left: left + wide * 0.1 },
          ...{
            top: top + tall * 0.29,
            width: wide * 0.07,
            height: tall * 0.13,
          },
        }}
      >
        <Steam rise={7} ms={4300} strength={0.9} />
      </View>
      {!motion ? null : id === "midnight" ? (
        <>
          {flames.map((lamp) => (
            <Flame key={lamp[0]} {...{ lamp, ground }} />
          ))}
          {quiet
            ? null
            : fireflies.map((fly) => (
                <Firefly key={fly[0]} {...{ fly, ground }} />
              ))}
        </>
      ) : quiet ? null : id === "sunset" ? (
        <Egrets ground={ground} />
      ) : (
        butterflies.map((fly) => (
          <Butterfly key={fly[0]} {...{ fly, ground }} />
        ))
      )}
    </>
  );
}

/** Eight places on a loop that ends where it began, as parts of `size`. */
const loop = (size: number, phase: number, twice = 0) =>
  Array.from({ length: 9 }, (_, step) => {
    const angle = (step / 8) * 2 * Math.PI + phase;
    return size * (Math.sin(angle) + twice * Math.sin(2 * angle + 1));
  });
const steps = Array.from({ length: 9 }, (_, step) => step / 8);

/** The oil lamps round the muggu, across and down, and when each begins. */
const flames = [
  [0.278, 0.626, 0],
  [0.645, 0.618, 0.3],
  [0.303, 0.658, 0.55],
  [0.62, 0.65, 0.8],
] as const;

function Flame({
  lamp: [x, y, start],
  ground: { left, top, wide, tall },
}: {
  lamp: (typeof flames)[number];
  ground: Ground;
}) {
  const id = useId();
  const time = useRound(2300 + start * 700, true, start);
  const size = wide * 0.09;
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: left + wide * x - size / 2 },
        ...{ top: top + tall * y - size / 2, width: size, height: size },
        opacity: time.interpolate({
          inputRange: [0, 0.18, 0.31, 0.52, 0.7, 0.84, 1],
          outputRange: [0.75, 1, 0.6, 0.95, 0.68, 1, 0.75],
        }),
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Defs>
          <RadialGradient id={`flame${id}`}>
            <Stop offset={0} stopColor="#ffcf6b" stopOpacity={0.55} />
            <Stop offset={0.45} stopColor="#ff9a33" stopOpacity={0.25} />
            <Stop offset={1} stopColor="#ff9a33" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={12} cy={12} r={12} fill={`url(#flame${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Across and down the picture, how long for a round, and where it begins. */
const fireflies = [
  [0.04, 0.64, 15000, 0.1],
  [0.2, 0.42, 19000, 0.6],
  [0.27, 0.56, 13000, 0.35],
  [0.33, 0.33, 21000, 0.8],
  [0.64, 0.36, 18000, 0.2],
  [0.69, 0.55, 14000, 0.7],
  [0.76, 0.27, 22000, 0.45],
  [0.86, 0.61, 16000, 0.9],
  [0.95, 0.46, 20000, 0.05],
] as const;

function Firefly({
  fly: [x, y, ms, start],
  ground: { left, top, wide, tall },
}: {
  fly: (typeof fireflies)[number];
  ground: Ground;
}) {
  const id = useId();
  const way = useRound(ms, true, start);
  // Its light comes and goes at its own time.
  const glow = useRound(ms / 5.3, true, start);
  const at = (outputRange: number[]) =>
    way.interpolate({ inputRange: steps, outputRange });
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: left + wide * x - 12 },
        ...{ top: top + tall * y - 12, width: 24, height: 24 },
        opacity: glow.interpolate({
          inputRange: [0, 0.3, 0.5, 0.75, 1],
          outputRange: [0.08, 1, 0.85, 0.15, 0.08],
        }),
        transform: [
          { translateX: at(loop(wide * 0.035, start * 9, 0.5)) },
          { translateY: at(loop(tall * 0.05, start * 5, 0.4)) },
        ],
      }}
    >
      <Svg width={24} height={24}>
        <Defs>
          <RadialGradient id={`fly${id}`}>
            <Stop offset={0} stopColor="#fffbd0" />
            <Stop offset={0.14} stopColor="#f3ff8a" />
            <Stop offset={0.28} stopColor="#d9ff5e" stopOpacity={0.55} />
            <Stop offset={1} stopColor="#c6ff4a" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={12} cy={12} r={12} fill={`url(#fly${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** As the fireflies, and the colour. */
const butterflies = [
  [0.14, 0.61, 17000, 0.15, "#ff9d2e"],
  [0.3, 0.52, 23000, 0.55, "#fff7c2"],
  [0.79, 0.6, 19000, 0.85, "#ff7fa8"],
] as const;

function Butterfly({
  fly: [x, y, ms, start, color],
  ground: { left, top, wide, tall },
}: {
  fly: (typeof butterflies)[number];
  ground: Ground;
}) {
  const way = useRound(ms, true, start);
  const flutter = useRound(260 + start * 90, true, start);
  const at = (outputRange: number[]) =>
    way.interpolate({ inputRange: steps, outputRange });
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: left + wide * x - 6 },
        ...{ top: top + tall * y - 6, width: 12, height: 12 },
        transform: [
          { translateX: at(loop(wide * 0.07, start * 9, 0.45)) },
          { translateY: at(loop(tall * 0.055, start * 5, 0.8)) },
          { rotate: "18deg" },
          {
            scaleX: flutter.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [1, 0.25, 1],
            }),
          },
        ],
      }}
    >
      <Svg width={12} height={12} viewBox="0 0 24 24">
        <Path
          d="M12 12C9 3 1 2 2 9c.5 3 5 4 10 3-5 1-8 5-5 9 3 2 5-4 5-9Zm0 0c3-9 11-10 10-3-.5 3-5 4-10 3 5 1 8 5 5 9-3 2-5-4-5-9Z"
          fill={color}
          stroke="#5a3418"
          strokeWidth={1}
        />
        <Ellipse cx={12} cy={12.5} rx={1.1} ry={5} fill="#5a3418" />
      </Svg>
    </Animated.View>
  );
}

/** The one in front, and the others behind it on both sides. */
const flock = [
  [0, 0, 17],
  [15, -8, 16],
  [16, 7, 16],
  [31, -14, 15],
  [33, 13, 15],
  [48, -21, 14],
  [51, 20, 14],
] as const;

/** Egrets fly home from the fields, across the sun, now and then. */
function Egrets({ ground: { left, top, wide, tall } }: { ground: Ground }) {
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const often = Animated.loop(
      Animated.sequence([
        Animated.delay(3500),
        Animated.timing(time, {
          toValue: 1,
          duration: 17000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.delay(9000),
      ]),
    );
    often.start();
    return () => often.stop();
  }, [time]);
  const go = (outputRange: number[]) =>
    time.interpolate({ inputRange: [0, 1], outputRange });
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left, top: top + tall * 0.06 },
        transform: [
          { translateX: go([wide + 10, -90]) },
          { translateY: go([18, -26]) },
        ],
      }}
    >
      {flock.map(([x, y, size], index) => (
        <Bird
          key={x}
          {...{ x, y, size }}
          late={(index * 0.23) % 1}
          color="#fff4e6"
          ms={880}
        />
      ))}
    </Animated.View>
  );
}

export function Bird({
  x,
  y,
  size,
  late,
  color,
  ms = 620,
}: {
  x: number;
  y: number;
  size: number;
  late: number;
  color: string;
  /** For one beat of the wings. */
  ms?: number;
}) {
  const flap = useRound(ms, true, late);
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: x, top: y },
        transform: [
          {
            scaleY: flap.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [1, -0.35, 1],
            }),
          },
        ],
      }}
    >
      <Svg width={size} height={size / 2} viewBox="0 0 24 12">
        <Path
          d="M1 2 Q7 0 12 8 Q17 0 23 2 Q17 3 12 11 Q7 3 1 2 Z"
          fill={color}
        />
      </Svg>
    </Animated.View>
  );
}
