// The voidzone builder, from BossMod's Voidzone.cs: a puddle that stays on the floor, at an
// object (a tornado) or where a cast landed. BossMod's variants only say how the game shows where
// it is, so they are one builder here.

import type { Point } from "../../types";
import { type Attacks, areaAround, type Common, checked, floorBut, missedBy, type StepPart } from "./part";

/** Voidzones (BossMod's Voidzone and VoidzoneAtCastTarget: a radius, and each place it stays).
    BossMod gives a voidzone a radius, not an ability: the fight reads it from its sources, in
    yalms. They are drawn as puddles, which stay on the floor; the fight says until when. With a
    spot of your own (from the fight's plan.ts), your zone is the open ground around it; with none,
    all of the floor they miss. */
export function voidzone(attack: Attacks, given: Common & { radius: number; at: readonly Point[]; spot?: Point }): StepPart {
  const { radius, at, spot, reach, also = [] } = given;
  if (!(radius > 0)) throw new Error(`voidzone: a radius of ${radius}`);
  const puddles = at.map((p) => attack.puddle(p, radius));
  const hits = [...puddles, ...also];
  return checked("voidzone", {
    zone: spot ? areaAround(spot, missedBy(hits), reach) : floorBut(hits),
    reveal: hits,
    hits,
  });
}
