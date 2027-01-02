import { useContext, useEffect, useRef, useState } from "react";
import type { ContextType, ReactNode } from "react";
import { Animated, Easing, View } from "react-native";
import type { TextProps } from "react-native";
import { Look, Words } from "./look";
import { isTelugu } from "./radio";

type Styles = ContextType<typeof Look>["styles"];

interface Names {
  title: string;
  artist: string;
}

/** Which of the names need a second line; those are written smaller. */
interface Long {
  title: boolean;
  artist: boolean;
}

interface Shown extends Names {
  long: Long;
  /** What was counted. */
  counted: string;
}

/**
 * What is on air, with the show under it. The new names come in while the old
 * ones go, in a room that is always as high, so that nothing else on the page
 * moves. `children` gets to know when long names leave the show less room.
 */
export function Song({
  title,
  artist,
  small,
  children,
}: Names & { small: boolean; children: (tight: boolean) => ReactNode }) {
  const { styles } = useContext(Look);
  const [now, setNow] = useState<Shown | null>(null);
  const [old, setOld] = useState<Shown | null>(null);
  const name = (names: Names) => `${names.title}\n${names.artist}`;
  const key = `${small} ${name({ title, artist })}`;
  return (
    <View style={[styles.about, small && styles.aboutSmall]}>
      {now?.counted === key ? null : (
        <Count
          key={key}
          {...{ title, artist, small }}
          onCounted={(long) => {
            if (now && name(now) !== name({ title, artist })) setOld(now);
            setNow({ title, artist, long, counted: key });
          }}
        />
      )}
      <View style={styles.song}>
        {old ? (
          <Fading
            key={`old ${name(old)}`}
            {...{ ...old, small }}
            going
            onGone={() => setOld(null)}
          />
        ) : null}
        {now ? <Fading key={name(now)} {...{ ...now, small }} /> : null}
      </View>
      {children(now !== null && (now.long.title || now.long.artist))}
    </View>
  );
}

const titleStyle = (styles: Styles, title: string, small: boolean) =>
  title.length > 14 || small
    ? styles.titleLong
    : [styles.title, isTelugu(title) && styles.titleTelugu];

/** Counts the lines out of sight, so that the page never makes room twice. */
function Count({
  title,
  artist,
  small,
  onCounted,
}: Names & { small: boolean; onCounted: (long: Long) => void }) {
  const { styles } = useContext(Look);
  const counted = useRef<Partial<Long>>({});
  const count =
    (part: keyof Long): TextProps["onTextLayout"] =>
    ({ nativeEvent }) => {
      const known = {
        ...counted.current,
        [part]: nativeEvent.lines.length > 1,
      };
      counted.current = known;
      if (known.title === undefined) return;
      if (artist && known.artist === undefined) return;
      onCounted({ title: known.title, artist: known.artist ?? false });
    };
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.songWords, styles.songCount]}
    >
      <Words
        text={title}
        lines={2}
        style={[styles.songLine, titleStyle(styles, title, small)]}
        onTextLayout={count("title")}
      />
      {artist ? (
        <Words
          text={artist}
          lines={2}
          style={[styles.songLine, styles.artist]}
          onTextLayout={count("artist")}
        />
      ) : null}
    </View>
  );
}

function Fading({
  title,
  artist,
  small,
  long,
  going = false,
  onGone,
}: Names & {
  small: boolean;
  long: Long;
  going?: boolean;
  onGone?: () => void;
}) {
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
        style={[
          styles.songLine,
          titleStyle(styles, title, small),
          long.title && styles.titleTwo,
        ]}
      />
      {artist ? (
        <Words
          text={artist}
          lines={long.title ? 1 : 2}
          style={[
            styles.songLine,
            styles.artist,
            long.artist && styles.artistTwo,
          ]}
        />
      ) : null}
    </Animated.View>
  );
}
