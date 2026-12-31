/** Where the sun stands over a place, good to about a degree. */
export interface Spot {
  lat: number;
  lon: number;
}

const rad = Math.PI / 180;

/** Degrees above the horizon, less than 0 at night, and whether it rises. */
export function sunOver({ lat, lon }: Spot, at: Date) {
  // The Astronomical Almanac's short formulas; days since noon, 1 January 2000.
  const days = at.getTime() / 86_400_000 - 10_957.5;
  const g = (357.529 + 0.98560028 * days) * rad;
  const long =
    (280.459 +
      0.98564736 * days +
      1.915 * Math.sin(g) +
      0.02 * Math.sin(2 * g)) *
    rad;
  const tilt = 23.439 * rad;
  const right = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long));
  const declination = Math.asin(Math.sin(tilt) * Math.sin(long));
  const turned = (18.697374558 + 24.06570982441908 * days) * 15 + lon;
  /** 0 at noon; before that its sine is negative. */
  const hour = turned * rad - right;
  const height = Math.asin(
    Math.sin(lat * rad) * Math.sin(declination) +
      Math.cos(lat * rad) * Math.cos(declination) * Math.cos(hour),
  );
  return { height: height / rad, rising: Math.sin(hour) < 0 };
}

/**
 * Without a city: the middle of the phone's time zone, as far north as most
 * of our listeners. It asks for nothing and is right to within the hour.
 */
export function guessedSpot(at: Date): Spot {
  // In January, because summer time moves the clock and not the place.
  const minutes = new Date(at.getFullYear(), 0, 1).getTimezoneOffset();
  return { lat: 35, lon: -minutes / 4 };
}
