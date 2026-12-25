import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Image, Pressable, View } from "react-native";
import pin from "../assets/scenery/pin.webp";
import { Look, Words } from "./look";
import { degrees, parsePlace } from "./weather";
import type { Found, Place } from "./weather";

const EVERY_MS = 15 * 60_000;
/** An older temperature is not shown when no new one comes. */
const OLD_MS = 2 * 3_600_000;

interface Phone {
  /** After a tap it asks the listener again; by itself only the first time. */
  locate: (tapped: boolean) => Promise<Found>;
  fetchTemperature: (place: Place) => Promise<number>;
  saved: (key: string) => string | null;
  save: (key: string, value: string) => void;
}

/** The place and its temperature, new at each opening and every 15 minutes. */
function useHere({ locate, fetchTemperature, saved, save }: Phone) {
  const [place, setPlace] = useState(() => parsePlace(saved("place")));
  const [weather, setWeather] = useState<{
    celsius: number;
    at: number;
  } | null>(null);
  const last = useRef(place);
  const busy = useRef(false);

  const refresh = useCallback(
    async (tapped = false) => {
      const read = (at: Place) =>
        fetchTemperature(at).then(
          (celsius) => {
            // Meanwhile the phone may have found another place.
            if (last.current === at) setWeather({ celsius, at: Date.now() });
          },
          () =>
            setWeather((before) =>
              before && Date.now() - before.at < OLD_MS ? before : null,
            ),
        );
      if (busy.current) return;
      busy.current = true;
      // The last place at once: finding the new one can take half a minute.
      const old = last.current;
      if (old) void read(old);
      const found = await locate(tapped).catch(() => null);
      busy.current = false;
      if (!found) return;
      if (found === "refused") {
        last.current = null;
        setPlace(null);
        setWeather(null);
        save("place", "");
        return;
      }
      last.current = found;
      setPlace(found);
      save("place", JSON.stringify(found));
      // The last city's temperature is not this city's.
      if (old && old.city !== found.city) setWeather(null);
      await read(found);
    },
    [locate, fetchTemperature, save],
  );

  useEffect(() => {
    void refresh();
    // Music keeps an iPhone's timers going behind the lock screen.
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, EVERY_MS);
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      clearInterval(timer);
      app.remove();
    };
  }, [refresh]);
  return { place, celsius: weather?.celsius ?? null, refresh };
}

/** A pin, the city and the temperature in the sky above Singing chai. */
export function Here({ small, ...phone }: Phone & { small: boolean }) {
  const { styles } = useContext(Look);
  const { place, celsius, refresh } = useHere(phone);
  const city = place ? (place.city ?? "Near you") : "Turn on location";
  const temperature =
    place && celsius !== null ? degrees(celsius, place.country) : "";
  const warmth = temperature ? (
    <Words text={temperature} style={styles.hereDegrees} />
  ) : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${city} ${temperature}`.trim()}
      accessibilityHint={
        place ? "Updates your location" : "Shows your city and its temperature"
      }
      hitSlop={6}
      onPress={() => void refresh(true)}
      style={({ pressed }) => [
        styles.here,
        small && styles.hereSmall,
        pressed && styles.herePressed,
      ]}
    >
      {small ? (
        // The city has the whole width, under the pin and the temperature.
        <>
          <View style={styles.hereTop}>
            <Image source={pin} style={styles.pin} accessible={false} />
            {warmth}
          </View>
          <Words
            text={city}
            lines={2}
            style={{ ...styles.hereCity, ...styles.hereCitySmall }}
          />
        </>
      ) : (
        <>
          <Image source={pin} style={styles.pin} accessible={false} />
          <Words text={city} style={styles.hereCity} />
          {warmth}
        </>
      )}
    </Pressable>
  );
}
