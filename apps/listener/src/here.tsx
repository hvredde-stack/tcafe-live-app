import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Image, Pressable, Text, View } from "react-native";
import pin from "../assets/scenery/pin.webp";
import { Look, Words } from "./look";
import { Sheet } from "./sheet";
import { Privacy } from "./privacy";
import { degrees, parsePlace, roughly, SHARED_PLACE } from "./weather";
import type { Found, Place } from "./weather";

const EVERY_MS = 15 * 60_000;
/** An older temperature is not shown when no new one comes. */
const OLD_MS = 2 * 3_600_000;
/** About 10 km. */
const NEAR_DEGREES = 0.1;

interface Phone {
  /** With `ask` the phone may put its question; else it never does. */
  locate: (ask: boolean) => Promise<Found>;
  fetchTemperature: (place: Place) => Promise<number>;
  saved: (key: string) => string | null;
  save: (key: string, value: string) => void;
}

/**
 * The city the listener chose to share and its temperature, new at each
 * opening and every 15 minutes. Without that choice it looks for nothing.
 */
function useHere({ locate, fetchTemperature, saved, save }: Phone) {
  const [place, setPlace] = useState(() => parsePlace(saved(SHARED_PLACE)));
  const [weather, setWeather] = useState<{
    celsius: number;
    at: number;
  } | null>(null);
  const last = useRef(place);
  const busy = useRef(false);

  const keep = useCallback(
    (next: Place | null) => {
      // The last city's temperature is not this city's.
      if (last.current?.city !== next?.city) setWeather(null);
      last.current = next;
      setPlace(next);
      save(SHARED_PLACE, next ? JSON.stringify(next) : "");
    },
    [save],
  );
  const read = useCallback(
    (at: Place) =>
      fetchTemperature(at).then(
        (celsius) => {
          // Meanwhile the phone may have found another place.
          if (last.current === at) setWeather({ celsius, at: Date.now() });
        },
        () =>
          setWeather((before) =>
            before && Date.now() - before.at < OLD_MS ? before : null,
          ),
      ),
    [fetchTemperature],
  );

  const refresh = useCallback(async () => {
    const old = last.current;
    if (!old || busy.current) return;
    busy.current = true;
    // The last place at once: finding the new one can take half a minute.
    void read(old);
    const found = await locate(false).catch(() => null);
    busy.current = false;
    // Removed while the phone was looking.
    if (!found || !last.current) return;
    if (found === "refused") return keep(null);
    // The phone sometimes finds no name; close by, the last one still holds.
    const near =
      Math.hypot(found.lat - old.lat, found.lon - old.lon) < NEAR_DEGREES;
    const next = found.city || !near ? roughly(found) : old;
    keep(next);
    void read(next);
  }, [locate, read, keep]);

  const share = useCallback(
    async (stillWanted: () => boolean) => {
      const found = await locate(true).catch(() => null);
      if (!found || found === "refused" || !stillWanted()) return false;
      const place = roughly(found);
      keep(place);
      void read(place);
      return true;
    },
    [locate, read, keep],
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
  const remove = useCallback(() => keep(null), [keep]);
  return { place, celsius: weather?.celsius ?? null, share, remove };
}

/** A pin, the city and the temperature in the sky above Singing chai. */
export function Here({ small, ...phone }: Phone & { small: boolean }) {
  const { styles } = useContext(Look);
  const { place, celsius, share, remove } = useHere(phone);
  const [open, setOpen] = useState(false);
  const city = place ? (place.city ?? "Near you") : "Add your city";
  const temperature =
    place && celsius !== null ? degrees(celsius, place.country) : "";
  const warmth = temperature ? (
    <Words text={temperature} style={styles.hereDegrees} />
  ) : null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${city} ${temperature}`.trim()}
        accessibilityHint={
          place ? "Shows what is saved" : "Explains what is saved first"
        }
        hitSlop={6}
        onPress={() => setOpen(true)}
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
      <Sheet title="Your city" open={open} onClose={() => setOpen(false)}>
        <CityChoice
          place={place}
          share={share}
          remove={remove}
          onClose={() => setOpen(false)}
        />
      </Sheet>
    </>
  );
}

/** Says what is saved before anything is, and takes it back as easily. */
function CityChoice({
  place,
  share,
  remove,
  onClose,
}: {
  place: Place | null;
  share: (stillWanted: () => boolean) => Promise<boolean>;
  remove: () => void;
  onClose: () => void;
}) {
  const { styles } = useContext(Look);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Closing the panel while the phone still looks is a no.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const press = async () => {
    if (place) {
      remove();
      return onClose();
    }
    setProblem("");
    setBusy(true);
    const done = await share(() => open.current);
    if (!open.current) return;
    setBusy(false);
    if (done) onClose();
    else
      setProblem(
        "Your phone did not share a place. You can allow it in the phone’s settings and try again.",
      );
  };
  return (
    <>
      <Text style={styles.sheetNote}>
        {place
          ? place.city
            ? `${place.city} is saved. TCafe Live shows its weather here and counts your listening for that city.`
            : "Your phone could not name your city yet, so you see only the weather. It tries again by itself."
          : "See your city’s weather here. TCafe Live also counts your listening for that city, so we can plan shows for your area."}
      </Text>
      <Text style={styles.sheetNote}>
        {place
          ? "If you remove it, your next listening is no longer counted for a city."
          : "We save only the city, never your exact place, name or number. You can remove it at any time."}
      </Text>
      {problem ? (
        <Text style={styles.problem} accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={() => void press()}
        style={({ pressed }) => [styles.send, pressed && styles.playPressed]}
      >
        <Text style={styles.sendText}>
          {place
            ? "Remove my city"
            : busy
              ? "Finding your city…"
              : "Save my city"}
        </Text>
      </Pressable>
      {place ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          style={styles.second}
        >
          <Text style={styles.sheetCloseText}>Not now</Text>
        </Pressable>
      )}
      <Privacy />
    </>
  );
}
