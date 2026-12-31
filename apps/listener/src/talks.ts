/** One talk of the RJs that can be heard again. */
export interface Talk {
  id: string;
  title: string;
  /** "Gowri & Obulesu". */
  hosts: string;
  /** Of a story told in parts; 0 for a whole talk. */
  part: number;
  seconds: number;
  /** When it was on air. */
  at: string;
}

export const talksPath = "/api/talks";
export const soundPath = (id: string) => `${talksPath}/${id}.mp3`;

export function parseTalks(value: unknown): Talk[] {
  const { talks } = (value ?? {}) as { talks?: unknown };
  if (!Array.isArray(talks)) throw new Error("Not a list of talks");
  return (talks as Partial<Talk>[]).flatMap((talk) => {
    const { id, title, hosts, part, seconds, at } = talk ?? {};
    if (typeof id !== "string" || !/^[0-9a-f]{32}$/.test(id)) return [];
    if (typeof title !== "string" || typeof at !== "string") return [];
    return {
      ...{ id, title, at, hosts: typeof hosts === "string" ? hosts : "" },
      part: typeof part === "number" ? part : 0,
      seconds: typeof seconds === "number" ? seconds : 0,
    };
  });
}

/** What the phone's player reports about the talk it plays. */
export interface TalkState {
  id: string;
  phase: "loading" | "playing" | "paused" | "ended" | "failed";
  positionMs: number;
  /** 0 until it is known. */
  durationMs: number;
}

/** Midnights between then and now, by the phone's own calendar. */
export function daysAgo(at: string, now: Date) {
  const day = (time: Date) =>
    Date.UTC(time.getFullYear(), time.getMonth(), time.getDate());
  return Math.round((day(now) - day(new Date(at))) / 86_400_000);
}
