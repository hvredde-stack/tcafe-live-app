import { useContext, useEffect, useId, useState } from "react";
import type { ReactNode } from "react";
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
import chaiChai from "../assets/chai/chai-whole.webp";
import chaiMidnight from "../assets/chai/midnight-whole.webp";
import chaiSunset from "../assets/chai/sunset-whole.webp";
import cloudChai from "../assets/scenery/cloud-chai.webp";
import cloudMidnight from "../assets/scenery/cloud-midnight.webp";
import cloudSunset from "../assets/scenery/cloud-sunset.webp";
import groundChai from "../assets/scenery/ground-chai.webp";
import groundMidnight from "../assets/scenery/ground-midnight.webp";
import groundSunset from "../assets/scenery/ground-sunset.webp";
import moon from "../assets/scenery/moon.webp";
import rays from "../assets/scenery/rays.webp";
import snowChai from "../assets/scenery/snow-chai.webp";
import snowMidnight from "../assets/scenery/snow-midnight.webp";
import snowSunset from "../assets/scenery/snow-sunset.webp";
import sunChai from "../assets/scenery/sun-chai.webp";
import sunSunset from "../assets/scenery/sun-sunset.webp";
import { Fog, Rain, Snow } from "./falling";
import { Look } from "./look";
import { useMotion, useRound } from "./motion";
import { Bhogi, Kites, Muggu } from "./sankranti";
import type { Outside } from "./weather";
import { Bird, Village } from "./village";

export const pictures = {
  sunset: {
    ...{ ground: groundSunset, cloud: cloudSunset, sun: sunSunset },
    chai: chaiSunset,
  },
  midnight: {
    ...{ ground: groundMidnight, cloud: cloudMidnight, sun: moon },
    chai: chaiMidnight,
  },
  chai: {
    ...{ ground: groundChai, cloud: cloudChai, sun: sunChai },
    chai: chaiChai,
  },
};
/** The same hills when snow lies outside. */
const underSnow = {
  ...{ sunset: snowSunset, midnight: snowMidnight, chai: snowChai },
};
/** The colour of a covered sky. */
const greys = { sunset: "#6b5a70", midnight: "#29324f", chai: "#9aabb9" };

/** How big, how far down the sky, how long for the way, and where at first. */
const clouds = [
  [0.3, 0, 95000, 0.72],
  [0.2, 0.55, 70000, 0.3],
  [0.15, 0.3, 120000, 0.05],
  [0.26, 0.18, 88000, 0.45],
  [0.34, 0.4, 105000, 0.93],
  [0.22, 0.66, 76000, 0.58],
] as const;
/** How many times faster the clouds go in each step of wind. */
const speeds = [1, 1, 2, 3.5];

/** Where the listener touched the sky; `id` tells touches apart. */
export interface Touch {
  id: number;
  x: number;
  y: number;
}

/**
 * The time of day behind Singing chai: a Telugu village at sunset, at night or
 * in the morning, in the weather of the listener's own city. It ends at
 * `feet`, where Singing chai stands; below are the theme's plain colours, for
 * the words.
 */
export function Scene({
  feet,
  touch,
  outside,
  sankranti,
}: {
  feet: number;
  touch: Touch | null;
  outside: Outside;
  /** Kites, a muggu and the bhogi fire. */
  sankranti: boolean;
}) {
  const { theme } = useContext(Look);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const motion = useMotion();
  const id = useId();
  const { cloud, ground } = pictures[theme.id];
  const { grey, hot, falls, much, wind } = outside;

  const wide = Math.max(width, 380);
  const under = insets.top + 68;
  const whole = (wide * 760) / 1200;
  // On a small phone the hills are lower, clear of the station's name, the sun
  // and the moon.
  const tall = Math.min(
    whole,
    Math.max(whole * 0.74, (feet - under - 45) / 0.68),
  );
  const top = feet - tall * 0.68;
  const hills = Math.max(top + tall * 0.2, under + 40);
  const part = (y: number) => Math.min(1, Math.max(0, y / height));
  const land = {
    ...({ position: "absolute", top, left: (width - wide) / 2 } as const),
    ...{ width: wide, height: tall },
  };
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

      {theme.id === "midnight" && !grey ? (
        <Stars width={width} top={insets.top} bottom={hills} motion={motion} />
      ) : null}
      {/* Behind a grey sky there is only a faint disc. */}
      <View style={[StyleSheet.absoluteFill, { opacity: 1 - grey * 0.7 }]}>
        {theme.id === "sunset" ? (
          <Light
            key="sunset"
            picture={sunSunset}
            x={width * 0.23}
            y={Math.max(hills - wide * 0.05, under + wide * 0.13)}
            size={wide * (hot ? 0.38 : 0.32)}
            color="#ffb45e"
            motion={motion}
            shining={hot}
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
            size={wide * (hot ? 0.27 : 0.17)}
            color={hot ? "#ffe45c" : "#fff3b0"}
            motion={motion}
            shining
          />
        )}
      </View>

      {/* Always there, so that it can come and go softly. */}
      <Veil color={greys[theme.id]} strength={grey} to={part(feet)} />
      {clouds.slice(0, outside.clouds).map(([size, down, ms, start]) => (
        <Soft key={start}>
          <Cloud
            {...{ cloud, width, motion, start, size: wide * size }}
            y={under + (hills - under) * down}
            ms={ms / speeds[wind]!}
          />
        </Soft>
      ))}
      {sankranti ? (
        <Kites {...{ width, motion, under, hills, long: feet - under }} />
      ) : null}

      <Image source={ground} resizeMode="stretch" style={land} />
      {outside.white ? (
        // It comes over the grass, which stays until the snow is there.
        <Soft key={theme.id}>
          <Image
            source={underSnow[theme.id]}
            resizeMode="stretch"
            style={land}
          />
        </Soft>
      ) : null}
      <Village
        {...{ id: theme.id, motion }}
        quiet={grey > 0 || falls !== null || outside.white}
        ground={{ left: (width - wide) / 2, top, wide, tall }}
      />
      {top + tall * 0.1 < under ? (
        // The trees reach the station's name: the sky's haze keeps it clear.
        <Svg
          style={{ position: "absolute" }}
          {...{ width: "100%", height: under + 16 }}
        >
          <Defs>
            <LinearGradient id={`haze${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset={0.5} stopColor={theme.air[0]} stopOpacity={0.8} />
              <Stop offset={1} stopColor={theme.air[0]} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#haze${id})`} />
        </Svg>
      ) : null}
      {sankranti ? (
        <>
          <Bhogi x={width * 0.29} y={feet - tall * 0.09} motion={motion} />
          <Muggu width={width} feet={feet} />
        </>
      ) : null}
      <Veil color={greys[theme.id]} strength={grey * 0.35} to={part(feet)} />
      {outside.fog ? (
        <Soft>
          <Fog {...{ width, motion, from: hills - 30, to: feet - 20 }} />
        </Soft>
      ) : null}
      {falls ? (
        <Soft key={falls}>
          {falls === "rain" ? (
            <Rain {...{ much, wind, width, motion, height: feet }} />
          ) : (
            <Snow {...{ much, wind, width, motion, height: feet }} />
          )}
        </Soft>
      ) : null}
      {motion && !grey && !falls ? (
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

/** Lets something come into the sky without a jump. */
function Soft({ children }: { children: ReactNode }) {
  const [seen] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(seen, {
      ...{ toValue: 1, duration: 1600, useNativeDriver: true },
    }).start();
  }, [seen]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: seen }]}>
      {children}
    </Animated.View>
  );
}

/** A covered sky: its grey lies over the colours and ends where words begin. */
function Veil({
  color,
  strength,
  to,
}: {
  color: string;
  strength: number;
  to: number;
}) {
  const id = useId();
  const [seen] = useState(() => new Animated.Value(strength));
  useEffect(() => {
    Animated.timing(seen, {
      ...{ toValue: strength, duration: 1600, useNativeDriver: true },
    }).start();
  }, [seen, strength]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: seen }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={`veil${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={0} stopColor={color} />
            <Stop offset={to * 0.7} stopColor={color} />
            <Stop offset={to} stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#veil${id})`} />
      </Svg>
    </Animated.View>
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
        <Bird
          key={index}
          {...{ x: x!, y: down!, size: size!, late: index * 0.27 }}
          color={theme.light ? "#3d5a80" : "#2a1230"}
        />
      ))}
    </Animated.View>
  );
}
