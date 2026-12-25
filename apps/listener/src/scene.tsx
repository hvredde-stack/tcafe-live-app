import { useContext, useEffect, useId, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import type { ImageSourcePropType } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";
import cloudChai from "../assets/scenery/cloud-chai.webp";
import cloudMidnight from "../assets/scenery/cloud-midnight.webp";
import cloudSunset from "../assets/scenery/cloud-sunset.webp";
import groundChai from "../assets/scenery/ground-chai.webp";
import groundMidnight from "../assets/scenery/ground-midnight.webp";
import groundSunset from "../assets/scenery/ground-sunset.webp";
import moon from "../assets/scenery/moon.webp";
import rays from "../assets/scenery/rays.webp";
import sunChai from "../assets/scenery/sun-chai.webp";
import sunSunset from "../assets/scenery/sun-sunset.webp";
import { Look } from "./look";
import { useMotion } from "./motion";

export const pictures = {
  sunset: { ground: groundSunset, cloud: cloudSunset, sun: sunSunset },
  midnight: { ground: groundMidnight, cloud: cloudMidnight, sun: moon },
  chai: { ground: groundChai, cloud: cloudChai, sun: sunChai },
};

/** Where the listener touched the sky; `id` tells touches apart. */
export interface Touch {
  id: number;
  x: number;
  y: number;
}

/** 0 to 1 again and again at one speed, from `start`. */
function useRound(ms: number, motion: boolean, start = 0) {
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

/**
 * The time of day behind Singing chai: a sunset with palms, a village at
 * night or a morning. It ends at `feet`, where Singing chai stands; below are
 * the theme's plain colours, for the words.
 */
export function Scene({ feet, touch }: { feet: number; touch: Touch | null }) {
  const { theme } = useContext(Look);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const motion = useMotion();
  const id = useId();
  const { ground, cloud } = pictures[theme.id];

  const wide = Math.max(width, 380);
  const under = insets.top + 68;
  const whole = (wide * 760) / 1200;
  // On a small phone the hills are lower, clear of the station's name.
  const tall = Math.min(whole, Math.max(whole * 0.8, (feet - under) / 0.58));
  const top = feet - tall * 0.68;
  const hills = Math.max(top + tall * 0.2, under + 40);
  const part = (y: number) => Math.min(1, Math.max(0, y / height));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`air${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={theme.air[0]} />
            <Stop offset={part(hills * 0.55)} stopColor={theme.air[1]} />
            <Stop offset={part(hills)} stopColor={theme.air[2]} />
            <Stop offset={part(feet - 12)} stopColor={theme.sky[1]} />
            <Stop offset={1} stopColor={theme.sky[2]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#air${id})`} />
      </Svg>

      {theme.id === "midnight" ? (
        <Stars width={width} top={insets.top} bottom={hills} motion={motion} />
      ) : null}
      {theme.id === "sunset" ? (
        <Light
          key="sunset"
          picture={sunSunset}
          x={width * 0.23}
          y={Math.max(hills - wide * 0.05, under + wide * 0.13)}
          size={wide * 0.32}
          color="#ffb45e"
          motion={motion}
        />
      ) : theme.id === "midnight" ? (
        <Light
          key="moon"
          picture={moon}
          x={width * 0.17}
          y={under + wide * 0.12}
          size={wide * 0.2}
          color="#cfdcff"
          motion={motion}
        />
      ) : (
        <Light
          key="morning"
          picture={sunChai}
          x={width * 0.17}
          y={under + wide * 0.13}
          size={wide * 0.17}
          color="#fff3b0"
          motion={motion}
          shining
        />
      )}

      <Cloud
        {...{ cloud, width, motion, size: wide * 0.3, y: under, ms: 95000 }}
        start={0.72}
      />
      <Cloud
        {...{ cloud, width, motion, size: wide * 0.2, ms: 70000, start: 0.3 }}
        y={under + (hills - under) * 0.55}
      />
      <Cloud
        {...{ cloud, width, motion, size: wide * 0.15, ms: 120000 }}
        y={under + (hills - under) * 0.3}
        start={0.05}
      />

      <Image
        source={ground}
        resizeMode="stretch"
        style={{
          ...{ position: "absolute", top, left: (width - wide) / 2 },
          ...{ width: wide, height: tall },
        }}
      />
      {motion ? (
        <Visitor
          key={touch?.id ?? 0}
          touch={touch}
          width={width}
          y={under + (hills - under) * 0.4}
        />
      ) : null}
    </View>
  );
}

/** The sun or the moon, with a soft light that breathes. */
function Light({
  picture,
  x,
  y,
  size,
  color,
  motion,
  shining = false,
}: {
  picture: ImageSourcePropType;
  x: number;
  y: number;
  size: number;
  color: string;
  motion: boolean;
  shining?: boolean;
}) {
  const id = useId();
  const breath = useRound(7000, motion);
  const turn = useRound(60000, motion);
  const around = (times: number) => ({
    position: "absolute" as const,
    width: size * times,
    height: size * times,
    left: x - (size * times) / 2,
    top: y - (size * times) / 2,
  });
  return (
    <>
      <Animated.View
        style={[
          around(3.2),
          {
            opacity: breath.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0.65, 1, 0.65],
            }),
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`light${id}`}>
              <Stop offset={0.2} stopColor={color} stopOpacity={0.6} />
              <Stop offset={0.55} stopColor={color} stopOpacity={0.18} />
              <Stop offset={1} stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#light${id})`} />
        </Svg>
      </Animated.View>
      {shining ? (
        <Animated.Image
          source={rays}
          style={[
            around(2.05),
            {
              transform: [
                {
                  rotate: turn.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0deg", "360deg"],
                  }),
                },
              ],
            },
          ]}
        />
      ) : null}
      <Image source={picture} style={around(1.15)} />
    </>
  );
}

/** Drifts from one side to the other and comes back round. */
function Cloud({
  cloud,
  width,
  size,
  y,
  ms,
  start,
  motion,
}: {
  cloud: ImageSourcePropType;
  width: number;
  size: number;
  y: number;
  ms: number;
  start: number;
  motion: boolean;
}) {
  const drift = useRound(ms, motion, start);
  return (
    <Animated.Image
      source={cloud}
      style={{
        ...{ position: "absolute", top: y, width: size },
        ...{ height: (size * 230) / 420, opacity: 0.92 },
        transform: [
          {
            translateX: drift.interpolate({
              inputRange: [0, 1],
              outputRange: [-size, width],
            }),
          },
        ],
      }}
    />
  );
}

/** Across, down and how big, each as a part of the sky. */
const stars = Array.from({ length: 30 }, (_, index) => ({
  x: (index * 0.618034 + 0.07) % 1,
  y: (index * 0.754877 + 0.11) % 1,
  r: 0.8 + ((index * 7) % 5) * 0.28,
}));

function Stars({
  width,
  top,
  bottom,
  motion,
}: {
  width: number;
  top: number;
  bottom: number;
  motion: boolean;
}) {
  const twinkle = useRound(4200, motion);
  // Three groups that take turns.
  return [0, 1, 2].map((group) => (
    <Animated.View
      key={group}
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: twinkle.interpolate({
            inputRange: [0, 0.33, 0.66, 1],
            outputRange: [0, 1, 2, 3].map((step) =>
              step % 3 === group ? 0.35 : 1,
            ),
          }),
        },
      ]}
    >
      <Svg width="100%" height="100%">
        {stars.map(({ x, y, r }, index) =>
          index % 3 === group ? (
            <Circle
              key={index}
              cx={x * width}
              cy={top + y * (bottom - top)}
              r={r}
              fill="#eef3ff"
            />
          ) : null,
        )}
      </Svg>
    </Animated.View>
  ));
}

/** A shooting star at night and birds by day: now and then, and on a touch. */
function Visitor({
  touch,
  width,
  y,
}: {
  touch: Touch | null;
  width: number;
  y: number;
}) {
  const { theme } = useContext(Look);
  const night = theme.id === "midnight";
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    time.setValue(0);
    const fly = Animated.timing(time, {
      toValue: 1,
      duration: night ? 1100 : 9000,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    const back = Animated.timing(time, {
      ...{ toValue: 0, duration: 0, useNativeDriver: true },
    });
    const often = Animated.loop(
      Animated.sequence([Animated.delay(night ? 7000 : 12000), fly, back]),
    );
    if (!touch) often.start();
    else
      fly.start(({ finished }) => {
        if (finished) often.start();
      });
    return () => {
      fly.stop();
      often.stop();
    };
  }, [time, night, touch]);
  const from = touch ?? { x: night ? width * 0.45 : -70, y };
  const go = (outputRange: number[]) =>
    time.interpolate({ inputRange: [0, 1], outputRange });
  if (night)
    return (
      <Animated.View
        style={{
          ...{ position: "absolute", left: from.x, top: from.y },
          opacity: time.interpolate({
            inputRange: [0, 0.1, 0.6, 1],
            outputRange: [0, 1, 1, 0],
          }),
          transform: [
            { translateX: go([0, width * 0.55]) },
            { translateY: go([0, width * 0.2]) },
            { rotate: "20deg" },
          ],
        }}
      >
        <Svg width={90} height={6} style={{ marginLeft: -84, marginTop: -3 }}>
          <Defs>
            <LinearGradient id="tail" x1="0" y1="0" x2="1" y2="0">
              <Stop offset={0} stopColor="#fff" stopOpacity={0} />
              <Stop offset={1} stopColor="#fff" stopOpacity={0.95} />
            </LinearGradient>
          </Defs>
          <Path d="M0 3 L86 1.4 A1.6 1.6 0 0 1 86 4.6 Z" fill="url(#tail)" />
        </Svg>
      </Animated.View>
    );
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: from.x, top: from.y },
        opacity: time.interpolate({
          inputRange: [0, 0.02, 0.98, 1],
          outputRange: [0, 1, 1, 0],
        }),
        transform: [
          { translateX: go([0, width + 90]) },
          { translateY: go([0, -46]) },
        ],
      }}
    >
      {[
        [0, 0, 22],
        [-24, 13, 17],
        [-30, -11, 15],
      ].map(([x, down, size], index) => (
        <Bird key={index} x={x!} y={down!} size={size!} late={index * 0.27} />
      ))}
    </Animated.View>
  );
}

function Bird({
  x,
  y,
  size,
  late,
}: {
  x: number;
  y: number;
  size: number;
  late: number;
}) {
  const { theme } = useContext(Look);
  const flap = useRound(620, true, late);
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
          fill={theme.light ? "#3d5a80" : "#2a1230"}
        />
      </Svg>
    </Animated.View>
  );
}
