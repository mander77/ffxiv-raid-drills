// The protean builder, from BossMod's Protean.cs: a cone from one source toward each player at
// once, so each player takes their own clock spot around the source.

import type { Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { angOf } from "../geometry";
import { type Attacks, areaAround, type Common, checked, drawn, missedBy, type StepPart } from "./part";

/** The direction from a to b, in degrees clockwise from north. */
const toward = (a: Point, b: Point): number => angOf([b[0] - a[0], b[1] - a[1]]);

/** Proteans (BossMod's SimpleProtean: an attack from `from` toward every player). The fight
    gives each player's clock spot, from its plan.ts, yours too. Each cone points at its player,
    so your zone is the wedge around your clock spot that no other player's cone reaches: there,
    yours reaches no one either. Your own cone is drawn toward you, where you clicked
    (`revealOnSpot`), and each other player's toward their spot. */
export function protean(
  attack: Attacks,
  given: Common & { ability: BossmodShape; from: Point; role: Role; spots: Readonly<Partial<Record<Role, Point>>> },
): StepPart {
  const { ability, from, role, spots, reach, also = [] } = given;
  const spot = spots[role];
  if (!spot) throw new Error(`protean: no spot for ${role}`);
  const coneAt = (p: Point) => drawn(attack, ability, { at: from, facing: toward(from, p) }, "protean");
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const others = (Object.entries(spots) as [Role, Point][]).filter(([who]) => who !== role);
  const cones = others.flatMap(([, p]) => coneAt(p));
  const hits = [...cones, ...also];
  return checked("protean", {
    zone: areaAround(spot, missedBy(hits), reach),
    reveal: [...cones, ...also],
    revealOnSpot: coneAt,
    hits,
    party: Object.fromEntries(others),
  });
}
