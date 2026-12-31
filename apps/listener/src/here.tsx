import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { AppState, Image, View } from "react-native";
import pin from "../assets/scenery/pin.webp";
import { Label, Look, Words } from "./look";
import { Sheet } from "./sheet";
import { Press } from "./press";
import { Privacy } from "./privacy";
import { degrees, parsePlace, roughly, SHARED_PLACE } from "./weather";
import type { Found, Place, Weather } from "./weather";

const EVERY_MS = 15 * 60_000;
/** An older temperature is not shown when no new one comes. */
const OLD_MS = 2 * 3_600_000;
/** About 10 km. */
const NEAR_DEGREES = 0.1;

interface Phone {
  /** With `ask` the phone may put its question; else it never does. */
  locate: (ask: boolean) => Promise<Found>;
  fetchWeather: (place: Place) => Promise<Weather>;
  saved: (key: string) => string | null;
  save: (key: string, value: string) => void;
}

/**
 * The city the listener chose to share and its weather, new at each opening
 * and every 15 minutes. Without that choice it looks for nothing.
 */
export function useHere({ locate, fetchWeather, saved, save }: Phone) {
  const [place, setPlace] = useState(() => parsePlace(saved(SHARED_PLACE)));
  const [known, setKnown] = useState<{ weather: Weather; at: number } | null>(
    null,
  );
  const last = useRef(place);
  const busy = useRef(false);

  const keep = useCallback(
    (next: Place | null) => {
      // The last city's weather is not this city's.
      if (last.current?.city !== next?.city) setKnown(null);
      last.current = next;
      setPlace(next);
      save(SHARED_PLACE, next ? JSON.stringify(next) : "");
    },
    [save],
  );
  const read = useCallback(
    (at: Place) =>
      fetchWeather(at).then(
        (weather) => {
          // Meanwhile the phone may have found another place.
          if (last.current === at) setKnown({ weather, at: Date.now() });
        },
        () =>
          setKnown((before) =>
            before && Date.now() - before.at < OLD_MS ? before : null,
          ),
      ),
    [fetchWeather],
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
  return { place, weather: known?.weather ?? null, share, remove };
}

/** A pin, the city and the temperature in the sky above Singing chai. */
export function Here({
  small,
  here,
}: {
  small: boolean;
  here: ReturnType<typeof useHere>;
}) {
  const { styles, t } = useContext(Look);
  const { place, weather, share, remove } = here;
  const [open, setOpen] = useState(false);
  const city = place ? (place.city ?? t("Near you")) : t("Add your city");
  const temperature =
    place && weather ? degrees(weather.celsius, place.country) : "";
  const warmth = temperature ? (
    <Words text={temperature} style={styles.hereDegrees} />
  ) : null;
  return (
    <>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${city} ${temperature}`.trim()}
        accessibilityHint={t(
          place ? "Shows what is saved" : "Explains what is saved first",
        )}
        hitSlop={6}
        onPress={() => setOpen(true)}
        style={[styles.here, small && styles.hereSmall]}
        held={styles.herePressed}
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
      </Press>
      <Sheet title={t("Your city")} open={open} onClose={() => setOpen(false)}>
        <CityChoice
          open={open}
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
  open: shown,
  place,
  share,
  remove,
  onClose,
}: {
  open: boolean;
  place: Place | null;
  share: (stillWanted: () => boolean) => Promise<boolean>;
  remove: () => void;
  onClose: () => void;
}) {
  const { styles, t } = useContext(Look);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Closing the panel while the phone still looks is a no.
  const open = useRef(true);
  useEffect(() => {
    open.current = shown;
    return () => {
      open.current = false;
    };
  }, [shown]);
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
        t(
          "Your phone did not share a place. You can allow it in the phone’s settings and try again.",
        ),
      );
  };
  return (
    <>
      <Label
        style={styles.sheetNote}
        text={
          !place
            ? t(
                "The sky in the app looks like the sky over your city: its rain, snow, clouds and sunset. TCafe Live also counts your listening for that city, so we can plan shows for your area.",
              )
            : place.city
              ? t(
                  "{city} is saved. TCafe Live shows its weather here and counts your listening for that city.",
                  { city: place.city },
                )
              : t(
                  "Your phone could not name your city yet, so you see only the weather. It tries again by itself.",
                )
        }
      />
      <Label
        style={styles.sheetNote}
        text={t(
          place
            ? "If you remove it, your next listening is no longer counted for a city."
            : "We save only the city, never your exact place, name or number. You can remove it at any time.",
        )}
      />
      {problem ? <Label style={styles.problem} text={problem} live /> : null}
      <Press
        accessibilityRole="button"
        accessibilityState={{ busy }}
        disabled={busy}
        onPress={() => void press()}
        style={styles.send}
      >
        <Label
          style={styles.sendText}
          text={t(
            place
              ? "Remove my city"
              : busy
                ? "Finding your city…"
                : "Save my city",
          )}
        />
      </Press>
      {place ? null : (
        <Press
          accessibilityRole="button"
          onPress={onClose}
          style={styles.second}
        >
          <Label style={styles.sheetCloseText} text={t("Not now")} />
        </Press>
      )}
      <Privacy />
    </>
  );
}
