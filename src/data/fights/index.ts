// The fights of the site, in the order the fight picker lists them. To add a fight, give it a
// folder here with an index.ts that exports its FightData, and add an entry to FIGHTS.
// FIGHTS is a light catalogue: each fight's id and names, for the header and the fight picker.
// A fight's data loads only when one of its pages first opens (loadFight), from its own file.
import { FIGHT_INFO as M11S_INFO } from "./m11s/fightInfo";
import type { FightData, FightInfo } from "./types";

/** One fight in the catalogue: its id in an address, its names, and how to load its data. */
export interface FightEntry {
  /** Its name in an address, such as "m11s" in /m11s/learn. The same as its FightData's id. */
  id: string;
  info: FightInfo;
  /** Loads the fight's data from its own file. Call loadFight, which loads it only once. */
  load: () => Promise<FightData>;
}

// TS note: import() loads a module when the code runs, not when the app starts, and Vite builds
// each such module into a file of its own. So a fight's data is never in the first file a visit loads.
export const FIGHTS: readonly FightEntry[] = [{ id: "m11s", info: M11S_INFO, load: () => import("./m11s").then((m) => m.M11S) }];

/** The fight with this id (the part of the address, such as "m11s"), if there is one. */
export const fightById = (id: string | undefined): FightEntry | undefined => FIGHTS.find((f) => f.id === id);

// TS note: an intersection (&) adds fields to a type. React's `use` reads `status` and `value` on a
// promise: once they say it is fulfilled, `use` gives the value at once instead of waiting.
type Loading<T> = Promise<T> & { status?: "fulfilled"; value?: T };

/** Marks a promise as fulfilled once it is, so React's `use` reads it without waiting again. */
function settled<T>(p: Promise<T>): Promise<T> {
  const loading = p as Loading<T>;
  p.then((value) => {
    loading.status = "fulfilled";
    loading.value = value;
  });
  return p;
}

const loads = new Map<string, Promise<FightData>>();

/** A fight's data, loading. The first call loads it; every later call gives the same promise, as
    React's `use` asks. */
export function loadFight(entry: FightEntry): Promise<FightData> {
  let p = loads.get(entry.id);
  if (!p) {
    p = settled(entry.load());
    loads.set(entry.id, p);
  }
  return p;
}

/** A fight's data, once it has loaded; undefined before. */
export const loadedFight = (entry: FightEntry): FightData | undefined => (loads.get(entry.id) as Loading<FightData> | undefined)?.value;

let every: Promise<readonly FightData[]> | undefined;

/** The data of every fight, in catalogue order, for the styles page. Loaded once. */
export function loadEveryFight(): Promise<readonly FightData[]> {
  every ??= settled(Promise.all(FIGHTS.map(loadFight)));
  return every;
}
