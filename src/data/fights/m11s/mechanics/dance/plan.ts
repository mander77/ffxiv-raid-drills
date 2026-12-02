// Dance of Domination: the cuts in the floor, the pair spots, and where everyone stands.

import { isSupport } from "../../../../../lib/party";
import { stackedAt } from "../../../../../lib/partyRoute";
import type { PartySpots, Point, SlotName } from "../../../../../types";
import { partyBy } from "../shared";

/* Dance of Domination, with the open side south: the cuts in the floor, and the four pair spots
   from wtfdig (Toxic), all clear of the 10-yalm Hurricane Explosion lines along the cuts. */
export const DANCE_LINES = [
  { x: 0, y: 12, x2: 100, y2: 12 },
  { x: 12, y: 0, x2: 12, y2: 100 },
  { x: 88, y: 0, x2: 88, y2: 100 },
  { x: 0, y: 0, x2: 100, y2: 100 },
  { x: 100, y: 0, x2: 0, y2: 100 },
  { x: 50, y: 0, x2: 50, y2: 100 },
];
export const DANCE_PAIRS: Record<string, Point> = { MT: [27.5, 50], OT: [72.5, 50], H1: [31.5, 93.5], H2: [68.5, 93.5] };

/** Each player's Dance of Domination pair spot: the four pairs of wtfdig, the support on its
    spot and the DPS beside them (MT with M1, OT with M2, H1 with R1, H2 with R2). Your partner
    stands with you. */
const DANCE_PARTNER: Record<SlotName, SlotName> = { MT: "M1", M1: "MT", OT: "M2", M2: "OT", H1: "R1", R1: "H1", H2: "R2", R2: "H2" };
/** The support of a slot's Dance of Domination pair: the tank or healer, whose spot is the pair's. */
export const danceSupport = (x: SlotName): SlotName => (isSupport(x) ? x : DANCE_PARTNER[x]);
export function danceParty(s: SlotName): PartySpots {
  return partyBy(s, (x) => {
    if (DANCE_PARTNER[x] === s) return "you";
    const support = danceSupport(x);
    return support === x ? DANCE_PAIRS[x] : stackedAt(x, DANCE_PAIRS[support]);
  });
}
