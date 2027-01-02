export const statusPath = "/api/station";
export const streamPath = "/live.mp3";
/**
 * How far listeners are behind the studio. The station hands a player this much
 * sound at once, so that a gap in the phone's network is not heard. The song's
 * name on the screen waits as long (`services/api/v2/heard.ts`).
 */
export const HEAD_START_SECONDS = 20;
export const schedulePath = "/api/schedule";
export const shoutoutsPath = "/api/shoutouts";
export const votesPath = "/api/votes";
/**
 * Hearts and shares from the app: `{ title, kind, count, voter }`, for what is
 * on air now or was just before.
 */
export const reactionsPath = "/api/reactions";

/** Longest Studio take, in seconds, that the API records and the station plays. */
export const MAX_TAKE_SECONDS = 480;
/** The same limit in bytes of mono 24 kHz 16-bit PCM. */
export const MAX_TAKE_BYTES = 48_000 * MAX_TAKE_SECONDS;
/** Longest Studio script, in characters. */
export const MAX_SCRIPT_CHARS = 6000;
/** Most lines in a two-host take; the hosts alternate, starting with the first. */
export const MAX_DUO_LINES = 40;

export interface StationStatus {
  name: string;
  live: boolean;
  track: string | null;
  streamUrl?: string;
}

export interface NowPlayingTrack {
  title: string;
  artist: string | null;
  album: string | null;
  artworkUrl: string | null;
  startedAt: string | null;
  durationSeconds: number | null;
}

export interface ShowBlock {
  id: string;
  title: string;
  description: string;
  hostName: string;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  timezone: string;
}

export interface PublicStationStatus extends StationStatus {
  streamUrl: string;
  hlsUrl?: string | null;
  listeners: number | null;
  currentTrack: NowPlayingTrack | null;
  recentTracks: NowPlayingTrack[];
  currentShow: ShowBlock | null;
  updatedAt: string;
}

export interface StationSchedule {
  timezone: string;
  currentShow: ShowBlock | null;
  blocks: ShowBlock[];
}

export type ShoutoutRegion = "US" | "CA" | "OTHER";
export type ShoutoutStatus = "pending" | "approved" | "aired" | "rejected";

export interface Shoutout {
  id: string;
  listenerName: string;
  city: string | null;
  region: ShoutoutRegion;
  message: string;
  dedicationTrackHint: string | null;
  status: ShoutoutStatus;
  createdAt: string;
}

export interface ShoutoutSubmission {
  listenerName: string;
  city?: string | null;
  region?: ShoutoutRegion;
  message: string;
  dedicationTrackHint?: string | null;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object") {
    throw new Error(`Invalid ${label}`);
  }
  return value as Record<string, unknown>;
}

function asNullableString(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new Error(`Invalid ${label}`);
  return value;
}

function asNullableNumber(value: unknown, label: string): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid ${label}`);
  }
  return value;
}

export function parseTrack(value: unknown): NowPlayingTrack {
  const record = asRecord(value, "track");
  if (typeof record.title !== "string" || !record.title.trim()) {
    throw new Error("Invalid track title");
  }
  return {
    title: record.title,
    artist: asNullableString(record.artist, "track artist"),
    album: asNullableString(record.album, "track album"),
    artworkUrl: asNullableString(record.artworkUrl, "track artworkUrl"),
    startedAt: asNullableString(record.startedAt, "track startedAt"),
    durationSeconds: asNullableNumber(
      record.durationSeconds,
      "track durationSeconds",
    ),
  };
}

export function parseShowBlock(value: unknown): ShowBlock {
  const record = asRecord(value, "show block");
  if (
    typeof record.id !== "string" ||
    typeof record.title !== "string" ||
    typeof record.description !== "string" ||
    typeof record.hostName !== "string" ||
    !Array.isArray(record.daysOfWeek) ||
    record.daysOfWeek.some(
      (day) => typeof day !== "number" || day < 0 || day > 6,
    ) ||
    typeof record.startTime !== "string" ||
    typeof record.endTime !== "string" ||
    typeof record.timezone !== "string"
  ) {
    throw new Error("Invalid show block");
  }
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    hostName: record.hostName,
    daysOfWeek: [...record.daysOfWeek],
    startTime: record.startTime,
    endTime: record.endTime,
    timezone: record.timezone,
  };
}

export function parseStatus(value: unknown): StationStatus {
  const record = asRecord(value, "station status");
  if (
    typeof record.name !== "string" ||
    typeof record.live !== "boolean" ||
    (record.track !== null && typeof record.track !== "string")
  ) {
    throw new Error("Invalid station status");
  }
  const streamUrl =
    typeof record.streamUrl === "string" &&
    /^https?:\/\//i.test(record.streamUrl)
      ? record.streamUrl
      : undefined;
  return streamUrl
    ? { name: record.name, live: record.live, track: record.track, streamUrl }
    : { name: record.name, live: record.live, track: record.track };
}

export function parsePublicStatus(value: unknown): PublicStationStatus {
  const base = parseStatus(value);
  const record = asRecord(value, "public station status");
  if (
    typeof record.streamUrl !== "string" ||
    typeof record.updatedAt !== "string" ||
    !Array.isArray(record.recentTracks)
  ) {
    throw new Error("Invalid public station status");
  }
  return {
    ...base,
    streamUrl: record.streamUrl,
    hlsUrl: asNullableString(record.hlsUrl, "hlsUrl"),
    listeners: asNullableNumber(record.listeners, "listeners"),
    currentTrack:
      record.currentTrack === null || record.currentTrack === undefined
        ? null
        : parseTrack(record.currentTrack),
    recentTracks: record.recentTracks.map(parseTrack),
    currentShow:
      record.currentShow === null || record.currentShow === undefined
        ? null
        : parseShowBlock(record.currentShow),
    updatedAt: record.updatedAt,
  };
}

export function parseSchedule(value: unknown): StationSchedule {
  const record = asRecord(value, "station schedule");
  if (typeof record.timezone !== "string" || !Array.isArray(record.blocks)) {
    throw new Error("Invalid station schedule");
  }
  return {
    timezone: record.timezone,
    currentShow:
      record.currentShow === null || record.currentShow === undefined
        ? null
        : parseShowBlock(record.currentShow),
    blocks: record.blocks.map(parseShowBlock),
  };
}

export function parseShoutout(value: unknown): Shoutout {
  const record = asRecord(value, "shoutout");
  if (
    typeof record.id !== "string" ||
    typeof record.listenerName !== "string" ||
    typeof record.message !== "string" ||
    typeof record.createdAt !== "string" ||
    (record.region !== "US" &&
      record.region !== "CA" &&
      record.region !== "OTHER") ||
    (record.status !== "pending" &&
      record.status !== "approved" &&
      record.status !== "aired" &&
      record.status !== "rejected")
  ) {
    throw new Error("Invalid shoutout");
  }
  return {
    id: record.id,
    listenerName: record.listenerName,
    city: asNullableString(record.city, "shoutout city"),
    region: record.region,
    message: record.message,
    dedicationTrackHint: asNullableString(
      record.dedicationTrackHint,
      "shoutout dedicationTrackHint",
    ),
    status: record.status,
    createdAt: record.createdAt,
  };
}

export function parseShoutoutList(value: unknown): Shoutout[] {
  const record = asRecord(value, "shoutout response");
  if (!Array.isArray(record.shoutouts)) {
    throw new Error("Invalid shoutout list");
  }
  return record.shoutouts.map(parseShoutout);
}

/**
 * Daily song length cap, kept and applied by the station. While the window
 * is open, a song still playing at `seconds` fades out and the next item
 * (an after-song break, then the next song) follows as at a natural end.
 * Hours are 0-24 in `timeZone`; a window may cross midnight.
 */
export interface SongCap {
  enabled: boolean;
  seconds: number;
  startHour: number;
  endHour: number;
  timeZone: string;
}

export const DEFAULT_SONG_CAP: SongCap = {
  enabled: true,
  seconds: 180,
  startHour: 5,
  endHour: 24,
  timeZone: "America/Toronto",
};

/** A complete, valid cap from a partial update, or an error message. */
export function parseSongCap(
  input: unknown,
  base: SongCap = DEFAULT_SONG_CAP,
): SongCap | { error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input))
    return { error: "Send the song cap as a JSON object." };
  const o = input as Record<string, unknown>;
  // Only the five settings, never status fields that travel with a cap.
  const next: SongCap = {
    enabled: base.enabled,
    seconds: base.seconds,
    startHour: base.startHour,
    endHour: base.endHour,
    timeZone: base.timeZone,
  };
  if (o.enabled !== undefined) {
    if (typeof o.enabled !== "boolean")
      return { error: "enabled is true or false." };
    next.enabled = o.enabled;
  }
  const whole = (v: unknown, min: number, max: number) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
  if (o.seconds !== undefined) {
    if (!whole(o.seconds, 60, 600))
      return { error: "seconds is a whole number from 60 to 600." };
    next.seconds = o.seconds as number;
  }
  if (o.startHour !== undefined) {
    if (!whole(o.startHour, 0, 23))
      return { error: "startHour is a whole hour from 0 to 23." };
    next.startHour = o.startHour as number;
  }
  if (o.endHour !== undefined) {
    if (!whole(o.endHour, 1, 24))
      return { error: "endHour is a whole hour from 1 to 24." };
    next.endHour = o.endHour as number;
  }
  if (next.startHour === next.endHour % 24 && next.endHour !== 24)
    return { error: "startHour and endHour must differ." };
  if (o.timeZone !== undefined) {
    if (typeof o.timeZone !== "string" || !o.timeZone || o.timeZone.length > 64)
      return { error: "timeZone is an IANA name such as America/Toronto." };
    try {
      new Intl.DateTimeFormat("en", { timeZone: o.timeZone });
    } catch {
      return { error: "timeZone is an IANA name such as America/Toronto." };
    }
    next.timeZone = o.timeZone;
  }
  return next;
}

/** Whether the cap applies to a song that starts at `at`. */
export function songCapActive(cap: SongCap, at: Date = new Date()): boolean {
  if (!cap.enabled) return false;
  const hour =
    Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: cap.timeZone,
        hour: "2-digit",
        hourCycle: "h23",
      }).format(at),
    ) % 24;
  const start = cap.startHour;
  const end = cap.endHour;
  return start < end
    ? hour >= start && hour < end
    : hour >= start || hour < end;
}
