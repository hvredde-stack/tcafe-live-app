import { talkingNow } from "./radio.ts";
import type { RadioView } from "./radio.ts";

export type Mood = "hello" | "sing" | "talk" | "listen" | "wait" | "sleep";

/** What Singing chai does: it follows what the listener really hears. */
export function moodFor(view: RadioView, heard: boolean): Mood {
  if (heard) return view.station && talkingNow(view.station) ? "talk" : "sing";
  if (view.wanted) return "wait";
  // Paused by the listener or the sleep timer, not just opened.
  return view.pausedBy === "listener" ? "sleep" : "hello";
}
