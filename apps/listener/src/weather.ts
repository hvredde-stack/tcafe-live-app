/** Where the phone is, roughly, with the phone's own name for it. */
export interface Place {
  lat: number;
  lon: number;
  city: string | null;
  /** Two letters, such as US. */
  country: string | null;
}

/** Null when the phone cannot say right now. */
export type Found = Place | "refused" | null;

/** The place from the last time, so that the city is there at once. */
export function parsePlace(saved: string | null): Place | null {
  try {
    const { lat, lon, city, country } = JSON.parse(saved ?? "") as Place;
    if (![lat, lon].every(Number.isFinite)) return null;
    return { lat, lon, city: city ?? null, country: country ?? null };
  } catch {
    return null;
  }
}

/** One decimal is an area of about 10 km. More never leaves the phone. */
export const temperatureQuery = ({ lat, lon }: Place) =>
  `/api/temperature?lat=${lat.toFixed(1)}&lon=${lon.toFixed(1)}`;

export function parseTemperature(value: unknown): number {
  const { celsius } = (value ?? {}) as { celsius?: unknown };
  if (typeof celsius !== "number") throw new Error("Not a temperature");
  return celsius;
}

/** As people there say it: Fahrenheit in the United States. */
export function degrees(celsius: number, country: string | null) {
  const american = country === "US";
  const value = Math.round(american ? (celsius * 9) / 5 + 32 : celsius);
  // Also turns -0 into 0.
  const said = value < 0 ? `−${-value}` : `${value || 0}`;
  return `${said}°${american ? "F" : "C"}`;
}
