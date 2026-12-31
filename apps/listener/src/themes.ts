import { guessedSpot, sunOver } from "./daylight.ts";
import type { Spot } from "./daylight.ts";

/**
 * The website has the same three, in the same order: apps/web/styles.css.
 * `sky` goes from top to bottom with `glow` behind Singing chai. `air` is the
 * scene's sky, from top to hills.
 */
export const themes = [
  {
    id: "sunset",
    label: "Sunset",
    icon: "🌅",
    light: false,
    base: "#1a1020",
    text: "#fffaf5",
    soft: "rgba(255,242,232,0.88)",
    muted: "rgba(255,234,218,0.78)",
    accent: "#ffd992",
    off: "#ff6183",
    live: "#ff355a",
    subtle: "rgba(255,255,255,0.12)",
    pressed: "rgba(255,255,255,0.22)",
    border: "rgba(255,255,255,0.2)",
    panel: "#180e20",
    fill: "#fff6ec",
    empty: "rgba(255,255,255,0.22)",
    play: ["#fffaf4", "#ffd7b0", "#ffb69e"],
    playInk: "#341522",
    sky: ["#5a2340", "#2b1230", "#170b18"],
    glow: "#f07a4a",
    air: ["#3a1d4d", "#a8455f", "#f79a62"],
  },
  {
    id: "midnight",
    label: "Midnight",
    icon: "🌙",
    light: false,
    base: "#0a1026",
    text: "#f5f8ff",
    soft: "rgba(226,234,255,0.9)",
    muted: "rgba(196,210,255,0.78)",
    accent: "#fface7",
    off: "#a78bfa",
    live: "#ff3e7f",
    subtle: "rgba(255,255,255,0.12)",
    pressed: "rgba(255,255,255,0.22)",
    border: "rgba(173,196,255,0.24)",
    panel: "#0a102a",
    fill: "#edf4ff",
    empty: "rgba(255,255,255,0.2)",
    play: ["#ffffff", "#cae8ff", "#d7bbff"],
    playInk: "#14193c",
    sky: ["#15234e", "#0c1533", "#070a18"],
    glow: "#4a74cf",
    air: ["#080d29", "#182a68", "#3f5fb5"],
  },
  {
    id: "chai",
    label: "Chai Day",
    icon: "☕",
    light: true,
    base: "#fbf0e3",
    text: "#24130d",
    soft: "rgba(46,24,14,0.88)",
    muted: "rgba(80,42,26,0.85)",
    accent: "#b8420c",
    off: "#d93f72",
    live: "#e5204c",
    subtle: "rgba(68,34,16,0.09)",
    pressed: "rgba(68,34,16,0.16)",
    border: "rgba(110,56,24,0.22)",
    panel: "#fff8ee",
    fill: "#3a1f14",
    empty: "rgba(68,34,16,0.16)",
    play: ["#ff9e3b", "#ec4e3b", "#d43878"],
    playInk: "#fffaf5",
    sky: ["#fffaf2", "#fdf3e6", "#fbead6"],
    glow: "#ffc987",
    air: ["#7cc3ee", "#bfe3f3", "#fff1d2"],
  },
] as const;

export type Theme = (typeof themes)[number];

/** One theme for always, or the one that suits the sky outside. */
export type Choice = Theme["id"] | "auto";

/** A name from an older or newer app, or none at all, means automatic. */
export const choiceNamed = (saved: string | null): Choice =>
  themes.find(({ id }) => id === saved)?.id ?? "auto";

const themeNamed = (wanted: Theme["id"]): Theme =>
  themes.find(({ id }) => id === wanted)!;

/** Under this the evening sun is low and golden. */
const LOW = 9;
/** Under this it is dark. */
const DARK = -6;

/** The morning and the day, the evening, or the night over that place. */
export function themeNow(choice: Choice, place: Spot | null, at: Date): Theme {
  if (choice !== "auto") return themeNamed(choice);
  const { height, rising } = sunOver(place ?? guessedSpot(at), at);
  if (height < DARK) return themeNamed("midnight");
  return themeNamed(rising || height > LOW ? "chai" : "sunset");
}
