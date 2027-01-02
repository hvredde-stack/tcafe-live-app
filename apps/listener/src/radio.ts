import { parsePublicStatus } from "@radio/station-contract";
import type {
  NowPlayingTrack,
  PublicStationStatus,
} from "@radio/station-contract";
import { retryDelay } from "@radio/station-contract/reconnect";

/** What the phone's audio player reports. It is the only source of "sound". */
export interface AudioSnapshot {
  /** The listener asked for sound, in the app or on the lock screen. */
  wanted: boolean;
  /** A call or another app has the speaker; the player resumes by itself. */
  interrupted: boolean;
  /** Goes up by one with every new connection to the stream. */
  connection: number;
  phase: "idle" | "buffering" | "playing" | "failed";
  /** How much of this connection has really left the speaker. */
  positionMs: number;
  pausedBy: "listener" | "headphones" | "other-app" | null;
}

export interface Audio {
  play(streamUrl: string): void;
  pause(): void;
  /** Ignored by the player unless `connection` is still the current one. */
  reconnect(streamUrl: string, connection: number): void;
  setNowPlaying(title: string, artist: string, show: string): void;
}

export interface Clock {
  positionSeconds: number;
  durationSeconds: number;
  /** When the position was read, or null while the station itself is paused. */
  readAt: number | null;
}

export interface Station extends PublicStationStatus {
  clock: Clock | null;
}

export type Signal =
  | "loading"
  | "ready"
  | "connecting"
  | "on-air"
  | "reconnecting"
  | "interrupted"
  | "off-air"
  | "offline";

export interface RadioView {
  signal: Signal;
  /** The big button shows pause. */
  wanted: boolean;
  station: Station | null;
  pausedBy: AudioSnapshot["pausedBy"];
  sleepAt: number | null;
}

/** No sound for this long while the player claims to play: not on air. */
export const SILENT_MS = 3000;
/** Fewer listeners than this are not shown: a small number looks empty. */
const CROWD = 25;
/** No sound for this long: open a new connection. */
export const STALLED_MS = 15000;
/** The same, after the phone moved to another network: the old line is dead. */
export const MOVED_MS = 2000;
const POLL_MS = 10000;

const idle: AudioSnapshot = {
  wanted: false,
  interrupted: false,
  connection: 0,
  phase: "idle",
  positionMs: 0,
  pausedBy: null,
};

export function parseStation(value: unknown, now: number): Station {
  const status = parsePublicStatus(value);
  const raw = value as {
    idlePaused?: unknown;
    playback?: { positionSeconds?: unknown; durationSeconds?: unknown } | null;
  };
  const position = raw.playback?.positionSeconds;
  const duration = raw.playback?.durationSeconds;
  const usable =
    status.live &&
    status.currentTrack !== null &&
    typeof position === "number" &&
    Number.isFinite(position) &&
    typeof duration === "number" &&
    Number.isFinite(duration) &&
    duration > 0;
  return {
    ...status,
    clock: usable
      ? {
          positionSeconds: Math.max(0, position),
          durationSeconds: duration,
          readAt: raw.idlePaused === true ? null : now,
        }
      : null,
  };
}

interface Dependencies {
  audio: Audio;
  fetchStation(): Promise<unknown>;
  now?: () => number;
}

/**
 * Decides when to connect, reconnect and say "On Air". It has no timers:
 * React Native stops them in the background, so `tick` is called by the
 * screen while it is visible and by the native player while sound is wanted.
 */
export function createRadio(
  update: (view: RadioView) => void,
  { audio, fetchStation, now = Date.now }: Dependencies,
) {
  let snapshot = idle;
  let station: Station | null = null;
  let failed = false;
  /** Play was pressed; the player has not confirmed it yet. */
  let starting = false;
  let startAttempt = 0;
  let nextStartAt = 0;
  let sleepAt: number | null = null;

  let attempt = 0;
  let retryAt: number | null = null;
  let retriedConnection = -1;
  let retriedAt = 0;
  /** The connection that was open when the phone changed networks. */
  let movedConnection = -1;
  let playingUrl: string | null = null;
  let heard = false;
  let hadSound = false;
  let lastMove = 0;
  let lastTick = 0;

  let request: Promise<void> | null = null;
  let nextPollAt = 0;
  let described = "";
  let published = "";

  function signal(): Signal {
    if (starting || snapshot.wanted) {
      if (snapshot.wanted && snapshot.interrupted) return "interrupted";
      if (onAir()) return "on-air";
      if (station && !station.live && !failed) return "off-air";
      return hadSound || attempt > 0 || startAttempt > 0
        ? "reconnecting"
        : "connecting";
    }
    if (failed) return "offline";
    if (!station) return "loading";
    return station.live ? "ready" : "off-air";
  }

  function onAir() {
    return (
      snapshot.wanted &&
      !snapshot.interrupted &&
      snapshot.phase === "playing" &&
      heard &&
      now() - lastMove < SILENT_MS
    );
  }

  function publish() {
    const view: RadioView = {
      signal: signal(),
      wanted: starting || snapshot.wanted,
      station,
      pausedBy: snapshot.pausedBy,
      sleepAt,
    };
    const key = JSON.stringify(view);
    if (key === published) return;
    published = key;
    update(view);
  }

  function describe() {
    if (!station) return;
    const { title, artist, show } = describeStation(station);
    const key = [title, artist, show].join("\n");
    if (key === described) return;
    described = key;
    audio.setNowPlaying(title, artist, show);
  }

  function begin(url: string) {
    playingUrl = url;
    attempt = 0;
    retryAt = null;
    hadSound = false;
    audio.play(url);
  }

  function refresh(): Promise<void> {
    if (request) return request;
    nextPollAt = now() + POLL_MS;
    request = fetchStation()
      .then((value) => {
        station = parseStation(value, now());
        failed = false;
        describe();
        if (starting) {
          if (station.live) {
            if (playingUrl !== station.streamUrl || !snapshot.wanted)
              begin(station.streamUrl);
          } else nextStartAt = now() + retryDelay(startAttempt++);
        } else if (
          snapshot.wanted &&
          !snapshot.interrupted &&
          station.live &&
          playingUrl !== null &&
          station.streamUrl !== playingUrl
        ) {
          // The station moved its stream; follow it.
          reconnect();
        }
      })
      .catch(() => {
        // A failed status check says nothing about sound that still plays.
        failed = true;
        if (starting) nextStartAt = now() + retryDelay(startAttempt++);
      })
      .finally(() => {
        request = null;
        publish();
      });
    return request;
  }

  function reconnect() {
    if (retriedConnection === snapshot.connection) return;
    const url = station?.streamUrl ?? playingUrl;
    if (!url) return;
    retriedConnection = snapshot.connection;
    retriedAt = now();
    retryAt = null;
    playingUrl = url;
    audio.reconnect(url, snapshot.connection);
  }

  function check() {
    if (!snapshot.wanted || snapshot.interrupted) {
      retryAt = null;
      return;
    }
    const at = now();
    if (retriedConnection === snapshot.connection) {
      // The player normally answers with a new connection. If it never does,
      // ask again instead of waiting for ever.
      if (at - retriedAt < STALLED_MS) return;
      retriedConnection = -1;
    }
    if (retryAt === null) {
      if (snapshot.phase === "failed") retryAt = at + retryDelay(attempt++);
      else if (
        at - lastMove >=
        (movedConnection === snapshot.connection ? MOVED_MS : STALLED_MS)
      ) {
        attempt++;
        retryAt = at;
      }
    }
    if (retryAt === null || at < retryAt) return;
    // Nothing to join while the station is off air; polling brings it back.
    if (station && !station.live && !failed) return;
    reconnect();
  }

  function play() {
    if (starting || snapshot.wanted) return;
    starting = true;
    startAttempt = 0;
    nextStartAt = 0;
    if (station?.live && !failed) begin(station.streamUrl);
    else void refresh();
    publish();
  }

  function pause() {
    starting = false;
    sleepAt = null;
    audio.pause();
    snapshot = { ...snapshot, wanted: false, interrupted: false };
    publish();
  }

  function sleep(minutes: number) {
    sleepAt = minutes > 0 ? now() + minutes * 60_000 : null;
    publish();
  }

  /**
   * The phone found a network again, or moved to another one. Do not sit out
   * the retry delay, and do not trust the old connection once it goes silent.
   * What is still in its buffer may play to the end.
   */
  function online() {
    movedConnection = snapshot.connection;
    nextPollAt = 0;
    nextStartAt = 0;
    if (retryAt !== null) retryAt = now();
    tick();
  }

  function audioChanged(next: AudioSnapshot) {
    const at = now();
    if (next.connection !== snapshot.connection) {
      heard = false;
      retryAt = null;
      lastMove = at;
    } else if (
      next.positionMs > snapshot.positionMs &&
      next.phase === "playing"
    ) {
      heard = true;
      hadSound = true;
      attempt = 0;
      lastMove = at;
    } else if (at - lastTick > SILENT_MS) {
      // The phone was asleep, so nobody was watching. Count again.
      lastMove = at;
    }
    lastTick = at;
    if (next.wanted) {
      starting = false;
      if (!snapshot.wanted && playingUrl === null)
        playingUrl = station?.streamUrl ?? null;
    } else {
      hadSound = false;
      attempt = 0;
      // Refused: a call or another app would not give up the speaker.
      if (next.pausedBy === "other-app") starting = false;
      if (snapshot.wanted) sleepAt = null;
    }
    snapshot = next;
    tick();
  }

  function tick() {
    const at = now();
    if (sleepAt !== null && at >= sleepAt) {
      pause();
      return;
    }
    check();
    if (
      at >= nextPollAt ||
      (starting && nextStartAt > 0 && at >= nextStartAt)
    ) {
      nextStartAt = 0;
      void refresh();
    }
    publish();
  }

  // Plain functions, so they can be handed over as event listeners.
  return { refresh, play, pause, sleep, online, audioChanged, tick };
}

export function isTelugu(text: string) {
  return /[\u0c00-\u0c7f]/.test(text);
}

/** Same rules as `parseTrackDisplay` in apps/web/format.js. */
export function trackText(track: NowPlayingTrack) {
  const raw = track.title.split("|")[0].trim() || track.title;
  const title =
    raw
      .replace(/\s*(?:lyrical|full\s*video|official\s*video)\s*/gi, " ")
      .replace(/\(\s*(?:telugu|lyrical|4k|hd)\s*\)/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim() || raw;
  const artist = [track.artist, track.album].filter(Boolean).join(" · ");
  return { title, artist: artist === title ? "" : artist };
}

/**
 * Who is on the microphone, or null during a song. The station names a talk
 * like "Muniraju + Manjula · After-song RJ" or "Bujji · Show — Station ID".
 */
export function talkingNow(station: Station) {
  const title = station.live ? station.currentTrack?.title : null;
  const talk = title?.match(/^(.+?)\s+[·—]\s.*\b(?:RJ|Station ID)$/i);
  return talk ? talk[1]!.replaceAll(" + ", " & ") : null;
}

/** A paid message; the name before it is the client's. */
const isAd = (title: string) => /\s·\sAd RJ$/i.test(title);

/** Talks after a song have a subject, so listeners can like them too. */
export const isTalk = (title: string) => /\s·\sAfter-song RJ$/i.test(title);

/** What is on air that listeners can like, by the station's own name for it. */
export function opinionOn(station: Station | null) {
  const title = station?.live ? station.currentTrack?.title : null;
  return title && (!talkingNow(station!) || isTalk(title)) ? title : null;
}

export function describeStation(station: Station) {
  const show = station.live ? station.currentShow : null;
  const track = station.live ? station.currentTrack : null;
  let title = station.name || "TCafe Live";
  let artist = "";
  if (!station.live) artist = "The station is off air.";
  else if (track) {
    if (
      track.artist?.toLowerCase() === "live365" &&
      /ad break/i.test(track.title)
    )
      title = "Short Station Break";
    else if (talkingNow(station)) {
      title = talkingNow(station)!;
      artist = isAd(track.title) ? "Advertisement" : "On the microphone";
    } else {
      ({ title, artist } = trackText(track));
      if (artist === station.name) artist = "";
    }
  }
  return {
    title,
    artist,
    show: show?.title || "Telugu Radio",
    host: show?.hostName ? `with ${show.hostName}` : "",
    listeners:
      station.live && station.listeners && station.listeners >= CROWD
        ? `${station.listeners.toLocaleString("en-US")} listening with you`
        : "",
  };
}

export function progressAt(clock: Clock, now: number) {
  const passed =
    clock.positionSeconds +
    (clock.readAt === null ? 0 : (now - clock.readAt) / 1000);
  const elapsed = Math.min(clock.durationSeconds, Math.max(0, passed));
  return {
    fraction: elapsed / clock.durationSeconds,
    elapsed: clockText(elapsed),
    remaining:
      "−" + clockText(Math.round(clock.durationSeconds) - Math.floor(elapsed)),
  };
}

export function clockText(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

const labels = {
  loading: "Loading",
  ready: "Tap to listen",
  connecting: "Connecting",
  "on-air": "On Air",
  reconnecting: "Reconnecting",
  interrupted: "On hold",
  "off-air": "Off air",
  offline: "Offline",
} as const satisfies Record<Signal, string>;

/** "On Air" is a promise that something can be heard. */
export function badgeFor(signal: Signal, muted: boolean) {
  const heard = signal === "on-air" && !muted;
  return {
    heard,
    label: signal === "on-air" && muted ? ("Muted" as const) : labels[signal],
  };
}
