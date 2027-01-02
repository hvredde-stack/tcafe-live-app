import { requireNativeModule } from "expo";
import type { NativeModule } from "expo";
import type { CarDetails } from "../../src/car";
import type { AudioSnapshot } from "../../src/radio";
import type { Vote } from "../../src/say";
import type { TalkState } from "../../src/talks";
import type { Found } from "../../src/weather";

export declare class LiveAudio extends NativeModule<{
  onChange(snapshot: AudioSnapshot): void;
  onOnline(): void;
  /** Play was pressed in the car before the app knew the stream. */
  onPlay(): void;
  /** A thumb was pressed in the car or on the lock screen. */
  onVote(pressed: { vote: Vote }): void;
  onVolume(change: { level: number }): void;
  /** Each second of a talk that is heard again, and its end. */
  onTalk(state: TalkState): void;
}> {
  current(): Promise<AudioSnapshot>;
  play(streamUrl: string): void;
  pause(): void;
  reconnect(streamUrl: string, connection: number): void;
  /**
   * The phone's media volume, 0 to 1. It answers with onVolume. An iPhone
   * reports its level, but only `SystemVolume` in ./views can change it.
   */
  volume(): number;
  setVolume(level: number): void;
  /** A small knock under the finger, if the phone's settings allow it. */
  tap(): void;
  /** Small things the phone keeps between starts, such as the theme. */
  saved(key: string): string | null;
  save(key: string, value: string): void;
  /**
   * Plays a talk of the RJs instead of the radio. When it ends, or with
   * endTalk, the radio returns if it was wanted before.
   */
  playTalk(id: string, url: string, title: string, hosts: string): void;
  pauseTalk(): void;
  resumeTalk(): void;
  endTalk(): void;
  /** "too-old": an iPhone before iOS 26, whose apps cannot ring. */
  alarmState(): "yes" | "no" | "unasked" | "too-old";
  /** Opens the phone's settings. */
  allowAlarms(): void;
  /**
   * The alarm itself is kept with `save("alarm", …)`; this makes the phone
   * follow it, also when it was taken back. False if the phone did not take it.
   * An iPhone asks the listener the first time.
   */
  setAlarm(): Promise<boolean>;
  /** iPhone only; Android asks with PermissionsAndroid. */
  allowNotices(): Promise<boolean>;
  notify(title: string, body: string): void;
  /**
   * Where Apple or Google brings a notification to this phone; "" when it has
   * no such place. Pressing one that came that way plays the radio.
   */
  pushAddress(): Promise<string>;
  /**
   * Roughly where the phone is. An iPhone asks the listener itself, only with
   * `ask`, and may say "refused". Android asks before this, with
   * PermissionsAndroid, and says "off" when its settings are in the way.
   */
  place(ask: boolean): Promise<Found | "off">;
  setNowPlaying(title: string, artist: string, show: string): void;
  /** The show, its picture and the thumbs in the car. */
  setDetails(details: CarDetails): void;
}

export default requireNativeModule<LiveAudio>("LiveAudio");
