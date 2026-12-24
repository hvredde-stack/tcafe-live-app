/** The website's themes, in its order: apps/web/app.js and styles.css. */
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
    panel: "rgba(24,14,32,0.98)",
    fill: "#fff6ec",
    empty: "rgba(255,255,255,0.22)",
    play: ["#fffaf4", "#ffd7b0", "#ffb69e"],
    playInk: "#341522",
    shadow: { y: 2, blur: 16, color: "rgba(8, 5, 16, 0.48)" },
    scrim: [
      [0, "#0e0916", 0.46],
      [0.22, "#0e0916", 0],
      [0.38, "#0e0816", 0],
      [0.56, "#0e0816", 0.52],
      [0.76, "#0b0712", 0.86],
      [1, "#09050f", 0.95],
    ],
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
    panel: "rgba(10,16,42,0.98)",
    fill: "#edf4ff",
    empty: "rgba(255,255,255,0.2)",
    play: ["#ffffff", "#cae8ff", "#d7bbff"],
    playInk: "#14193c",
    shadow: { y: 2, blur: 16, color: "rgba(8, 5, 16, 0.48)" },
    scrim: [
      [0, "#060b20", 0.48],
      [0.22, "#060b20", 0],
      [0.4, "#050818", 0],
      [0.58, "#050818", 0.5],
      [0.78, "#040714", 0.84],
      [1, "#040714", 0.95],
    ],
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
    panel: "rgba(255,248,238,0.98)",
    fill: "#3a1f14",
    empty: "rgba(68,34,16,0.16)",
    play: ["#ff9e3b", "#ec4e3b", "#d43878"],
    playInk: "#fffaf5",
    shadow: { y: 1, blur: 10, color: "rgba(255, 246, 236, 0.72)" },
    scrim: [
      [0, "#fff8ee", 0.56],
      [0.22, "#fff8ee", 0],
      [0.38, "#fef2e2", 0],
      [0.56, "#fef2e2", 0.56],
      [0.76, "#fdefde", 0.88],
      [1, "#fceddb", 0.96],
    ],
  },
] as const;

export type Theme = (typeof themes)[number];

/** A saved name from an older or newer app falls back to the first theme. */
export function themeNamed(id: string | null): Theme {
  return themes.find((theme) => theme.id === id) ?? themes[0];
}

export function themeAfter(theme: Theme): Theme {
  return themes[(themes.indexOf(theme) + 1) % themes.length];
}

/**
 * On a short screen or with large text the words start higher, over the bright
 * part of the picture, so the shading starts higher too.
 */
export function shadeFor(theme: Theme, small: boolean) {
  return theme.scrim.map(([offset, color, opacity], index) => ({
    offset:
      small && index > 1 && offset < 1 ? Math.max(0.22, offset - 0.2) : offset,
    color,
    opacity,
  }));
}
