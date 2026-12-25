import { requireNativeModule } from "expo";
import type { NativeModule } from "expo";
import type { CarDetails } from "../../src/car";
import type { AudioSnapshot } from "../../src/radio";
import type { Vote } from "../../src/say";
import type { Found } from "../../src/weather";

declare class LiveAudio extends NativeModule<{
  onChange(snapshot: AudioSnapshot): void;
  onOnline(): void;
  /** Play was pressed in the car before the app knew the stream. */
  onPlay(): void;
  /** A thumb was pressed in the car or on the lock screen. */
  onVote(pressed: { vote: Vote }): void;
  onVolume(change: { level: number }): void;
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
  /** Small things the phone keeps between starts, such as the theme. */
  saved(key: string): string | null;
  save(key: string, value: string): void;
  /** iPhone only; Android asks with PermissionsAndroid. */
  allowNotices(): Promise<boolean>;
  notify(title: string, body: string): void;
  /**
   * Roughly where the phone is. An iPhone asks the listener itself and may say
   * "refused"; Android asks with PermissionsAndroid.
   */
  /** An iPhone asks the listener only with `ask`; Android asks before this. */
  place(ask: boolean): Promise<Found>;
  setNowPlaying(title: string, artist: string, show: string): void;
  /** The show, its picture and the thumbs in the car. */
  setDetails(details: CarDetails): void;
}

export default requireNativeModule<LiveAudio>("LiveAudio");
