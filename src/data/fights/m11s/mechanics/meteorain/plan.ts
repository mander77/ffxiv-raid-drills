// Meteorain and Great Wall of Fire: where the rocks land, the Fatality tethers, where the party
// stacks and the tanks stand, and the random rolls.

import { dist, polar } from "../../../../../lib/geometry";
import { stackedAt } from "../../../../../lib/partyRoute";
import { shuffle } from "../../../../../lib/random";
import { assertEveryKey, byHealer } from "../../../../../lib/slots";
import type { Point, SlotName, TakeTether } from "../../../../../types";
import { MELEE_R, ROCK_GAP, WALL_SECOND_FACING, WALL_SPOTS } from "../../attacks";
import { ECL_PORTAL, type Wall } from "../ecliptic";

/* Meteorain: where each meteor lands, as a rock. The spots are the app's choice, on the intercard
   lines, at the distances measured in Hector's guide video (https://youtu.be/w1uuwzhyf5A, 9:02 to
   12:04) and close to wtfdig's picture of the second set: the rocks near the boss are in his max
   melee, not under him (the owner, November 25). The SW row runs out along one line, so the
   three rocks there block Triple Tyrannhilation together. */
export const METEOR_ROCKS = {
  /** M1's, the first set. */
  ne: polar(45, 20),
  /** M2's, the first set: the start of the SW row. */
  sw: polar(225, 15.5),
  /** The best spot for H1's, the second set. Any spot NW in max melee is correct. */
  nw: polar(315, 20),
  /** H2's, the second set: farther out on the SW row. */
  sw2: [26, 74] as Point,
  /** R1's, the third set: the end of the SW row. */
  sw3: [10, 90] as Point,
  /** R2's, the third set. */
  ne2: polar(45, 18),
} as const;
/** How far from the boss the party stacks behind a rock to break it. The app's choice, from the video. */
export const BEHIND_ROCK = 30;
/** The SW row's rocks, nearest the boss first: the order the Shockwaves break them. */
export const SW_ROW = [METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3] as const;
/* Two rocks closer than ROCK_GAP explode. The melee drop the first set close to METEOR_ROCKS.ne
   (M1) and METEOR_ROCKS.sw (M2), within these radii; the healers' areas keep ROCK_GAP from every
   spot a melee may have dropped on (the owner, 2026-11-28). The radii are the app's choice. */
export const M1_METEOR_R = 5,
  M2_METEOR_R = 2.5;
/** How far from the SW row's end R1 drops the third set (R1_METEOR). The app's choice. */
export const R1_METEOR_R = 5;
/** True when a meteor dropped at p lands far enough from R1's rock at the SW row's end, wherever
    R1 dropped it (the owner, 2026-11-29: the ranged keep ROCK_GAP from the healers too). */
export const clearOfRowEnd = (p: Point): boolean => dist(p, METEOR_ROCKS.sw3) >= ROCK_GAP + R1_METEOR_R;
/** True when a meteor dropped at p lands far enough from M2's SW rock, wherever M2 dropped it. */
export const clearOfSwRock = (p: Point): boolean => dist(p, METEOR_ROCKS.sw) >= ROCK_GAP + M2_METEOR_R;
/** True when a meteor dropped at p lands far enough from M1's NE rock, wherever M1 dropped it. */
export const clearOfNeRock = (p: Point): boolean => dist(p, METEOR_ROCKS.ne) >= ROCK_GAP + M1_METEOR_R;
/** The two melee rocks as holes, for the pictures of the healers' areas. */
export const MELEE_ROCK_HOLES = [
  { q: METEOR_ROCKS.sw, r: ROCK_GAP + M2_METEOR_R },
  { q: METEOR_ROCKS.ne, r: ROCK_GAP + M1_METEOR_R },
];
/** Foregone Fatality's tethers: two portals on random cardinals, each tethered to one of the two
    newest rocks. The MT picks up the tether to the northern rock and the OT the southern one,
    wherever the portals are (Hector's guide video, 9:51 to 11:40; BossMod's ForegoneFatality; the
    owner, 2026-12-04). `spotOn` is where a tank stands on the tether from `portal` to `rock`
    (tetherMiddle, with what that set's tanks keep clear of). The hits do not cleave. */
/** How far each side of a tether's line a tank stands on it, to take it and as a correct answer:
    the app's choice. */
export const TETHER_HALF = 3;
/** How far outside the boss's hitbox a tank on a tether stands at least, so the meteor markers
    of the players who bait under him do not go to the tank: the app's choice. */
export const TANK_CLEAR = 2.5;
/** The two tanks, who each pick up a tether. */
const TANKS = ["MT", "OT"] as const;
export function fatality(
  north: Point,
  south: Point,
  spotOn: (portal: Point, rock: Point) => Point,
): { takes: TakeTether[]; tanks: Record<"MT" | "OT", Point>; lines: Record<"MT" | "OT", { portal: Point; rock: Point }> } {
  const [a, b] = shuffle<Wall>(["north", "east", "south", "west"]);
  const tanks: Partial<Record<"MT" | "OT", Point>> = {},
    lines: Partial<Record<"MT" | "OT", { portal: Point; rock: Point }>> = {};
  const takes = (
    [
      [a, north, "MT"],
      [b, south, "OT"],
    ] as const
  ).map(([w, rockAt, l]): TakeTether => {
    const p = ECL_PORTAL[w];
    tanks[l] = spotOn(p, rockAt);
    lines[l] = { portal: p, rock: rockAt };
    return { portal: { t: "portal", x: p[0], y: p[1], vert: w === "north" || w === "south" }, rock: rockAt, by: l, reach: TETHER_HALF };
  });
  assertEveryKey(TANKS, tanks);
  assertEveryKey(TANKS, lines);
  return { takes, tanks, lines };
}
/** The tanks in front of the party for the first Line Stack, under the boss, so they are the
    first hit and clear of the party behind them (wtfdig puts them inside his hitbox). The spots
    are the app's choice. */
export const FIRST_STACK_TANKS: Record<"MT" | "OT", Point> = { MT: polar(300, 9), OT: polar(330, 9) };
/** How far from the boss's middle a tank waits for the last tether: in max melee, out of his
    hitbox, and out of the path of every last tether (at the edge of max melee, south is in the path
    of the one from the east portal). The app's choice. */
const TANK_WAIT_R = 16;
/** Where each tank waits between its third tether and its last one: in max melee, the MT east of
    the boss and the OT south. A tank leaves its third tether as it hits and waits here, clear of
    the NW rock, which explodes next, and of the last Line Stack, NE. From here every last tether
    is in reach before it hits, wherever its portal is. Hector's guide video draws the tanks there
    at 11:32 (owner to check); the owner chose it on 2026-12-05. */
export const LAST_TETHER_WAIT: Record<"MT" | "OT", Point> = { MT: polar(90, TANK_WAIT_R), OT: polar(180, TANK_WAIT_R) };
/** Where the melee and ranged stand in the second set's Line Stack, behind the NE rock (wtfdig;
    Hector's video, 10:41: "everyone else is going to take the line stack in the northeast"). */
export const NE_STACK_AT = (x: SlotName): Point => stackedAt(x, stackBehind(45));
/** The two healers' meteors, for the one who is not you. */
export const otherHealerRock = (s: SlotName): Point => byHealer(s, { H1: METEOR_ROCKS.sw2, H2: METEOR_ROCKS.nw });
/** Where the party stands for a Line Stack behind the rock at angle `deg`, and the line through it. */
export const stackBehind = (deg: number): Point => polar(deg, BEHIND_ROCK);
/** How far from the boss's middle the melee bait the first meteors: closer than the tanks in
    front of him (FIRST_STACK_TANKS, 9 units), so the markers go to the melee. The app's choice. */
export const MELEE_BAIT_R = 7;
/** Where the party waits for the first Line Stack, NW behind the tanks, while the melee bait. */
export const FIRST_STACK: Point = polar(315, MELEE_R);
/** A player's spot in a stack at `spot`: you in its middle, where you answered, and the others
    around you (stackedAt). */
const inStack =
  (s: SlotName, spot: Point) =>
  (x: SlotName): Point =>
    x === s ? spot : stackedAt(x, spot);
/** Where the first set leaves everyone, you too: the tanks in front, the melee on the rocks they
    dropped, and the rest in the NW Line Stack. The second set starts there. */
export const firstSetEnds = (s: SlotName): Record<SlotName, Point> => {
  const stack = inStack(s, FIRST_STACK);
  return {
    ...FIRST_STACK_TANKS,
    M1: METEOR_ROCKS.ne,
    M2: METEOR_ROCKS.sw,
    H1: stack("H1"),
    H2: stack("H2"),
    R1: stack("R1"),
    R2: stack("R2"),
  };
};
/** Where the second set leaves everyone but the tanks, you too: the healers by the rocks they
    dropped, the melee and ranged in the NE Line Stack. The tanks' tethers are random each set, so
    the third set puts them on its own tethers. */
export const secondSetEnds = (s: SlotName): Record<Exclude<SlotName, "MT" | "OT">, Point> => {
  const stack = inStack(s, stackBehind(45));
  return { H1: METEOR_ROCKS.nw, H2: METEOR_ROCKS.sw2, M1: stack("M1"), M2: stack("M2"), R1: stack("R1"), R2: stack("R2") };
};
/** Where the third set leaves everyone but the tanks, you too: the ranged by the rocks they
    dropped, the healers and melee in the NW Line Stack. */
export const thirdSetEnds = (s: SlotName): Record<Exclude<SlotName, "MT" | "OT">, Point> => {
  const stack = inStack(s, stackBehind(315));
  return { H1: stack("H1"), H2: stack("H2"), M1: stack("M1"), M2: stack("M2"), R1: METEOR_ROCKS.sw3, R2: METEOR_ROCKS.ne2 };
};

/* Great Wall of Fire: two line busters the tanks share, one in front and one behind on the line
   (BossMod Firewall, a wild charge). The first goes north with the MT in front, the second 45
   degrees clockwise with the OT in front (the owner, 2026-11-29). Each line leaves a fire trail
   that goes off a few seconds later (WallExplosion). */
/** Where each tank stands at each step of Great Wall of Fire: in front and behind on the first line
    (north, MT in front), then on the second (45 degrees clockwise, OT in front), then off the line,
    back to his front (the owner, 2026-11-29). */
export const WALL_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  { MT: polar(0, WALL_SPOTS.front), OT: polar(0, WALL_SPOTS.back) },
  { MT: polar(WALL_SECOND_FACING, WALL_SPOTS.back), OT: polar(WALL_SECOND_FACING, WALL_SPOTS.front) },
  { MT: polar(330, 17), OT: polar(300, 17) },
];
/** The first Great Wall of Fire: the MT takes both hits alone with an invuln, which lasts long
    enough for both. The MT stands in front on each line (north, then 45 degrees clockwise), then
    steps off. The OT waits in front of the boss, off both lines and their fire trails, at the spot
    the shared version steps off to (the owner, 2026-12-04). The second Great Wall of Fire is never
    invulned (WALL_TANKS): the invuln must be back for Heartbreak Kick. */
export const WALL_INVULN_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  { MT: polar(0, WALL_SPOTS.front), OT: WALL_TANKS[2].OT },
  { MT: polar(WALL_SECOND_FACING, WALL_SPOTS.front), OT: WALL_TANKS[2].OT },
  WALL_TANKS[2],
];
/** A tank, or a player who is not one. */
export const isTank = (x: SlotName): x is "MT" | "OT" => x === "MT" || x === "OT";
