// The AOE builders, from BossMod's GenericAOEs.cs: attacks on the floor that you stand out of.
// The three differ in what the fight gives:
// - genericAOEs: a list of shapes the fight worked out itself, each with its place and direction.
// - standardAOEs: one BossMod ability, and where each one lands.
// - groupedAOEs: several abilities that are one attack, and where each lands.
//
// Each one reveals every attack on the click, and every attack must miss you. With a spot of
// your own (from the fight's plan.ts) the zone is the open ground around it; with none, it is
// all of the floor that the attacks miss.

import type { Point } from "../../types";
import type { BossmodShape } from "../attacks";
import { type Attacks, areaAround, type Common, checked, drawn, floorBut, missedBy, type Placed, type StepPart } from "./part";

/** What the three AOE builders share. */
interface AOEs extends Common {
  /** Your role's spot, when the strat gives one. Left out: anywhere the attacks miss. */
  spot?: Point;
}

/** One shape with its place: a BossMod ability's shape, where it lands and the way it points. */
export interface AOE extends Placed {
  shape: BossmodShape;
}

/** Attacks whose shapes and places the fight works out itself, because they depend on the
    pattern (BossMod's GenericAOEs): the weapons of a jump set, lines from portals. */
export function genericAOEs(attack: Attacks, given: AOEs & { aoes: readonly AOE[] }): StepPart {
  const { aoes, spot, reach, also = [] } = given;
  const own = aoes.flatMap((a) => drawn(attack, a.shape, a, "genericAOEs"));
  const hits = [...own, ...also];
  const zone = spot ? areaAround(spot, missedBy(hits), reach) : floorBut(hits);
  return checked("genericAOEs", { zone, reveal: hits, hits });
}

/** What standardAOEs and groupedAOEs share. */
interface Landing extends AOEs {
  /** Where each one lands, in the order they go off. */
  at: readonly Placed[];
  /** For a staggered set: only the first `count` go off at this step (BossMod's MaxCasts). */
  count?: number;
}

/** One BossMod ability, cast at one or more places (BossMod's StandardAOEs). Its shape and size
    come from the ability. */
export function standardAOEs(attack: Attacks, given: Landing & { ability: BossmodShape }): StepPart {
  const { ability, at, count = at.length, ...rest } = given;
  return checked("standardAOEs", genericAOEs(attack, { ...rest, aoes: at.slice(0, count).map((place) => ({ ...place, shape: ability })) }));
}

/** The fields of a shape that make its size. */
const sizeOf = (s: BossmodShape): string =>
  JSON.stringify(["shape", "range", "inner", "angle", "width", "back"].map((k) => (s as Record<string, unknown>)[k]));

/** Several abilities that are one attack (BossMod's GroupedAOEs): the game uses one ability id
    for each caster or side. It fails when their shapes differ: then they are not one attack. */
export function groupedAOEs(attack: Attacks, given: Landing & { abilities: readonly BossmodShape[] }): StepPart {
  const { abilities, ...rest } = given;
  const [first] = abilities;
  if (!first) throw new Error("groupedAOEs: no ability");
  const odd = abilities.find((a) => sizeOf(a) !== sizeOf(first));
  if (odd) throw new Error(`groupedAOEs: the abilities are not one attack: ${sizeOf(first)} and ${sizeOf(odd)}`);
  return checked("groupedAOEs", standardAOEs(attack, { ...rest, ability: first }));
}
