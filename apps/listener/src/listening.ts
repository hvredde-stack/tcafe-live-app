const EVERY_MS = 30_000;

/**
 * Tells the station that somebody is listening, the same way the website does
 * (apps/web/listening.js). The id is random and lasts for one listen. It has
 * no timer: the player calls `update` every second, also when locked.
 */
export function createListening(
  send: (report: object) => void,
  /** The city, when the listener shares it. */
  place: () => object | undefined = () => undefined,
  now: () => number = Date.now,
) {
  let session = "";
  let nextAt = 0;
  const report = (event: string) =>
    send({
      ...{ session, event, player: "app" },
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      place: place(),
    });
  return ({ wanted, heard }: { wanted: boolean; heard: boolean }) => {
    if (!wanted) {
      if (session) report("stopped");
      session = "";
      return;
    }
    if (!heard || (session && now() < nextAt)) return;
    session ||= Array.from({ length: 32 }, () =>
      Math.floor(Math.random() * 36).toString(36),
    ).join("");
    nextAt = now() + EVERY_MS;
    report("playing");
  };
}
