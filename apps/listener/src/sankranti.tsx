// The sky and the yard at Sankranti: kites, a muggu and the bhogi fire.
import { useId } from "react";
import { Animated, Image, View } from "react-native";
import type { ImageSourcePropType } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import flame from "../assets/scenery/flame.webp";
import logs from "../assets/scenery/bhogi.webp";
import kiteBlue from "../assets/scenery/kite-blue.webp";
import kiteGreen from "../assets/scenery/kite-green.webp";
import kiteRed from "../assets/scenery/kite-red.webp";
import { useRound } from "./motion";

/** Beside the city's name, which has the middle of the sky. */
export function Kites({
  width,
  under,
  hills,
  long,
  motion,
}: {
  width: number;
  under: number;
  hills: number;
  /** Their strings end behind the hills. */
  long: number;
  motion: boolean;
}) {
  const tall = hills - under;
  const both = { long, motion };
  return (
    <>
      <Kite
        {...{ ...both, picture: kiteGreen, size: 34, ms: 9000, lean: 14 }}
        x={width * 0.44}
        y={under + tall * 0.42}
      />
      <Kite
        {...{ ...both, picture: kiteBlue, size: 46, ms: 7600, lean: -16 }}
        x={width * 0.9}
        y={under + tall * 0.5}
      />
      <Kite
        {...{ ...both, picture: kiteRed, size: 62, ms: 6400, lean: -10 }}
        x={width * 0.74}
        y={under + tall * 0.14}
      />
    </>
  );
}

function Kite({
  picture,
  x,
  y,
  size,
  ms,
  lean,
  long,
  motion,
}: {
  picture: ImageSourcePropType;
  x: number;
  y: number;
  size: number;
  ms: number;
  /** Degrees; it leans the way its string goes. */
  lean: number;
  long: number;
  motion: boolean;
}) {
  const fly = useRound(ms, motion);
  const go = (outputRange: number[] | string[]) =>
    fly.interpolate({
      inputRange: [0, 0.2, 0.45, 0.7, 1],
      outputRange: outputRange as number[],
    });
  const side = lean < 0 ? -1 : 1;
  return (
    <Animated.View
      style={{
        ...{ position: "absolute", left: x - size / 2, top: y },
        ...{ width: size, height: size * 1.25 },
        // It hangs on its string, so it swings around the far end of that.
        transformOrigin: [size / 2 + side * long * 0.3, long, 0],
        transform: [
          { rotate: go(["0deg", "2.4deg", "-1deg", "-3deg", "0deg"]) },
        ],
      }}
    >
      <Svg
        style={{
          position: "absolute",
          top: size * 0.45,
          left: size / 2 - long,
        }}
        width={long * 2}
        height={long}
      >
        <Path
          d={`M${long} 0 Q${long + side * long * 0.04} ${long * 0.6} ${long + side * long * 0.3} ${long}`}
          stroke="#fff"
          strokeOpacity={0.55}
          strokeWidth={1}
          fill="none"
        />
      </Svg>
      <Animated.Image
        source={picture}
        style={{
          ...{ width: size, height: size * 1.25 },
          transform: [
            {
              rotate: go([0, 9, -4, -8, 0].map((turn) => `${lean + turn}deg`)),
            },
          ],
        }}
      />
    </Animated.View>
  );
}

const petals = Array.from({ length: 8 }, (_, index) => index * 45);

/** Drawn on the ground, so it is seen from the side. */
export function Muggu({ width, feet }: { width: number; feet: number }) {
  const wide = Math.min(width * 0.82, 340);
  const tall = wide * 0.27;
  return (
    <Svg
      style={{
        ...{ position: "absolute", left: (width - wide) / 2 },
        top: feet - tall * 0.78,
      }}
      width={wide}
      height={tall}
      viewBox="-100 -100 200 200"
      preserveAspectRatio="none"
    >
      {petals.map((turn) => (
        <G key={turn} rotation={turn} origin="0, 0">
          <Path
            d="M0 -34 Q24 -62 0 -92 Q-24 -62 0 -34Z"
            fill={turn % 90 ? "#ffd23f" : "#ff4f8b"}
            fillOpacity={0.85}
            stroke="#fff"
            strokeWidth={3}
          />
          <Path
            d="M0 -34 Q24 -62 0 -92 Q-24 -62 0 -34Z"
            rotation={22.5}
            origin="0, 0"
            fill="none"
            stroke="#fff"
            strokeWidth={2.4}
          />
          <Circle cx={0} cy={-60} r={4} fill="#fff" />
          <Circle cx={36} cy={-87} r={3.4} fill="#fff" />
        </G>
      ))}
      <Circle
        r={33}
        fill="#33b06a"
        fillOpacity={0.8}
        stroke="#fff"
        strokeWidth={3}
      />
    </Svg>
  );
}

/** Burning logs. `x` is their middle and `y` where they lie. */
export function Bhogi({
  x,
  y,
  motion,
}: {
  x: number;
  y: number;
  motion: boolean;
}) {
  const id = useId();
  const size = 76;
  return (
    <View
      style={{
        ...{ position: "absolute", left: x - size / 2, top: y - size * 0.7 },
        ...{ width: size, height: size * 0.75 },
      }}
    >
      <Svg
        style={{ position: "absolute", left: -size * 0.6, top: -size * 0.75 }}
        width={size * 2.2}
        height={size * 2.2}
        viewBox="0 0 100 100"
      >
        <Defs>
          <RadialGradient id={`fire${id}`}>
            <Stop offset={0} stopColor="#ffb52e" stopOpacity={0.75} />
            <Stop offset={0.4} stopColor="#ff7a1a" stopOpacity={0.3} />
            <Stop offset={1} stopColor="#ff7a1a" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill={`url(#fire${id})`} />
      </Svg>
      <Flame {...{ motion, size: size * 0.44, left: size * 0.12, ms: 1130 }} />
      <Flame {...{ motion, size: size * 0.42, left: size * 0.46, ms: 1270 }} />
      <Image
        source={logs}
        style={{ position: "absolute", width: size, height: size * 0.75 }}
      />
      <Flame {...{ motion, size: size * 0.6, left: size * 0.2, ms: 940 }} />
    </View>
  );
}

function Flame({
  size,
  left,
  ms,
  motion,
}: {
  size: number;
  left: number;
  ms: number;
  motion: boolean;
}) {
  const burn = useRound(ms, motion);
  const go = (outputRange: number[] | string[]) =>
    burn.interpolate({
      inputRange: [0, 0.2, 0.45, 0.7, 1],
      outputRange: outputRange as number[],
    });
  return (
    <Animated.Image
      source={flame}
      style={{
        ...{ position: "absolute", left, bottom: "14%", width: size },
        ...{ height: size * 1.5, transformOrigin: ["50%", "100%", 0] },
        opacity: go([0.92, 1, 0.85, 1, 0.92]),
        transform: [
          { scaleY: go([1, 1.16, 0.9, 1.08, 1]) },
          { skewX: go(["0deg", "5deg", "-4deg", "3deg", "0deg"]) },
        ],
      }}
    />
  );
}
