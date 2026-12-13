// The knockback builder, from BossMod's Knockback.cs: a hit that throws each player a set distance
// straight away from its source. BossMod's variants only say where the source is (a cast's target,
// the boss), so they are one builder here. BossMod also has pulls and knockbacks along a facing;
// no fight of the site has one yet, so the builder has only the knockback away from its source.

import type { Overlay, Point, Role } from "../../types";
import { thrownTo } from "../geometry";
import { type Attacks, areaAround, type Common, checked, missedBy, type StepPart } from "./part";

/** A knockback (BossMod's Knockback, AwayFromOrigin). The fight gives where it comes from, how
    far it throws, in yalms (from its sources), and your spot, from its plan.ts. Your zone is the
    ground around your spot from which you land well: on the floor and out of the attacks that go
    off where you land (`after`), or where the fight's own rule says (`land`, for an arena that
    splits). It throws you from where you clicked (`knock`), drawn as one arrow from your click
    (`revealOnSpot`). It fails at build when your spot does not land well. */
export function knockback(
  attack: Attacks,
  given: Common & {
    from: Point;
    distance: number;
    role: Role;
    spots: Readonly<Partial<Record<Role, Point>>>;
    /** The attacks that hit where you land, after the throw. */
    after?: readonly Overlay[];
    /** Where a landing is safe, when the floor is not the whole arena. */
    land?: (p: Point) => boolean;
  },
): StepPart {
  const { from, distance, role, spots, after = [], land = missedBy(after), reach, also = [] } = given;
  const spot = spots[role];
  if (!spot) throw new Error(`knockback: no spot for ${role}`);
  const d = attack.yalms(distance);
  const landsWell = (p: Point): boolean => land(thrownTo(from, d, p));
  const safeHere = missedBy(also);
  if (!landsWell(spot)) throw new Error(`knockback: from (${spot[0].toFixed(1)}, ${spot[1].toFixed(1)}) ${role} does not land well`);
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const party = Object.fromEntries((Object.entries(spots) as [Role, Point][]).filter(([who]) => who !== role));
  return checked("knockback", {
    zone: areaAround(spot, (p) => safeHere(p) && landsWell(p), reach),
    reveal: [...also, ...after],
    revealOnSpot: (p) => attack.knockback(from, distance, p),
    hits: [...also],
    knock: { from, dist: d },
    party,
  });
}
