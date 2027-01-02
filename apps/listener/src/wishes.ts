/** What the phone should tell the listener about, also with the app closed. */
export interface Wishes {
  /** Titles of shows. */
  shows: string[];
  /** Names of RJs. */
  hosts: string[];
  /** Festivals and special days. */
  special: boolean;
  /** Everything. What is chosen above rests, and counts again without it. */
  all: boolean;
}
export const noWishes: Wishes = {
  ...{ shows: [], hosts: [], special: false },
  all: false,
};

export interface OfferedShow {
  title: string;
  /** 0 is Sunday. */
  days: number[];
  /** Eastern time. */
  startHour: number;
  hosts: string[];
}
export interface Offer {
  /** False while the station sends nothing, or only to its own phones. */
  on: boolean;
  shows: OfferedShow[];
  hosts: string[];
}

/** What became of a choice. */
export type Outcome =
  | "saved"
  /** Kept on the phone; the station hears it at the next opening. */
  | "later"
  /** The listener said no to the phone's question. */
  | "refused"
  /** Apple or Google gave this phone no address. */
  | "no-address";

interface Dependencies {
  request(path: string, body?: object): Promise<unknown>;
  /** What the phone keeps between starts. */
  saved(key: string): string | null;
  save(key: string, value: string): void;
  /** The phone's own question, asked only the first time. */
  allow(): Promise<boolean>;
  /** Where Apple or Google brings a notification; "" when there is none. */
  address(): Promise<string>;
  platform: string;
  language(): string;
  now?: () => number;
}

const PATH = "/api/push";
/** The station forgets phones that stay away, so each opening says hello. */
const HELLO_MS = 6 * 3_600_000;

const names = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((name): name is string => typeof name === "string")
    : [];

export function parseWishes(saved: string | null): Wishes {
  try {
    const kept = JSON.parse(saved ?? "") as Partial<Wishes> | null;
    return {
      ...{ shows: names(kept?.shows), hosts: names(kept?.hosts) },
      ...{ special: kept?.special === true, all: kept?.all === true },
    };
  } catch {
    return noWishes;
  }
}

/** Weekdays first, then the weekend, each from morning to night. */
export function parseOffer(value: unknown): Offer {
  const { mode, shows, hosts } = value as Record<string, unknown>;
  if (!Array.isArray(shows)) throw new Error("No shows");
  const first = ({ days }: OfferedShow) =>
    Math.min(...days.map((day) => day || 7));
  const known = (shows as Partial<OfferedShow>[])
    .filter(
      (show): show is OfferedShow =>
        typeof show?.title === "string" &&
        Number.isInteger(show.startHour) &&
        Array.isArray(show.days) &&
        show.days.length > 0,
    )
    .map((show) => ({ ...show, hosts: names(show.hosts) }))
    .sort((a, b) => first(a) - first(b) || a.startHour - b.startHour);
  return { on: mode === "on", shows: known, hosts: names(hosts) };
}

export const wantsAny = ({ shows, hosts, special, all }: Wishes) =>
  all || special || shows.length > 0 || hosts.length > 0;

/** An older station knows no `all`; it then sends festivals and its news. */
const toTell = (wishes: Wishes): Wishes =>
  wishes.all ? { ...noWishes, special: true, all: true } : wishes;

/** The same press chooses and takes back. */
export const turnedOver = (list: string[], name: string) =>
  list.includes(name) ? list.filter((one) => one !== name) : [...list, name];

export const shownStart = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"} ET`;

/** The choices, kept on the phone and told to the station. */
export function createWishes({
  request,
  saved,
  save,
  allow,
  address,
  platform,
  language,
  now = Date.now,
}: Dependencies) {
  let wishes = parseWishes(saved("wishes"));
  let code = "";
  let told = { what: "", at: -Infinity };
  let telling: Promise<Outcome> | null = null;
  const screens = new Set<() => void>();
  const changed = () => screens.forEach((show) => show());

  function keep(next: Wishes) {
    wishes = next;
    save("wishes", JSON.stringify(next));
    changed();
  }
  const words = () => JSON.stringify([wishes, language()]);

  async function tell(): Promise<Outcome> {
    for (;;) {
      const what = words();
      const token = await address().catch(() => "");
      if (!token) return "no-address";
      try {
        const reply = (await request(PATH, {
          ...{ token, platform, language: language(), ...toTell(wishes) },
          zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        })) as { code?: unknown };
        code = typeof reply.code === "string" ? reply.code : "";
      } catch {
        return "later";
      }
      // Something else was pressed meanwhile: only the last choice counts.
      if (what !== words()) continue;
      told = { what, at: now() };
      // With nothing chosen the station has forgotten this phone.
      save("wishes-known", wantsAny(wishes) ? "yes" : "");
      changed();
      return "saved";
    }
  }
  const tellOnce = () =>
    (telling ??= tell().finally(() => {
      telling = null;
    }));

  async function choose(next: Wishes): Promise<Outcome> {
    const first = !wantsAny(wishes) && wantsAny(next);
    keep(next);
    if (first && !(await allow())) {
      keep(noWishes);
      return "refused";
    }
    const outcome = await tellOnce();
    // It must not look chosen when nothing can ever come.
    if (first && outcome === "no-address") keep(noWishes);
    return outcome;
  }

  /** At each opening, and after a change of language. */
  async function hello() {
    if (!wantsAny(wishes) && !saved("wishes-known")) return;
    if (told.what === words() && now() - told.at < HELLO_MS) return;
    await tellOnce();
  }

  return {
    watch: (show: () => void) => {
      screens.add(show);
      return () => void screens.delete(show);
    },
    current: () => wishes,
    /** What the owner types in AI Studio to try notifications on a phone. */
    code: () => code,
    offer: () => request(PATH).then(parseOffer),
    choose,
    hello,
  };
}
