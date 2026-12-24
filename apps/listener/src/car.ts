import { describeStation, opinionOn, talkingNow } from "./radio.ts";
import type { RadioView } from "./radio.ts";
import type { Vote } from "./say.ts";

/** What the car's screen and the iPhone's lock screen say about the show. */
export function carFor(
  { station }: Pick<RadioView, "station">,
  voteFor: (title: string) => Vote | null,
) {
  const info = station ? describeStation(station) : null;
  const title = opinionOn(station);
  return {
    show: info?.show ?? "",
    host: info?.host ?? "",
    canVote: title !== null,
    vote: (title && voteFor(title)) || "",
    talking: Boolean(station && talkingNow(station)),
  };
}

export interface CarDetails extends ReturnType<typeof carFor> {
  /** Two colours, from top to hills. */
  sky: readonly string[];
  /** Addresses of the app's own pictures. */
  sun: string;
  ground: string;
  chai: string;
  faces: string[];
}
