import {
  reactionsPath,
  shoutoutsPath,
  votesPath,
} from "@radio/station-contract";
import { isTalk } from "./radio.ts";

export type Vote = "up" | "down";
export const kinds = ["Feedback", "Topic idea", "Problem"] as const;
export type Kind = (typeof kinds)[number];

export interface Draft {
  kind: Kind;
  message: string;
  name: string;
  city: string;
  /** What was on air, so that the message says what it is about. */
  song?: string;
}

interface Dependencies {
  request(path: string, body?: object): Promise<unknown>;
  /** What the phone keeps between starts. */
  saved(key: string): string | null;
  save(key: string, value: string): void;
  now?: () => number;
}

const MOST_VOTES = 200;
/** Hearts travel together, this long after the last tap. */
const HEARTS_REST_MS = 2500;
/** The same hosts talk again after a song; that is another talk. */
const SAME_TALK_MS = 150_000;

/** The website's form uses the same mailbox and the same limits. */
export function messageBody({ kind, message, name, city, song }: Draft) {
  const text = message.trim();
  if (text.length < 4) return null;
  return {
    listenerName: name.trim().length >= 2 ? name.trim() : "Listener",
    city: city.trim() || undefined,
    region: "OTHER",
    message: `[${kind}] ${text}`.slice(0, 240),
    dedicationTrackHint: song?.slice(0, 100),
  };
}

/** The thumbs, the hearts and the messages to the station. */
export function createSay({
  request,
  saved,
  save,
  now = Date.now,
}: Dependencies) {
  const read = <T>(key: string, empty: T): T => {
    try {
      return (JSON.parse(saved(key) ?? "null") as T | null) ?? empty;
    } catch {
      return empty;
    }
  };
  let votes = read<[string, Vote][]>("votes", []);

  // Made up on this phone and used for nothing else.
  function phone() {
    const known = saved("phone");
    if (known) return known;
    const letter = () => Math.floor(Math.random() * 36).toString(36);
    const made = Array.from({ length: 32 }, letter).join("");
    save("phone", made);
    return made;
  }

  let talk = { title: "", vote: null as Vote | null, at: 0 };

  const voteFor = (title: string) => {
    if (!isTalk(title))
      return votes.find(([song]) => song === title)?.[1] ?? null;
    const same = talk.title === title && now() - talk.at < SAME_TALK_MS;
    return same ? talk.vote : null;
  };

  function remember(title: string, vote: Vote | null) {
    if (isTalk(title)) {
      talk = { title, vote, at: now() };
      return;
    }
    votes = votes.filter(([song]) => song !== title);
    if (vote) votes = [...votes, [title, vote] as [string, Vote]];
    votes = votes.slice(-MOST_VOTES);
    save("votes", JSON.stringify(votes));
  }

  let hearts = { title: "", count: 0, at: 0 };

  // A lost heart is no harm, so nothing waits for these.
  const react = (title: string, kind: "heart" | "share", count = 1) =>
    void request(reactionsPath, { title, kind, count, voter: phone() }).catch(
      () => {},
    );

  function sendHearts() {
    if (hearts.count) react(hearts.title, "heart", Math.min(50, hearts.count));
    hearts = { title: "", count: 0, at: 0 };
  }

  /** A tap on Singing chai while something is on air. */
  function heart(title: string) {
    if (hearts.title !== title) sendHearts();
    hearts = { title, count: hearts.count + 1, at: now() };
  }

  /** Pressing the same thumb again takes the vote back. */
  async function vote(title: string, pressed: Vote) {
    const before = voteFor(title);
    const next = before === pressed ? null : pressed;
    remember(title, next);
    try {
      await request(votesPath, {
        ...{ title, vote: next ?? "none", voter: phone() },
      });
    } catch (error) {
      // Not counted, so do not show it as counted.
      if (voteFor(title) === next) remember(title, before);
      throw error;
    }
  }

  async function send(draft: Draft) {
    const body = messageBody(draft);
    if (!body) throw new Error("Please write a few words first.");
    await request(shoutoutsPath, body);
  }

  /** Called every second or so: sends the hearts once the taps have ended. */
  function check() {
    if (hearts.count && now() - hearts.at >= HEARTS_REST_MS) sendHearts();
  }

  const share = (title: string) => react(title, "share");

  return { voteFor, vote, heart, share, send, check };
}
