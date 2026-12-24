import {
  parseShoutout,
  reactionsPath,
  shoutoutsPath,
  votesPath,
} from "@radio/station-contract";
import { isTalk } from "./radio.ts";

export type Vote = "up" | "down";
export const kinds = ["Song request", "Dedication", "Feedback"] as const;
export type Kind = (typeof kinds)[number];

export interface Draft {
  kind: Kind;
  message: string;
  name: string;
  city: string;
  /** The song on air, so that feedback says what it is about. */
  song?: string;
}

interface Sent {
  id: string;
  kind: Kind;
  at: number;
  picked: boolean;
}

interface Dependencies {
  request(path: string, body?: object): Promise<unknown>;
  /** What the phone keeps between starts. */
  saved(key: string): string | null;
  save(key: string, value: string): void;
  notify(title: string, body: string): void;
  now?: () => number;
}

const ASK_MS = 45_000;
const FORGET_MS = 3 * 86_400_000;
const MOST_VOTES = 200;
/** Hearts travel together, this long after the last tap. */
const HEARTS_REST_MS = 2500;
/** The same hosts talk again after a song; that is another talk. */
const SAME_TALK_MS = 150_000;

/** The website's feedback form uses the same mailbox and the same limits. */
export function messageBody({ kind, message, name, city, song }: Draft) {
  const text = message.trim();
  if (text.length < 4) return null;
  return {
    listenerName: name.trim().length >= 2 ? name.trim() : "Listener",
    city: city.trim() || undefined,
    region: "OTHER",
    message: `[${kind}] ${text}`.slice(0, 240),
    dedicationTrackHint: kind === "Feedback" ? song : undefined,
  };
}

/** The thumbs, and the messages to the station with what became of them. */
export function createSay({
  request,
  saved,
  save,
  notify,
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
  let sent = read<Sent[]>("sent", []);
  let nextAskAt = 0;
  let asking = false;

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
    const reply = (await request(shoutoutsPath, body)) as { shoutout: unknown };
    const { id } = parseShoutout(reply.shoutout);
    if (draft.kind === "Feedback") return;
    sent = [...sent, { id, kind: draft.kind, at: now(), picked: false }];
    save("sent", JSON.stringify(sent.slice(-10)));
  }

  /** Called every second or so; asks only while a message is waiting. */
  async function check() {
    const at = now();
    if (hearts.count && at - hearts.at >= HEARTS_REST_MS) sendHearts();
    if (!sent.length || asking || at < nextAskAt) return;
    asking = true;
    nextAskAt = at + ASK_MS;
    const before = sent;
    const kept: Sent[] = [];
    for (const item of before) {
      if (at - item.at > FORGET_MS) continue;
      const status = await request(`${shoutoutsPath}/${item.id}`).then(
        (reply) => (reply as { status?: string }).status,
        () => null,
      );
      const what = item.kind === "Dedication" ? "dedication" : "song request";
      if (status === "aired") {
        notify("You’re on TCafe Live!", `Your ${what} is on air. Listen now.`);
        continue;
      }
      if (status === "rejected") continue;
      if (status === "approved" && !item.picked)
        notify(
          "The team picked yours",
          `Your ${what} was picked for the radio. Keep listening!`,
        );
      kept.push({ ...item, picked: item.picked || status === "approved" });
    }
    // A message sent meanwhile stays.
    sent = [...kept, ...sent.filter((item) => !before.includes(item))];
    save("sent", JSON.stringify(sent));
    asking = false;
  }

  const share = (title: string) => react(title, "share");

  return { voteFor, vote, heart, share, send, check };
}
