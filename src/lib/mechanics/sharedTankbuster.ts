// The shared tank buster builder, from BossMod's SharedTankbuster.cs: one hit on a tank that the
// tanks take together, while the rest of the party stays out of it. BossMod's variants only say
// how the game marks the tank (a cast or a head icon), so they are one builder here.

import type { Overlay, PartySpots, Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { angOf, attackHits, inArena } from "../geometry";
import { type Attacks, areaAround, type Common, checked, drawn, missedBy, type StepPart } from "./part";

/** A Shared Tank Buster (BossMod's GenericSharedTankbuster). The fight gives where it lands
    (`at`, the tank it targets), the players who share it (`sharers`, the tanks) and every
    player's spot, from its plan.ts. A circle is centred on the tank; any other shape comes from
    `from` (the boss) toward the tank. A sharer's zone is the ground inside the buster around
    their spot; anyone else's is the ground around their spot that it misses. It is drawn where it
    lands. It fails at build when a sharer's spot is out of the buster, or when you have no
    spot. */
export function sharedTankbuster(
  attack: Attacks,
  given: Common & {
    ability: BossmodShape;
    at: Point;
    from?: Point;
    role: Role;
    sharers: readonly Role[];
    spots: Readonly<Partial<Record<Role, Point>>>;
  },
): StepPart {
  const { ability, at, from, role, sharers, spots, reach, also = [] } = given;
  const spot = spots[role];
  if (!spot) throw new Error(`sharedTankbuster: no spot for ${role}`);
  const placed = ability.shape === "circle" || !from ? { at } : { at: from, facing: angOf([at[0] - from[0], at[1] - from[1]]) };
  const buster = drawn(attack, ability, placed, "sharedTankbuster");
  const inBuster = (p: Point): boolean => buster.some((o) => attackHits(o, p));
  for (const who of sharers) {
    const p = spots[who];
    if (p && !inBuster(p)) throw new Error(`sharedTankbuster: ${who} shares the buster but stands out of it`);
  }
  const sharer = sharers.includes(role);
  const hits: Overlay[] = sharer ? [...also] : [...buster, ...also];
  const safe = missedBy(also);
  const open = sharer ? (p: Point): boolean => inArena(p) && inBuster(p) && safe(p) : missedBy(hits);
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const party: PartySpots = Object.fromEntries((Object.entries(spots) as [Role, Point][]).filter(([who]) => who !== role));
  return checked("sharedTankbuster", {
    zone: areaAround(spot, open, reach),
    reveal: [...buster, ...also],
    hits,
    party,
  });
}
