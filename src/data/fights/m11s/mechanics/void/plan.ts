// Void Stardust: the first puddle, the Comet spread spots around the boss, who has the stack
// marker, and the random rolls.

import { far } from "../../../../../lib/areas";
import { addVec, DEG, inArena } from "../../../../../lib/geometry";
import { otherHealer, partyOf } from "../../../../../lib/party";
import { random } from "../../../../../lib/random";
import { spreadSpots } from "../../../../../lib/spread";
import type { Boss, PartySpots, Point, Role } from "../../../../../types";
import { HITBOX, SPREAD_R } from "../../attacks";
import { COMET_FIXED } from "../../spots";
import { OUTSIDE } from "../shared";

/** The first Void Stardust puddle: north of the boss, just outside his hitbox. */
export const FIRST_PUDDLE: Point = [50, 50 - OUTSIDE];
/* Void Stardust: each puddle goes just outside the previous one, one small step clockwise
   around the boss at c, in his max melee range. The next spot is judged from where the last
   puddle actually dropped. The stack after the third puddle takes the same next spot. */

/* Comet, the spread that can end Void Stardust. Only the tanks and melee have fixed spots,
   at the intercardinals just outside the hitbox. Healers and ranged take any open spot.
   The spots go by the boss's facing f (degrees clockwise from north): MT front left, OT front
   right, M1 back left, M2 back right. In the first Void Stardust he counts as facing north, so
   that is MT NW, OT NE, M1 SW, M2 SE. In the second the spots turn with him (owner, 2026-11-25).
   Each puddle goes off VOID_PUDDLE.life (3) seconds after it drops (BossMod: Cometite, 3.0 s
   cast) and then it is gone. The last one goes off 2 seconds before Comet, so by the spread
   every puddle is gone: the spread does not check them, and the map fades them (puddlesOff). */
const FIXED_SPREAD: { l: Role; off: Point; dir: string }[] = [
  { l: "MT", off: [-15, -15], dir: COMET_FIXED.MT },
  { l: "OT", off: [15, -15], dir: COMET_FIXED.OT },
  { l: "M1", off: [-15, 15], dir: COMET_FIXED.M1 },
  { l: "M2", off: [15, 15], dir: COMET_FIXED.M2 },
];
/** The offset o, turned f degrees clockwise. */
const turned = (o: Point, f: number): Point => {
  const a = f * DEG;
  return [o[0] * Math.cos(a) - o[1] * Math.sin(a), o[0] * Math.sin(a) + o[1] * Math.cos(a)];
};
/** p, moved onto the arena edge if it is past it. A turned spread spot can reach past the wall
    by a fraction of a unit; it stays on the edge, since nobody stands past the wall. */
const onArena = (p: Point): Point => [Math.min(100, Math.max(0, p[0])), Math.min(100, Math.max(0, p[1]))];
/** The tank and melee spread spots around a boss at c, facing f. */
export const fixedAround = (c: Point, f = 0): Array<{ l: Role; p: Point; dir: string }> =>
  FIXED_SPREAD.map((m) => ({ ...m, p: onArena(addVec(c, turned(m.off, f))) }));
/** The open ground in front of, right of, behind and left of a boss at c facing f, between the fixed spots. */
const gapsAround = (c: Point, f = 0): Point[] =>
  (
    [
      [0, -33],
      [33, 0],
      [0, 33],
      [-33, 0],
    ] as Point[]
  ).map((o) => addVec(c, turned(o, f)));

/* The healers and ranged spread anywhere open: out of the hitbox and not on a tank or melee
   spot. A spread is 6 yalms (15 units), so a spot closer than that to a tank or
   melee spot hits them. The map draws the open ground as four slices, one for each side of the
   boss (front, right, back and left, between the fixed spots), out to the arena edge. The shown
   spot, where the moving marker runs, is H1's gap on his left or H2's on his right: west and
   east when he faces north. */
/** True when p is open ground for Comet's spread around a boss at c facing f: out of his hitbox
    and a spread away from every tank and melee spot. */
export const cometOpen = (c: Point, f: number): ((p: Point) => boolean) => {
  const fixed = fixedAround(c, f);
  return (p) => inArena(p) && far(p, c, HITBOX + 2.5) && fixed.every((m) => far(p, m.p, SPREAD_R));
};
/** Where the other players spread for Comet: the tanks and melee on their fixed spots, each
    healer in their own gap, R1 in the gap in front of him and R2 in the gap behind him (owner,
    2026-11-27). */
export function cometParty(role: Role, c: Point, f: number): PartySpots {
  const spots: PartySpots = cometSpots(c, f);
  delete spots[role];
  return spots;
}
/** The tanks' and melee's fixed Comet spots around a boss at c facing f, by role. */
export const fixedSpots = (c: Point, f: number): Record<FixedRole, Point> => {
  const spot = (role: FixedRole): Point => {
    const found = fixedAround(c, f).find((m) => m.l === role);
    if (!found) throw new Error(`${role} has no fixed Comet spot`);
    return found.p;
  };
  return { MT: spot("MT"), OT: spot("OT"), M1: spot("M1"), M2: spot("M2") };
};
/** The players with a fixed Comet spot. */
type FixedRole = "MT" | "OT" | "M1" | "M2";
/** Every player's Comet spot around a boss at c facing f: the healers and ranged in their gaps,
    the tanks and melee on their fixed spots. */
export const cometSpots = (c: Point, f: number): Record<Role, Point> => ({ ...openSpots(c, f), ...fixedSpots(c, f) });
/** The players who spread to the open gaps, in the order they pick one. */
const OPEN_ROLES = ["H1", "H2", "R1", "R2"] as const;
type OpenRole = (typeof OPEN_ROLES)[number];
/** The Comet spots of the healers and ranged around a boss at c facing f (spreadSpots): each in
    their first open gap that nobody before them took (H1, H2, R1, then R2), or the open spot
    nearest it, a spread away from the others. Next to a wall a gap can be off the arena, so two
    players could fall back to one gap. A player's drill shows the same spot the others see them
    on. A gap next to a wall takes a search, so each pattern is found once. */
export function openSpots(c: Point, f: number): Record<OpenRole, Point> {
  const key = [c[0], c[1], f].join(),
    known = OPEN_SPOTS.get(key);
  if (known) return known;
  const gaps = gapsAround(c, f),
    gapsOf = (x: OpenRole): Point[] => OPEN_GAPS[x].map((i) => gaps[i]);
  const prefs = { H1: gapsOf("H1"), H2: gapsOf("H2"), R1: gapsOf("R1"), R2: gapsOf("R2") };
  const spots = spreadSpots(OPEN_ROLES, prefs, cometOpen(c, f), SPREAD_R);
  OPEN_SPOTS.set(key, spots);
  return spots;
}
const OPEN_SPOTS = new Map<string, Record<OpenRole, Point>>();

/** The gaps each healer and ranged prefers for Comet, first choice first: H1 the one on his left,
    H2 on his right, R1 the one in front of him, R2 behind him (owner, 2026-11-27). */
const OPEN_GAPS = { H1: [3, 1, 0, 2], H2: [1, 3, 0, 2], R1: [0, 2, 3, 1], R2: [2, 0, 1, 3] } as const;
/** Your role as one who spreads in the gaps for Comet: a healer or a ranged. */
export const openSpotter = (role: Role): OpenRole => {
  if (role !== "H1" && role !== "H2" && role !== "R1" && role !== "R2") throw new Error(`${role} has a fixed Comet spot`);
  return role;
};

/** Who has Crushing Comet's stack marker: one of the two healers, at random (cactbot's
    stackMarkerOn; the owner: always a healer). */
export const randomStackHealer = (role: Role): Role => {
  const yours = random() < 0.5;
  if (partyOf(role).jobType === "Healer") return yours ? role : otherHealer(role);
  return yours ? "H1" : "H2";
};

/* The second Void Stardust: the same puddles, ending the other way from the first one. The boss
   stays on the third weapon of the second set: he does not jump to the middle until Dance of
   Domination (cactbot's "--middle--"). The first puddle drops 2.3 seconds after the third weapon,
   so the group stands at his butt, directly behind him, and drops it there. The puddles then go
   clockwise around him. A spread uses the same tank and melee spots as the first time, turned
   with him: his front is relative north (owner, 2026-11-25). */
/** The spot directly behind the boss, at his butt, just outside his hitbox. */
export function behind(boss: Boss): Point {
  const f = (boss.f ?? 0) * DEG;
  return [boss.x - OUTSIDE * Math.sin(f), boss.y + OUTSIDE * Math.cos(f)];
}
