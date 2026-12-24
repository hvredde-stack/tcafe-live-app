import { useContext, useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import arm from "../assets/chai-arm.webp";
import body from "../assets/chai-body.webp";
import lids from "../assets/chai-lids.webp";
import mouth from "../assets/chai-mouth.webp";
import { Look } from "./look";
import type { Mood } from "./mood";
import { useMotion } from "./motion";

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

/** The station's character: sings with songs and talks with the RJs. */
export function SingingChai({
  mood,
  small,
  cheer,
}: {
  mood: Mood;
  small: boolean;
  /** The song the listener likes; a new one makes it jump. */
  cheer: string | null;
}) {
  const { styles } = useContext(Look);
  const motion = useMotion();
  const act = acts[mood];
  const lean = usePlayed(act.lean, motion, 0);
  const open = usePlayed(act.mouth, motion, 1);
  const wave = usePlayed(act.arm, motion, 0);
  const shut = usePlayed(act.eyes, motion, 0);
  const [jump] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!cheer || !motion) return;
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
    <View
      style={[styles.chai, { minHeight: small ? 80 : 200 }]}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Animated.View
        style={[
          styles.chaiPicture,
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
          source={lids}
          style={[styles.chaiPart, { opacity: shut }]}
        />
        {mood === "sing" && motion ? (
          <>
            <Note text="♪" left="-6%" wait={0} />
            <Note text="♫" left="88%" wait={1300} />
          </>
        ) : null}
        {mood === "sleep" && motion ? (
          <Note text="z" left="72%" wait={600} />
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Floats up and fades, again and again. */
function Note({
  text,
  left,
  wait,
}: {
  text: string;
  left: `${number}%`;
  wait: number;
}) {
  const { styles } = useContext(Look);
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
    <Animated.Text
      allowFontScaling={false}
      style={[
        styles.note,
        {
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
      {text}
    </Animated.Text>
  );
}
