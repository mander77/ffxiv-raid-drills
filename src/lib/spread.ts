// Spreads: where the site places the players who spread with no set spot, each a spread away from
// the others. A step marks its spread with Step.spread; the safety tests check every fight's.
import type { Point } from "../types";
import { dist, openNear } from "./geometry";
import { assertEveryKey } from "./roles";

/** How far in from the arena's edge a placed spot is at least, so all of its mark shows: a mark is
    4.8 units across. The app's choice. */
const MARK_IN = 2.5;

/** Spots for the players who spread with no set spot. In `order`, each player takes the first of
    their preferred spots (`prefs`, first choice first) that is free: `open` (the step's correct
    ground) and `r` away from every spot in `taken` and every player placed before them. With none
    free, they take the free spot nearest their first choice, or their first choice when there is
    no free spot at all. */
// TS note: <K extends string> is a generic type parameter, like <TKey> where TKey : string in C#.
// The caller's keys ("H1" | "H2"...) come back as the keys of the result.
export function spreadSpots<K extends string>(
  order: readonly K[],
  prefs: Readonly<Record<K, readonly Point[]>>,
  open: (p: Point) => boolean,
  r: number,
  taken: readonly Point[] = [],
): Record<K, Point> {
  const placed: Point[] = [...taken];
  const free = (p: Point): boolean =>
    open(p) && Math.min(p[0], p[1], 100 - p[0], 100 - p[1]) >= MARK_IN && placed.every((q) => dist(p, q) >= r);
  const spots: Partial<Record<K, Point>> = {};
  for (const who of order) {
    const pref = prefs[who];
    const spot = pref.find(free) ?? openNear(pref[0], free) ?? pref[0];
    spots[who] = spot;
    placed.push(spot);
  }
  assertEveryKey(order, spots);
  return spots;
}
