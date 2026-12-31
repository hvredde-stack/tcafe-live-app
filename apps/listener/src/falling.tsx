import { useContext, useId } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { Look } from "./look";
import { useRound } from "./motion";

interface Weather {
  /** 1 a little, 3 a lot. */
  much: number;
  /** 1 still, 3 a strong wind. */
  wind: number;
  width: number;
  /** Down to where Singing chai stands. */
  height: number;
  motion: boolean;
}

/** Sideways for each step down, in each step of wind. */
const slants = [0, 0.05, 0.2, 0.4];

/** Spreads things out evenly without a pattern that the eye can find. */
const spread = (index: number, by: number) => (index * by + 0.13) % 1;

/**
 * Drops or flakes that fall for ever. There are two of each, one screen apart,
 * so that the second one takes the place of the first at the end of a round.
 */
function Layer({
  count,
  ms,
  slant,
  width,
  height,
  motion,
  start,
  sway = 0,
  children,
}: {
  count: number;
  ms: number;
  slant: number;
  width: number;
  height: number;
  motion: boolean;
  start: number;
  sway?: number;
  children: React.ReactElement;
}) {
  const fall = useRound(ms, motion, start);
  const swing = useRound(5200, motion && sway > 0, start);
  const far = height * slant;
  const sideways = fall.interpolate({
    ...{ inputRange: [0, 1], outputRange: [-far, 0] },
  });
  const swung = swing.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, sway, 0, -sway, 0],
  });
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: 0, top: 0 },
        transform: [
          { translateX: Animated.add(sideways, swung) },
          {
            translateY: fall.interpolate({
              ...{ inputRange: [0, 1], outputRange: [-height, 0] },
            }),
          },
        ],
      }}
    >
      {Array.from({ length: count * 2 }, (_, index) => {
        const one = index % count;
        const second = index >= count;
        const x = spread(one, 0.7548777) * (width + far) - far;
        const y = spread(one, 0.5698403) * height;
        return (
          <View
            key={index}
            style={{
              position: "absolute",
              left: x + (second ? far : 0),
              top: y + (second ? height : 0),
            }}
          >
            {children}
          </View>
        );
      })}
    </Animated.View>
  );
}

export function Rain({ much, wind, width, height, motion }: Weather) {
  const { theme } = useContext(Look);
  const slant = slants[wind]!;
  const drop = (long: number, wide: number, opacity: number) => (
    <View
      style={{
        ...{ width: wide, height: long, borderRadius: wide, opacity },
        // Blue on the grey of a day, light in the evening and at night.
        backgroundColor: theme.light ? "#3f6488" : "#dce8ff",
        transform: [{ rotate: `${-Math.atan(slant)}rad` }],
      }}
    />
  );
  const both = { slant, width, height, motion };
  // Harder rain falls faster, in longer and closer drops.
  const pace = 1.5 - much * 0.2;
  return (
    <View style={[styles.sky, { height }]}>
      <Layer {...both} count={14 + much * 14} ms={1050 * pace} start={0.4}>
        {drop(9 + much * 2, 1.2, 0.32)}
      </Layer>
      <Layer {...both} count={8 + much * 11} ms={720 * pace} start={0}>
        {drop(14 + much * 4, 1.8, 0.5)}
      </Layer>
    </View>
  );
}

export function Snow({ much, wind, width, height, motion }: Weather) {
  const slant = slants[wind]!;
  const both = { slant, width, height, motion };
  const flake = (size: number, opacity: number) => (
    <View
      style={{
        ...{ width: size, height: size, borderRadius: size / 2, opacity },
        backgroundColor: "#fff",
      }}
    />
  );
  // A storm drives the flakes; else they take their time.
  const pace = wind === 3 ? 0.45 : wind === 2 ? 0.7 : 1;
  return (
    <View style={[styles.sky, { height }]}>
      <Layer
        {...{ ...both, count: 16 + much * 12, ms: 13000 * pace, start: 0.2 }}
        sway={6}
      >
        {flake(3, 0.75)}
      </Layer>
      <Layer
        {...{ ...both, count: 10 + much * 9, ms: 9500 * pace, start: 0.7 }}
        sway={-11}
      >
        {flake(5, 0.9)}
      </Layer>
      <Layer
        {...{ ...both, count: 4 + much * 5, ms: 7200 * pace, start: 0.45 }}
        sway={16}
      >
        {flake(7.5, 0.95)}
      </Layer>
    </View>
  );
}

const mists = { sunset: "#f0c3b6", midnight: "#8b9ed2", chai: "#ffffff" };

/** Three banks of mist that move past each other in front of the hills. */
export function Fog({
  width,
  from,
  to,
  motion,
}: {
  width: number;
  from: number;
  to: number;
  motion: boolean;
}) {
  return [0, 0.45, 0.85].map((down, index) => (
    <Mist
      key={down}
      {...{ width: width * 1.5, motion, ms: 17000 + index * 6000 }}
      y={from + (to - from) * down}
      way={index % 2 ? 1 : -1}
    />
  ));
}

function Mist({
  width,
  y,
  ms,
  way,
  motion,
}: {
  width: number;
  y: number;
  ms: number;
  way: 1 | -1;
  motion: boolean;
}) {
  const { theme } = useContext(Look);
  const id = useId();
  const drift = useRound(ms, motion);
  const far = width * 0.09 * way;
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: -width / 6, top: y - 70 },
        ...{ width, height: 140 },
        transform: [
          {
            translateX: drift.interpolate({
              inputRange: [0, 0.25, 0.5, 0.75, 1],
              outputRange: [0, far, 0, -far, 0],
            }),
          },
        ],
      }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        <Defs>
          <RadialGradient id={`mist${id}`}>
            <Stop offset={0} stopColor={mists[theme.id]} stopOpacity={0.8} />
            <Stop offset={0.6} stopColor={mists[theme.id]} stopOpacity={0.4} />
            <Stop offset={1} stopColor={mists[theme.id]} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={50} rx={50} ry={50} fill={`url(#mist${id})`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sky: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
