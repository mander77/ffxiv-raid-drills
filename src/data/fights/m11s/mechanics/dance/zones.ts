// Dance of Domination: the correct areas: each pair spot, clear of the Hurricane Explosion lines.

import { attackHits, polar } from "../../../../../lib/geometry";
import type { CircleZone, Point } from "../../../../../types";
import { hurricaneLine } from "../../attacks";
import { DANCE_LINES } from "./plan";

/** How far from a pair spot a click still counts, at most: the app's choice. */
const DANCE_PAIR_R = 5;
/** A pair spot's correct area: a circle around it, as big as DANCE_PAIR_R allows while it stays
    clear of every Hurricane Explosion line. The inner spots (MT and M1, OT and M2) sit close to
    two lines, so theirs is smaller. A circle turns with the drill, as an area made of a rule
    would not. */
export function dancePairZone(c: Point): CircleZone {
  const lines = DANCE_LINES.map((l) => hurricaneLine([l.x, l.y], [l.x2, l.y2]));
  const clear = (r: number): boolean =>
    Array.from({ length: 72 }, (_x, k) => polar(k * 5, r, c)).every((p) => lines.every((o) => !attackHits(o, p)));
  let r = DANCE_PAIR_R;
  while (r > 0.5 && !clear(r)) r -= 0.25;
  return { c, r };
}
