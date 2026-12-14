// The bait builder, from BossMod's BaitAway.cs and UntelegraphedBait.cs: an attack aimed at a
// player, who brings it where it hits nobody else. BossMod's variants only say how the game picks
// the player (an icon, a tether, a cast, the nearest players), so they are one builder here: the
// fight says who baits and with what shape. A bait that others share (BossMod's stack size) names
// them: they stand in it with its player.

import type { Overlay, Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { angOf, attackHits, inArena } from "../geometry";
import { type Attacks, areaAround, type Common, checked, drawn, missedBy, type StepPart } from "./part";

/** One bait: the player it is aimed at, and where it comes from. */
export interface Bait {
  /** The player who baits it. */
  on: Role;
  /** Where it comes from (a boss, a tornado, a portal): the shape points from here at its
      player. Left out, it is centred on its player (a circle on them). */
  from?: Point;
  /** Its own BossMod ability, when the baits of one step are not all one ability. Left out: the
      step's ability. */
  ability?: BossmodShape;
  /** The players who share it with its player (BossMod's stack size): they stand inside it. */
  with?: readonly Role[];
}

/** Baits (BossMod's GenericBaitAway and UntelegraphedBait). The fight gives every bait of the step
    and every player's spot, from its plan.ts. A bait is drawn on its player: yours toward you,
    where you clicked (`revealOnSpot`), the others' at their spots. Your zone, around your spot:
    - your own bait: where it hits nobody but those who share it, and no other bait hits you;
    - a bait you share: inside it, aimed at its player's spot, out of every other bait;
    - no bait: out of every bait.
    A circle on you shows while the step is asked (`bait`). It fails at build when a bait hits a
    player who does not take it, when a player who shares a bait stands out of it, or when you
    have no spot.
    A bait that `drop`s is a puddle: a circle that lands on the floor where its player stands
    and stays there `drop` seconds (the ability's cast). It goes off after its player moved on,
    so it may cover other players when it lands, and it is drawn where you click by the step's
    `drop`, not as a hit. */
export function baitAway(
  attack: Attacks,
  given: Common & {
    ability: BossmodShape;
    role: Role;
    baits: readonly Bait[];
    spots: Readonly<Partial<Record<Role, Point>>>;
    drop?: number;
  },
): StepPart {
  const { ability, role, baits, spots, reach, also = [], drop } = given;
  const spot = spots[role];
  if (!spot) throw new Error(`baitAway: no spot for ${role}`);
  if (drop !== undefined) return dropped(attack, { ...given, drop }, spot);
  /** The bait b as it goes off on a player standing at p. */
  const at = (b: Bait, p: Point): Overlay[] => {
    const shape = b.ability ?? ability;
    const placed = b.from ? { at: b.from, facing: angOf([p[0] - b.from[0], p[1] - b.from[1]]) } : { at: p };
    // A line that others share is a Line Stack: it draws with arrows pointing in.
    if (shape.shape === "rect" && b.with?.length) return [attack.lineStack(placed.at, placed.facing ?? 0, shape.range, shape.width)];
    return drawn(attack, shape, placed, "baitAway");
  };
  const spotOf = (who: Role): Point => {
    const p = spots[who];
    if (!p) throw new Error(`baitAway: no spot for ${who}, who takes a bait`);
    return p;
  };
  const takes = (b: Bait, who: Role): boolean => b.on === who || (b.with?.includes(who) ?? false);
  const hitsAt = (shapes: readonly Overlay[], p: Point): boolean => shapes.some((o) => attackHits(o, p));
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const everyone = Object.entries(spots) as [Role, Point][];
  for (const b of baits) {
    const shapes = at(b, spotOf(b.on));
    for (const [who, p] of everyone) {
      if (takes(b, who) && who !== b.on && !hitsAt(shapes, p))
        throw new Error(`baitAway: ${who} shares ${b.on}'s bait but stands out of it`);
      if (!takes(b, who) && hitsAt(shapes, p)) throw new Error(`baitAway: ${b.on}'s bait hits ${who}`);
    }
  }
  const own = baits.find((b) => b.on === role);
  const shared = baits.find((b) => b.with?.includes(role));
  if (own && shared) throw new Error(`baitAway: ${role} baits one and shares another`);
  const theirs = baits.filter((b) => b !== own && b !== shared);
  const hits = [...theirs.flatMap((b) => at(b, spotOf(b.on))), ...also];
  const open = missedBy(hits);
  let zoneOpen = open;
  if (own) {
    // Your bait, where you stand, must miss everyone else who does not share it.
    const clear = everyone.filter(([who]) => who !== role && !takes(own, who)).map(([, p]) => p);
    zoneOpen = (p) => open(p) && !clear.some((q) => hitsAt(at(own, p), q));
  } else if (shared) {
    const sharedShapes = at(shared, spotOf(shared.on));
    zoneOpen = (p) => inArena(p) && hitsAt(sharedShapes, p) && open(p);
  }
  const ownShape = own?.ability ?? ability;
  return checked("baitAway", {
    zone: areaAround(spot, zoneOpen, reach),
    reveal: [...(shared ? at(shared, spotOf(shared.on)) : []), ...hits],
    ...(own ? { revealOnSpot: (p: Point) => at(own, p) } : {}),
    ...(own && !own.from && ownShape.shape === "circle" ? { bait: attack.yalms(ownShape.range) } : {}),
    hits,
    party: Object.fromEntries(everyone.filter(([who]) => who !== role)),
  });
}

/** Baits that drop as puddles: a circle on each player while the step is asked, and a puddle
    where you stand. Your zone is the ground around your spot out of `also`. It fails at build
    when a bait is not a circle on its player, or when a puddle stays no time. */
function dropped(
  attack: Attacks,
  given: Common & { ability: BossmodShape; role: Role; baits: readonly Bait[]; drop: number },
  spot: Point,
): StepPart {
  const { ability, role, baits, drop, reach, also = [] } = given;
  if (!(drop > 0)) throw new Error(`baitAway: a puddle that stays ${drop} seconds`);
  for (const b of baits) {
    const shape = b.ability ?? ability;
    if (b.from || shape.shape !== "circle") throw new Error(`baitAway: ${b.on}'s puddle is not a circle on them`);
  }
  const own = baits.find((b) => b.on === role);
  const shape = own?.ability ?? ability;
  return checked("baitAway", {
    zone: areaAround(spot, missedBy(also), reach),
    reveal: [...also],
    hits: [...also],
    ...(own && shape.shape === "circle" ? { bait: attack.yalms(shape.range), drop: { r: attack.yalms(shape.range), life: drop } } : {}),
  });
}
