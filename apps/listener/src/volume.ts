/**
 * The slider is the phone's own media volume, from 0 to 1. The phone is the
 * only source of the level: the app asks for a change and shows what the
 * phone reports, so the side buttons and the slider cannot disagree.
 */
export interface Volume {
  level: number;
  /** The last level with sound, for unmuting. */
  before: number;
}

const DEFAULT_LEVEL = 0.5;

export function volumeReported(volume: Volume | null, level: number): Volume {
  const safe = Number.isFinite(level) ? Math.min(1, Math.max(0, level)) : 0;
  return {
    level: safe,
    before: safe > 0 ? safe : (volume?.before ?? DEFAULT_LEVEL),
  };
}

/** The level to ask for when the mute button is pressed. */
export function muteTarget({ level, before }: Volume) {
  return level > 0 ? 0 : before;
}

export function nudged({ level }: Volume, change: number) {
  return Math.min(1, Math.max(0, Math.round((level + change) * 100) / 100));
}

/** Where a finger on the slider points. */
export function levelAt(x: number, width: number) {
  return width > 0 ? Math.min(1, Math.max(0, x / width)) : 0;
}
