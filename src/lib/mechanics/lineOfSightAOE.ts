// The line of sight builder, from BossMod's LineOfSightAOE.cs: a hit sent out from one point over
// the whole arena, which a blocker (a rock) stops. The only safe ground is the blocker's shadow.

import type { Point } from "../../types";
import type { BossmodShape } from "../attacks";
import { angOf, dist, inArena, polar } from "../geometry";
import { type Attacks, areaAround, type Common, checked, missedBy, type StepPart } from "./part";

/** The arena's corners, to check that a hit reaches all of it. */
const CORNERS: Point[] = [
  [0, 0],
  [100, 0],
  [100, 100],
  [0, 100],
];

/** A hit you hide from behind a blocker (BossMod's GenericLineOfSightAOE: an origin, a range and
    the blockers). The fight gives where it comes from (`from`), its ability (a circle that reaches
    the whole arena) and the blocker that stands nearest: its place and radius, in yalms, from its
    sources. Behind it is the only ground the hit misses. With a spot of your own (from the
    fight's plan.ts), your zone is the open ground around it; with none, the whole shadow. It
    fails at build when the ability does not reach every corner of the arena: this drawing has no
    edge to the hit. */
export function lineOfSightAOE(
  attack: Attacks,
  given: Common & { ability: BossmodShape; from: Point; blocker: { at: Point; radius: number }; spot?: Point },
): StepPart {
  const { ability, from, blocker, spot, reach, also = [] } = given;
  if (ability.shape !== "circle") throw new Error(`lineOfSightAOE: the ability is a ${ability.shape}, not a circle`);
  const far = Math.max(...CORNERS.map((c) => dist(c, from)));
  if (attack.yalms(ability.range) < far) throw new Error("lineOfSightAOE: the ability does not reach the whole arena");
  const hit = attack.lineOfSight(from, blocker.at, blocker.radius);
  const hits = [hit, ...also];
  const open = missedBy(hits);
  return checked("lineOfSightAOE", {
    zone: spot
      ? areaAround(spot, open, reach)
      : { fn: open, label: middleOfShadow(from, blocker.at, open), show: [{ poly: attack.shadow(from, blocker.at, blocker.radius) }] },
    reveal: hits,
    hits,
  });
}

/** The shown spot of a shadow: halfway along it, from the blocker to the arena's edge. */
function middleOfShadow(from: Point, at: Point, open: (p: Point) => boolean): Point {
  const toward = angOf([at[0] - from[0], at[1] - from[1]]),
    start = dist(from, at);
  let end = start;
  while (inArena(polar(toward, end + 0.5, from))) end += 0.5;
  const label = polar(toward, (start + end) / 2, from);
  if (!open(label)) throw new Error("lineOfSightAOE: the blocker leaves no shadow on the floor");
  return label;
}
