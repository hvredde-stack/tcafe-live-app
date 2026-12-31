import { useContext, useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { Look, Words } from "./look";

interface Names {
  title: string;
  artist: string;
}

/**
 * What is on air. The new names come in while the old ones go, in a room that
 * is always as high, so that nothing else on the page moves.
 */
export function Song({ title, artist, small }: Names & { small: boolean }) {
  const { styles } = useContext(Look);
  const [now, setNow] = useState<Names>({ title, artist });
  const [old, setOld] = useState<Names | null>(null);
  if (now.title !== title || now.artist !== artist) {
    setOld(now);
    setNow({ title, artist });
  }
  const name = (names: Names) => `${names.title}\n${names.artist}`;
  return (
    <View style={[styles.song, small && styles.songSmall]}>
      {old ? (
        <Fading
          key={`old ${name(old)}`}
          {...{ ...old, small }}
          going
          onGone={() => setOld(null)}
        />
      ) : null}
      <Fading key={name(now)} {...{ ...now, small }} />
    </View>
  );
}

function Fading({
  title,
  artist,
  small,
  going = false,
  onGone,
}: Names & { small: boolean; going?: boolean; onGone?: () => void }) {
  const { styles } = useContext(Look);
  const [seen] = useState(() => new Animated.Value(going ? 1 : 0));
  useEffect(() => {
    Animated.timing(seen, {
      ...{ toValue: going ? 0 : 1, duration: going ? 260 : 520 },
      delay: going ? 0 : 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => finished && onGone?.());
    // Only coming and going move it.
  }, [seen, going]);
  const translateY = seen.interpolate({
    ...{ inputRange: [0, 1], outputRange: [going ? -10 : 12, 0] },
  });
  const long = title.length > 14 || small;
  return (
    <Animated.View
      // The old names are no longer true.
      accessibilityElementsHidden={going}
      importantForAccessibility={going ? "no-hide-descendants" : "auto"}
      style={[
        styles.songWords,
        going && styles.songOld,
        { opacity: seen, transform: [{ translateY }] },
      ]}
    >
      <Words
        header
        text={title}
        lines={2}
        style={long ? styles.titleLong : styles.title}
      />
      {artist ? (
        <Words
          text={artist}
          lines={title.length > 20 || small ? 1 : 2}
          style={styles.artist}
        />
      ) : null}
    </Animated.View>
  );
}
