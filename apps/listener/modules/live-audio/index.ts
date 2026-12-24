import { requireNativeModule } from "expo";
import type { NativeModule } from "expo";
import type { AudioSnapshot } from "../../src/radio";

declare class LiveAudio extends NativeModule<{
  onChange(snapshot: AudioSnapshot): void;
  onOnline(): void;
  onVolume(change: { level: number }): void;
}> {
  current(): Promise<AudioSnapshot>;
  play(streamUrl: string): void;
  pause(): void;
  reconnect(streamUrl: string, connection: number): void;
  /**
   * The phone's media volume, 0 to 1. It answers with onVolume. An iPhone
   * reports its level but does not let an app change it.
   */
  volume(): number;
  setVolume(level: number): void;
  savedTheme(): string | null;
  saveTheme(id: string): void;
  setNowPlaying(title: string, artist: string, show: string): void;
}

export default requireNativeModule<LiveAudio>("LiveAudio");
