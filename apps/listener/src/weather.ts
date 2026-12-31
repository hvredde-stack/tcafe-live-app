/** Where the phone is, roughly, with the phone's own name for it. */
export interface Place {
  lat: number;
  lon: number;
  city: string | null;
  /** A state or province: "TX" on an iPhone, "Texas" on Android. */
  region: string | null;
  /** Two letters, such as US. */
  country: string | null;
}

/** Where the phone keeps it. Something here means the listener said yes. */
export const SHARED_PLACE = "shared-place";

/** Null when the phone cannot say right now. */
export type Found = Place | "refused" | null;

/** The place from the last time, so that the city is there at once. */
export function parsePlace(saved: string | null): Place | null {
  try {
    const { lat, lon, city, region, country } = JSON.parse(
      saved ?? "",
    ) as Place;
    if (![lat, lon].every(Number.isFinite)) return null;
    return {
      ...{ lat, lon, city: city ?? null },
      ...{ region: region ?? null, country: country ?? null },
    };
  } catch {
    return null;
  }
}

/** All that the station keeps about the place, and only once it was shared. */
export const sharedCity = (place: Place | null) =>
  place?.city
    ? { city: place.city, region: place.region, country: place.country }
    : undefined;

const rough = (degrees: number) => Math.round(degrees * 10) / 10;

/** What the phone keeps: an area of about 10 km, not the exact place. */
export const roughly = (place: Place): Place => ({
  ...place,
  ...{ lat: rough(place.lat), lon: rough(place.lon) },
});

/** One decimal is an area of about 10 km. More never leaves the phone. */
export const temperatureQuery = ({ lat, lon }: Place) =>
  `/api/temperature?lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}`;

const skies = [
  "clear",
  "some-clouds",
  "clouds",
  "fog",
  "rain",
  "snow",
] as const;
export interface Weather {
  celsius: number;
  /** Null when the station does not know. */
  sky: (typeof skies)[number] | null;
  /** How hard it rains or snows: 1 a little, 3 a lot. */
  much: number;
  /** Kilometres an hour. */
  wind: number;
  /** Snow lies on the ground. */
  white: boolean;
}

/** An older station sends only the temperature. */
export function parseWeather(value: unknown): Weather {
  const { celsius, sky, much, wind, white } = (value ?? {}) as Record<
    string,
    unknown
  >;
  if (typeof celsius !== "number") throw new Error("Not a temperature");
  return {
    celsius,
    sky: skies.find((known) => known === sky) ?? null,
    much: typeof much === "number" ? Math.min(3, Math.max(0, much)) : 0,
    wind: typeof wind === "number" ? wind : 0,
    white: white === true,
  };
}

/** From here a clear day feels hot, and the sun in the app grows. */
const HOT = 27;

/** What the scene behind Singing chai shows of the weather outside. */
export function outside(weather: Weather | null) {
  const { celsius = 0, sky, much, wind, white } = weather ?? {};
  const open = sky === "clear" || sky === "some-clouds";
  const falls = sky === "rain" || sky === "snow" ? sky : null;
  return {
    falls,
    /** 1 to 3. */
    much: falls ? Math.max(1, much ?? 1) : 0,
    fog: sky === "fog",
    /** How much grey hides the sky's own colours, from 0 to 1. */
    grey: sky === "rain" ? 0.5 + 0.1 * much! : sky && !open ? 0.5 : 0,
    clouds: !sky ? 3 : sky === "clear" ? 1 : sky === "some-clouds" ? 4 : 6,
    hot: open && celsius >= HOT,
    /** Three steps, so that the clouds do not jump at each small change. */
    wind: !wind || wind < 20 ? 1 : wind < 40 ? 2 : 3,
    white: Boolean(white) || sky === "snow",
  };
}
export type Outside = ReturnType<typeof outside>;

/** As people there say it: Fahrenheit in the United States. */
export function degrees(celsius: number, country: string | null) {
  const american = country === "US";
  const value = Math.round(american ? (celsius * 9) / 5 + 32 : celsius);
  // Also turns -0 into 0.
  const said = value < 0 ? `−${-value}` : `${value || 0}`;
  return `${said}°${american ? "F" : "C"}`;
}
