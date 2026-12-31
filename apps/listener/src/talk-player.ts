import type { Talk, TalkState } from "./talks.ts";

/** What the screen shows while a talk is heard again. */
export interface Hearing {
  talk: Talk;
  phase: "loading" | "playing" | "paused";
  positionMs: number;
  durationMs: number;
}

interface Dependencies {
  audio: {
    playTalk(id: string, url: string, title: string, hosts: string): void;
    pauseTalk(): void;
    resumeTalk(): void;
    endTalk(): void;
  };
  soundOf(talk: Talk): string;
}

/** One talk at a time. The phone's player says how it goes. */
export function createTalkPlayer({ audio, soundOf }: Dependencies) {
  let hearing: Hearing | null = null;
  let failed: string | null = null;
  const screens = new Set<() => void>();
  const show = (next: Hearing | null) => {
    hearing = next;
    screens.forEach((changed) => changed());
  };

  function toggle() {
    if (!hearing) return;
    const paused = hearing.phase === "paused";
    if (paused) audio.resumeTalk();
    else audio.pauseTalk();
    // The player answers in a moment; the button should not wait for it.
    show({ ...hearing, phase: paused ? "loading" : "paused" });
  }

  return {
    watch: (changed: () => void) => {
      screens.add(changed);
      return () => void screens.delete(changed);
    },
    hearing: () => hearing,
    /** The talk that would not play, until another one is tried. */
    failed: () => failed,
    toggle,
    /** Pressing the talk that already plays pauses it. */
    play(talk: Talk) {
      if (hearing?.talk.id === talk.id) return toggle();
      failed = null;
      show({
        ...{ talk, phase: "loading", positionMs: 0 },
        durationMs: talk.seconds * 1000,
      });
      audio.playTalk(talk.id, soundOf(talk), talk.title, talk.hosts);
    },
    end() {
      audio.endTalk();
      show(null);
    },
    changed({ id, phase, positionMs, durationMs }: TalkState) {
      // The last word of a talk that another one has replaced.
      if (hearing?.talk.id !== id) return;
      if (phase === "failed") failed = id;
      if (phase === "ended" || phase === "failed") return show(null);
      show({
        ...{ talk: hearing.talk, phase, positionMs },
        durationMs: durationMs || hearing.durationMs,
      });
    },
  };
}
