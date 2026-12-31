import { useContext, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import type { ReactNode } from "react";
import type { GestureResponderEvent } from "react-native";
import Svg, {
  Defs,
  Ellipse,
  Path,
  RadialGradient,
  Stop,
} from "react-native-svg";
import armChai from "../assets/chai/chai-arm.webp";
import armMidnight from "../assets/chai/midnight-arm.webp";
import armSunset from "../assets/chai/sunset-arm.webp";
import bodyChai from "../assets/chai/chai-body.webp";
import bodyMidnight from "../assets/chai/midnight-body.webp";
import bodySunset from "../assets/chai/sunset-body.webp";
import happyChai from "../assets/chai/chai-happy.webp";
import happyMidnight from "../assets/chai/midnight-happy.webp";
import happySunset from "../assets/chai/sunset-happy.webp";
import lidsChai from "../assets/chai/chai-lids.webp";
import lidsMidnight from "../assets/chai/midnight-lids.webp";
import lidsSunset from "../assets/chai/sunset-lids.webp";
import mouthChai from "../assets/chai/chai-mouth.webp";
import mouthMidnight from "../assets/chai/midnight-mouth.webp";
import mouthSunset from "../assets/chai/sunset-mouth.webp";
import heart from "../assets/scenery/heart.webp";
import { Guests, places } from "./guests";
import type { Guest } from "./guests";
import { Look } from "./look";
import type { Mood } from "./mood";
import { useMotion } from "./motion";
import { Steam } from "./steam";

/** Singing chai's parts in the light of each theme: scripts/light-chai.mjs. */
const lit = {
  sunset: {
    ...{ arm: armSunset, body: bodySunset, mouth: mouthSunset },
    ...{ lids: lidsSunset, happy: happySunset },
  },
  midnight: {
    ...{ arm: armMidnight, body: bodyMidnight, mouth: mouthMidnight },
    ...{ lids: lidsMidnight, happy: happyMidnight },
  },
  chai: {
    ...{ arm: armChai, body: bodyChai, mouth: mouthChai },
    ...{ lids: lidsChai, happy: happyChai },
  },
};

/** Steps of [where to, milliseconds], played round and round. */
type Moves = readonly (readonly [number, number])[];
interface Act {
  /** Leaning, from -1 to 1. */
  lean: Moves;
  /** How far the mouth is open, from 0 to 1. */
  mouth: Moves;
  /** Degrees; more is lower. */
  arm: Moves;
  /** 1 is closed. */
  eyes: Moves;
}

const blink: Moves = [
  [0, 2600],
  [1, 80],
  [0, 110],
  [0, 1500],
  [1, 80],
  [0, 110],
];
const acts: Record<Mood, Act> = {
  hello: {
    lean: [[0, 300]],
    mouth: [[1, 200]],
    arm: [
      [-14, 240],
      [10, 240],
      [-14, 240],
      [10, 240],
      [0, 260],
      [0, 2400],
    ],
    eyes: blink,
  },
  sing: {
    lean: [
      [1, 600],
      [-1, 600],
    ],
    mouth: [
      [0.95, 280],
      [0.5, 220],
      [1, 340],
      [0.3, 260],
      [0.8, 240],
      [0.45, 260],
    ],
    arm: [
      [-16, 600],
      [16, 600],
    ],
    eyes: blink,
  },
  talk: {
    lean: [
      [0.35, 1500],
      [-0.35, 1700],
    ],
    mouth: [
      [0.75, 110],
      [0.25, 100],
      [0.6, 120],
      [0.15, 130],
      [0.9, 130],
      [0.35, 110],
      [0.55, 100],
      [0.12, 260],
    ],
    arm: [
      [22, 700],
      [4, 500],
      [26, 650],
      [26, 900],
      [-6, 600],
    ],
    eyes: blink,
  },
  // The RJs beside it talk: it leans to one and to the other, and nods.
  listen: {
    lean: [
      [0.8, 700],
      [0.8, 1500],
      [-0.8, 800],
      [-0.8, 1500],
    ],
    mouth: [
      [0.3, 400],
      [0.3, 2600],
      [0.8, 260],
      [0.3, 300],
    ],
    arm: [
      [34, 900],
      [28, 1100],
    ],
    eyes: blink,
  },
  wait: {
    lean: [
      [0.2, 900],
      [-0.2, 900],
    ],
    mouth: [[0.4, 300]],
    arm: [[20, 400]],
    eyes: blink,
  },
  sleep: {
    lean: [
      [0.3, 2600],
      [0, 2600],
    ],
    mouth: [
      [0.3, 2600],
      [0.16, 2600],
    ],
    arm: [[62, 900]],
    eyes: [[1, 350]],
  },
};

/** When it is tapped. */
const laugh: Act = {
  lean: [
    [0.7, 90],
    [-0.7, 90],
  ],
  mouth: [
    [1.12, 90],
    [0.75, 90],
  ],
  arm: [
    [-18, 130],
    [8, 130],
  ],
  eyes: [[1, 90]],
};
const LAUGH_MS = 1700;

function usePlayed(moves: Moves, motion: boolean, start: number) {
  const [value] = useState(() => new Animated.Value(start));
  useEffect(() => {
    // With less motion the first position is held.
    const steps = (motion ? moves : moves.slice(0, 1)).map(([toValue, ms]) =>
      Animated.timing(value, {
        toValue,
        duration: motion ? ms : 0,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }),
    );
    const play =
      steps.length > 1
        ? Animated.loop(Animated.sequence(steps), {
            resetBeforeIteration: false,
          })
        : steps[0]!;
    play.start();
    return () => play.stop();
  }, [moves, motion, value]);
  return value;
}

/** The station's character: sings with songs, talks with the RJs, laughs. */
export function SingingChai({
  mood,
  small,
  cheer,
  onHeart,
  onFeet,
  onSky,
  sky,
  guests,
  sounding,
}: {
  mood: Mood;
  /** The RJs who have the microphone; at most two. */
  guests: Guest[];
  sounding: boolean;
  small: boolean;
  /** The song the listener likes; a new one makes it jump. */
  cheer: string | null;
  /** A tap on it. */
  onHeart: () => void;
  /** Where it stands, from the top of what it is in. */
  onFeet: (y: number) => void;
  /** A tap beside it. */
  onSky: (event: GestureResponderEvent) => void;
  /** What hangs in the sky behind it. */
  sky: ReactNode;
}) {
  const { styles, theme, t } = useContext(Look);
  const { arm, body, mouth, lids, happy } = lit[theme.id];
  // Android phones leave more room here than an iPhone does; it goes to the
  // sky, not to a bigger glass. A phone works out the width before it limits
  // the height, so both need a limit to keep the shape.
  const tallest = useWindowDimensions().height * 0.21;
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const glass =
    Platform.OS === "android"
      ? Math.min(room.height * 0.74, tallest)
      : room.height * 0.74;
  const motion = useMotion();
  const [taps, setTaps] = useState(0);
  const [laughing, setLaughing] = useState(false);
  const act = laughing ? laugh : acts[mood];
  const lean = usePlayed(act.lean, motion, 0);
  const open = usePlayed(act.mouth, motion, 1);
  const wave = usePlayed(act.arm, motion, 0);
  const shut = usePlayed(act.eyes, motion, 0);
  const { chai } = places(guests.length, room.width, room.height, small);
  const [aside] = useState(() => ({
    x: new Animated.Value(0),
    scale: new Animated.Value(1),
  }));
  useEffect(() => {
    const go = (value: Animated.Value, toValue: number) =>
      Animated.spring(value, {
        ...{ toValue, friction: 8, tension: 50, useNativeDriver: true },
      }).start();
    go(aside.x, chai.x);
    go(aside.scale, chai.scale);
  }, [aside, chai.x, chai.scale]);
  const cheered = useRef(cheer);
  const [jump] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!taps) return;
    const timer = setTimeout(() => setLaughing(false), LAUGH_MS);
    return () => clearTimeout(timer);
  }, [taps]);
  useEffect(() => {
    const fresh = cheer !== cheered.current;
    cheered.current = cheer;
    if (!cheer || !fresh || !motion) return;
    Animated.sequence([
      Animated.timing(jump, {
        toValue: -34,
        duration: 210,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(jump, { toValue: 0, friction: 4, useNativeDriver: true }),
    ]).start();
  }, [cheer, motion, jump]);

  return (
    <Pressable
      style={[styles.chai, { minHeight: small ? 80 : 200 }]}
      onPress={onSky}
      onLayout={({ nativeEvent: { layout } }) => {
        setRoom({ width: layout.width, height: layout.height });
        onFeet(layout.y + layout.height);
      }}
      accessible={false}
    >
      {sky}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.chaiMoving,
          { transform: [{ translateX: aside.x }, { scale: aside.scale }] },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("Singing chai")}
          accessibilityHint={t("Laughs and sends hearts")}
          onPress={() => {
            setTaps((count) => count + 1);
            setLaughing(true);
            onHeart();
          }}
          style={[
            styles.chaiPicture,
            { height: small ? "100%" : "74%" },
            Platform.OS === "android" && {
              maxHeight: tallest,
              maxWidth: tallest * (634 / 742),
            },
          ]}
        >
          <Shadow />
          {/* A small phone has no sky above the glass for it. */}
          {small || !room.height ? null : (
            <View
              style={[steamPlace, { height: steamFor(room.height, glass) }]}
            >
              <Steam rise={14} />
            </View>
          )}
          <Animated.View
            style={[
              styles.chaiMoving,
              {
                transform: [
                  { translateY: jump },
                  {
                    rotate: lean.interpolate({
                      inputRange: [-1, 1],
                      outputRange: ["-4deg", "4deg"],
                    }),
                  },
                  {
                    // A little hop at each side.
                    scaleY: lean.interpolate({
                      inputRange: [-1, 0, 1],
                      outputRange: [1.025, 0.98, 1.025],
                    }),
                  },
                ],
              },
            ]}
          >
            <Animated.Image
              source={arm}
              style={[
                styles.chaiPart,
                {
                  transformOrigin: ["70.2%", "59.3%", 0],
                  transform: [
                    {
                      rotate: wave.interpolate({
                        inputRange: [-90, 90],
                        outputRange: ["-90deg", "90deg"],
                      }),
                    },
                  ],
                },
              ]}
            />
            <Animated.Image source={body} style={styles.chaiPart} />
            <Animated.Image
              source={mouth}
              style={[
                styles.chaiPart,
                {
                  transformOrigin: ["50%", "52.8%", 0],
                  transform: [{ scaleY: open }],
                },
              ]}
            />
            <Animated.Image
              source={laughing ? happy : lids}
              style={[styles.chaiPart, { opacity: shut }]}
            />
            {mood === "sing" && motion ? (
              <>
                <Note left="-6%" wait={0} />
                <Note pair left="88%" wait={1300} />
              </>
            ) : null}
            {mood === "sleep" && motion ? (
              <Note text="z" left="72%" wait={600} />
            ) : null}
          </Animated.View>
          {/* The last three taps, so that many taps stay light. */}
          {[taps - 2, taps - 1, taps].map((tap) =>
            tap > 0 ? <Hearts key={tap} motion={motion} /> : null,
          )}
        </Pressable>
      </Animated.View>
      <Guests {...{ guests, small, sounding, ...room }} />
    </Pressable>
  );
}

/** Floats up and fades, again and again. */
function Note({
  text,
  pair = false,
  left,
  wait,
}: {
  /** A letter in place of a music note. */
  text?: string;
  pair?: boolean;
  left: `${number}%`;
  wait: number;
}) {
  const { styles, theme } = useContext(Look);
  const [rise] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(wait),
        Animated.timing(rise, {
          toValue: 1,
          duration: 2600,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [rise, wait]);
  const between = (inputRange: number[], outputRange: number[]) =>
    rise.interpolate({ inputRange, outputRange });
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left,
          top: "26%",
          opacity: between([0, 0.2, 0.6, 1], [0, 1, 0.8, 0]),
          transform: [
            { translateY: between([0, 1], [20, -64]) },
            { scale: between([0, 1], [0.7, 1.25]) },
          ],
        },
      ]}
    >
      {text ? (
        <Text allowFontScaling={false} style={styles.note}>
          {text}
        </Text>
      ) : (
        <Svg width={30} height={30} viewBox="0 0 24 24">
          <Path
            d={
              pair
                ? "M9 17.5V6.2l10-2.2v11.3M9 9.7l10-2.2"
                : "M11 17.5V4.5c.5 3.2 5 3.5 5.5 7.5"
            }
            stroke={theme.accent}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Ellipse
            {...{ cx: pair ? 6.6 : 8.6, cy: 17.7, rx: 3, ry: 2.4 }}
            fill={theme.accent}
          />
          {pair ? (
            <Ellipse cx={16.6} cy={15.5} rx={3} ry={2.4} fill={theme.accent} />
          ) : null}
        </Svg>
      )}
    </Animated.View>
  );
}

/** Behind the foam, and up into the sky. */
const steamPlace = {
  ...({ position: "absolute", left: "13%", bottom: "93%" } as const),
  width: "56%",
} as const;
/** The city stands in the uppermost 44; only the thin end comes near it. */
const steamFor = (room: number, glass: number) =>
  Math.max(44, Math.min(glass * 0.58, room - glass - 44 + glass * 0.07 + 14));

/**
 * Where it touches the ground, and the long shadow to the right: the sun and
 * the moon stand low on the left.
 */
function Shadow() {
  return (
    <Svg
      style={{ position: "absolute", bottom: "-7%", left: "4%" }}
      width="124%"
      height="15%"
      viewBox="0 0 172 23"
      preserveAspectRatio="none"
    >
      <Defs>
        <RadialGradient id="feet">
          <Stop offset={0} stopColor="#000" stopOpacity={0.5} />
          <Stop offset={0.55} stopColor="#000" stopOpacity={0.28} />
          <Stop offset={1} stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse
        {...{ cx: 104, cy: 12.5, rx: 68, ry: 8, opacity: 0.75 }}
        fill="url(#feet)"
        transform="rotate(2 60 10)"
      />
      <Ellipse cx={50} cy={10} rx={50} ry={10} fill="url(#feet)" />
    </Svg>
  );
}

/** Sideways and upwards from the middle, how big, and how late. */
const hearts = [
  [-92, -150, 34, 0],
  [-48, -205, 26, 90],
  [-14, -160, 40, 40],
  [30, -220, 30, 160],
  [66, -170, 36, 70],
  [108, -128, 24, 200],
] as const;

/** One burst of hearts, for one tap. */
function Hearts({ motion }: { motion: boolean }) {
  const [time] = useState(() => new Animated.Value(0));
  const [over, setOver] = useState(false);
  useEffect(() => {
    const play = Animated.timing(time, {
      toValue: 1600,
      duration: 1600,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    play.start(({ finished }) => finished && setOver(true));
    return () => play.stop();
  }, [time]);
  if (over) return null;
  return hearts.map(([x, y, size, wait]) => {
    const at = (outputRange: number[]) =>
      time.interpolate({
        inputRange: [wait, wait + 220, wait + 800, wait + 1400],
        outputRange,
        extrapolate: "clamp",
      });
    const far = motion ? [0, 0.4, 0.85, 1] : [0.7, 0.7, 0.7, 0.7];
    return (
      <Animated.Image
        key={x}
        source={heart}
        style={{
          position: "absolute",
          top: "32%",
          left: "40%",
          width: size,
          height: size,
          marginLeft: -size / 2,
          opacity: at([0, 1, 1, 0]),
          transform: [
            { translateX: at(far.map((part) => part * x)) },
            { translateY: at(far.map((part) => part * y)) },
            { scale: at([0.2, 1.15, 1, 0.8]) },
            { rotate: `${x / 5}deg` },
          ],
        }}
      />
    );
  });
}
