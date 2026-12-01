// Dance of Domination: the cuts in the floor and the pair spots.

import { attackHits, polar } from "../../../../geometry";
import { stackedAt } from "../../../../lib/partyRoute";
import { isSupport } from "../../../../party";
import type { CircleZone, PartySpots, Point, SlotName } from "../../../../types";
import { hurricaneLine } from "../attacks";
import { partyBy } from "./shared";

/* Dance of Domination, with the open side south: the cuts in the floor, and the four pair spots
   from wtfdig (Toxic), all clear of the 10-yalm Hurricane Explosion lines along the cuts. */
export const DANCE_LINES = [{x:0, y:12, x2:100, y2:12}, {x:12, y:0, x2:12, y2:100}, {x:88, y:0, x2:88, y2:100},
  {x:0, y:0, x2:100, y2:100}, {x:100, y:0, x2:0, y2:100}, {x:50, y:0, x2:50, y2:100}];
export const DANCE_PAIRS: Record<string, Point> = {MT:[27.5, 50], OT:[72.5, 50], H1:[31.5, 93.5], H2:[68.5, 93.5]};

/** Each player's Dance of Domination pair spot: the four pairs of wtfdig, the support on its
    spot and the DPS beside them (MT with M1, OT with M2, H1 with R1, H2 with R2). Your partner
    stands with you. */
const DANCE_PARTNER: Record<SlotName, SlotName> = {MT:"M1", M1:"MT", OT:"M2", M2:"OT", H1:"R1", R1:"H1", H2:"R2", R2:"H2"};
/** The support of a slot's Dance of Domination pair: the tank or healer, whose spot is the pair's. */
export const danceSupport = (x: SlotName): SlotName => isSupport(x) ? x : DANCE_PARTNER[x];
export function danceParty(s: SlotName): PartySpots {
  return partyBy(s, x => {
    if (DANCE_PARTNER[x] === s) return "you";
    const support = danceSupport(x);
    return support === x ? DANCE_PAIRS[x] : stackedAt(x, DANCE_PAIRS[support]);
  });
}
/** How far from a pair spot a click still counts, at most: the app's choice. */
const DANCE_PAIR_R = 5;
/** A pair spot's correct area: a circle around it, as big as DANCE_PAIR_R allows while it stays
    clear of every Hurricane Explosion line. The inner spots (MT and M1, OT and M2) sit close to
    two lines, so theirs is smaller. A circle turns with the drill, as an area made of a rule
    would not. */
export function dancePairZone(c: Point): CircleZone {
  const lines = DANCE_LINES.map(l => hurricaneLine([l.x, l.y], [l.x2, l.y2]));
  const clear = (r: number): boolean => Array.from({length:72}, (_x, k) => polar(k * 5, r, c)).every(p => lines.every(o => !attackHits(o, p)));
  let r = DANCE_PAIR_R;
  while (r > 0.5 && !clear(r)) r -= 0.25;
  return {c, r};
}
/** Dance of Domination's rule: the pairs of your role's kind (wtfdig). */
export const DANCE_SUPPORT_RULE = ["H1 and R1: relative SW.", "H2 and R2: relative SE."];
export const DANCE_MELEE_RULE = ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."];
