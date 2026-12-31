import { useContext, useEffect, useState } from "react";
import { Animated, View } from "react-native";
import type { ImageSourcePropType } from "react-native";
import { Look } from "./look";
import { useMotion, useRound } from "./motion";

export interface Guest {
  name: string;
  picture: ImageSourcePropType;
}

/** Where the RJs and Singing chai stand while the RJs have the microphone. */
export function places(
  count: number,
  width: number,
  height: number,
  small: boolean,
) {
  if (!count) return { size: 0, middles: [], chai: { x: 0, scale: 1 } };
  if (count === 1)
    return {
      size: Math.min(180, width * 0.44, height * (small ? 0.85 : 0.6)),
      // On a small phone the city's name has the right side.
      middles: [width * (small ? 0.17 : 0.71)],
      chai: small ? { x: 0, scale: 0.9 } : { x: -width * 0.2, scale: 0.78 },
    };
  return {
    size: Math.min(
      150,
      width * (small ? 0.3 : 0.34),
      height * (small ? 0.85 : 0.52),
    ),
    middles: small
      ? [width * 0.16, width * 0.5]
      : [width * 0.185, width * 0.815],
    chai: { x: 0, scale: small ? 0.01 : 0.6 },
  };
}

/** The RJs who talk now, large, on the hill beside Singing chai. */
export function Guests({
  guests,
  width,
  height,
  small,
  sounding,
}: {
  guests: Guest[];
  width: number;
  height: number;
  small: boolean;
  /** They can be heard: their rings beat. */
  sounding: boolean;
}) {
  // They stay until they have stepped away.
  const [shown, setShown] = useState(guests);
  const names = (list: Guest[]) => list.map(({ name }) => name).join();
  if (guests.length && names(guests) !== names(shown)) setShown(guests);
  const { size, middles } = places(shown.length, width, height, small);
  if (!width) return null;
  return shown.map((guest, index) => (
    <Face
      key={guest.name}
      guest={guest}
      size={size}
      left={middles[index]! - size / 2}
      late={index}
      here={guests.length > 0}
      sounding={sounding && guests.length > 0}
      onGone={() => setShown([])}
    />
  ));
}

function Face({
  guest,
  size,
  left,
  late,
  here,
  sounding,
  onGone,
}: {
  guest: Guest;
  size: number;
  left: number;
  late: number;
  here: boolean;
  sounding: boolean;
  onGone: () => void;
}) {
  const { styles } = useContext(Look);
  const motion = useMotion();
  const [up] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const move = here
      ? Animated.spring(up, {
          ...{ toValue: 1, friction: 6, tension: 60, delay: late * 140 },
          useNativeDriver: true,
        })
      : Animated.timing(up, {
          ...{ toValue: 0, duration: 260, useNativeDriver: true },
        });
    move.start(({ finished }) => finished && !here && onGone());
    // Only coming and going move it.
  }, [up, here]);
  const beat = useRound(1900, motion && sounding, late * 0.5);
  const nod = useRound(3400, motion && sounding, late * 0.5);
  return (
    <Animated.View
      style={[
        styles.guest,
        {
          ...{ left, width: size, height: size },
          opacity: up.interpolate({
            ...{ inputRange: [0, 0.4], outputRange: [0, 1] },
            extrapolate: "clamp",
          }),
          transform: [
            {
              translateY: up.interpolate({
                ...{ inputRange: [0, 1], outputRange: [size * 0.5, 0] },
              }),
            },
            {
              scale: motion
                ? up.interpolate({
                    ...{ inputRange: [0, 1], outputRange: [0.4, 1] },
                  })
                : 1,
            },
          ],
        },
      ]}
    >
      {sounding
        ? [1.24, 1.12].map((far) => (
            <Animated.View
              key={far}
              style={[
                styles.guestRing,
                {
                  opacity: motion
                    ? beat.interpolate({
                        inputRange: [0, 0.25, 1],
                        outputRange: [0, 0.42, 0],
                      })
                    : 0.25,
                  transform: [
                    {
                      scale: motion
                        ? beat.interpolate({
                            ...{ inputRange: [0, 1], outputRange: [0.96, far] },
                          })
                        : 1.08,
                    },
                  ],
                },
              ]}
            />
          ))
        : null}
      <View style={{ flex: 1 }}>
        <Animated.Image
          source={guest.picture}
          accessible={false}
          style={[
            styles.guestFace,
            {
              transform: [
                {
                  rotate: nod.interpolate({
                    inputRange: [0, 0.25, 0.5, 0.75, 1],
                    outputRange: ["0deg", "2.5deg", "0deg", "-2.5deg", "0deg"],
                  }),
                },
              ],
            },
          ]}
        />
      </View>
    </Animated.View>
  );
}
