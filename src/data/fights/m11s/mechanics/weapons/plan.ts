// The boss's weapons: the weapon spots and their order, the clock spots, the Raw Steel Trophy spots,
// the tornadoes and their baits, where everyone goes, and the random rolls.

import { CENTER, dist, polar, unit } from "../../../../../lib/geometry";
import { isTank, partyOf, ROLE_NAMES } from "../../../../../lib/party";
import { stackSpot } from "../../../../../lib/partyRoute";
import { random, shuffle } from "../../../../../lib/random";
import type { Boss, Overlay, PartySpot, PartySpots, Point, Role, Step } from "../../../../../types";

export type JumpWeaponType = "axe" | "sword" | "scythe";
/** One weapon in a jump set. `a` is its direction from the arena center, in degrees clockwise from north.
    `axis`, when set, turns the icon: it is the long side, from the handle end to the tip. */
export interface JumpWeapon {
  a: number;
  p: Point;
  type: JumpWeaponType;
  where?: string;
  tornado?: boolean;
  axis?: Point;
}
/** Everything a jump-set drill needs: the weapons, where the boss stands after each jump, the steps and the drawing. */
export interface JumpSet {
  W: JumpWeapon[];
  states: Boss[];
  steps: Step[];
  overlays: Overlay[];
  role: Role;
}

export const WEAPON_TYPES: JumpWeaponType[] = ["axe", "sword", "scythe"];
/** A weapon spot: 29 units (11.6 yalms) from the arena center, `a` degrees clockwise from north.
    No source gives the distance: it is the app's choice, close to the spots in Hector's diagram. */
export const atAngle = (a: number): Point => polar(a, 29);

/** How far from the boss the party takes its clock spots for the scythe: the healers' spot, 9.5
    units out (the app's choice). */
export const SCYTHE_CLOCK_R = 9.5;
/* Where the other players go for a weapon at P (wtfdig): the axe's Party Stack is with you; the
   sword's Light Party stacks are with you for your light party, and for the other one on the
   other healer in the pocket on his other side (`pocket`), the others around them; the scythe's
   proteans put each player on their clock spot (CLOCK) around him, from his front (`front`,
   degrees clockwise from north). */
export function weaponParty(
  role: Role,
  type: JumpWeaponType,
  P: Point,
  front: number,
  pocket: Point,
  inPocket: (p: Point) => boolean,
): PartySpots {
  const mine = partyOf(role).lp;
  // The other light party stacks on its healer, inside their pocket, each player in turn.
  const theirs = new Map<Role, Point>();
  if (type === "sword")
    for (const x of ROLE_NAMES.filter((x) => partyOf(x).lp !== mine && partyOf(x).jobType !== "Healer"))
      theirs.set(x, stackSpot(x, pocket, { inside: inPocket, taken: [...theirs.values()] }));
  return Object.fromEntries(
    ROLE_NAMES.filter((x) => x !== role).map((x): [Role, PartySpot] => [
      x,
      type === "axe"
        ? "you"
        : type === "sword"
          ? partyOf(x).lp === mine
            ? "you"
            : (theirs.get(x) ?? pocket)
          : polar(front + CLOCK[x], SCYTHE_CLOCK_R, P),
    ]),
  );
}

/** Three weapons in a triangle, in the order he takes them: the first, then clockwise. Two are
    90 degrees apart and the third is across from the gap between them, so the gaps are 90, 135 and
    135 (Hector's "triangle format", the owner's choice). No two are ever straight across, so he
    never jumps across the middle: a weapon reached that way would face the middle, as square as
    the first one, and cactbot's "R11S Trophy Weapons" trigger finds the first weapon that way. */
export function assaultWeapons(order?: JumpWeaponType[]): JumpWeapon[] {
  const base = 45 * Math.floor(random() * 8);
  const spots = [base, base + 90, base + 225].map((a) => a % 360);
  const a0 = spots[Math.floor(random() * 3)];
  const angles = [a0].concat(spots.filter((a) => a !== a0).sort((x, y) => ((x - a0 + 360) % 360) - ((y - a0 + 360) % 360)));
  // A forced order replaces the shuffle's result, but the shuffle still runs, so the random
  // calls stay the same and a fight code still rebuilds every other part the same way.
  const shuffled = shuffle([...WEAPON_TYPES]),
    types = order ?? shuffled;
  return angles.map((a, i): JumpWeapon => ({ a, p: atAngle(a), type: types[i] }));
}

/** Each weapon faces where the boss jumps to it from: its long side lies square across that
    jump, with its flat side toward him. The first faces the middle, and each other one faces the
    weapon before it. He always lands on the flat side, so the scythe's butt is on his left. */
export function faceApproach(W: JumpWeapon[]): JumpWeapon[] {
  let prev: Point = CENTER;
  return W.map((w): JumpWeapon => {
    const t = unit([w.p[0] - prev[0], w.p[1] - prev[1]]);
    prev = w.p;
    return { ...w, axis: [-t[1], t[0]] };
  });
}

/** A picked weapon order ("sword-axe-scythe") as weapon types, or undefined for Random.
    The picks were checked against the known orders when they were saved. */
export const orderFrom = (pick?: string): JumpWeaponType[] | undefined => (pick ? (pick.split("-") as JumpWeaponType[]) : undefined);

/* Raw Steel Trophy, axe: the tanks stack in front of the boss for a shared buster, and the other
   six spread, as on wtfdig (Toxic): the melee just outside his hitbox SW and SE, the ranged at the
   west and east walls, and the healers far out south-southwest and south-southeast. The drill and
   the Learn card pictures both use these spots. */
export const AXE_TANKS: Point = [50, 35];
/** Clock spots, in degrees clockwise from the boss's front: the standard spots on wtfdig and in
    BossMod's preset. The tanks are front and back, and the healers are on his sides. */
export const CLOCK: Record<string, number> = { MT: 0, R2: 45, H2: 90, M2: 135, OT: 180, M1: 225, H1: 270, R1: 315 };
export const AXE_SPREAD_SPOTS: Record<string, Point> = {
  M1: [37.5, 62.5],
  M2: [62.5, 62.5],
  R1: [9, 68.5],
  R2: [91, 68.5],
  H1: [34, 84.5],
  H2: [66, 84.5],
};
/** The tanks side by side in front of the boss, for the axe's Shared Tank Buster. */
export const AXE_TANK_SPOTS: Record<"MT" | "OT", Point> = { MT: [AXE_TANKS[0] - 3, AXE_TANKS[1]], OT: [AXE_TANKS[0] + 3, AXE_TANKS[1]] };
/** The tanks' spots for the scythe's two tank cones, NW and NE (wtfdig). */
export const SCYTHE_TANK_SPOTS: Record<"MT" | "OT", Point> = { MT: [37, 36], OT: [63, 36] };
/** Where the others go for the axe: the tanks together in front, the other six on their spread spots. */
export const axeParty = (role: Role): PartySpots => ({
  ...AXE_TANK_SPOTS,
  ...Object.fromEntries(Object.entries(AXE_SPREAD_SPOTS).filter(([l]) => l !== role)),
});
/** Where the others go for the scythe: the tanks on their cones, the other five stacked with you. */
export const scytheParty = (role: Role): PartySpots => ({
  ...SCYTHE_TANK_SPOTS,
  ...Object.fromEntries(ROLE_NAMES.filter((x) => x !== role && !isTank(x)).map((x): [Role, PartySpot] => [x, "you"])),
});
/* Ultimate Trophy Weapons: the four tornadoes on the cardinals, and each one's two baits. Facing
   in from the tornado, the support stands on its left and the DPS on its right, at its edge. */
export const TORNADO_BAITS: readonly { tornado: Point; support: Point; dps: Point }[] = [
  { tornado: [50, 16], support: [58, 8], dps: [42, 8] },
  { tornado: [80, 50], support: [88, 58], dps: [88, 42] },
  { tornado: [50, 84], support: [42, 92], dps: [58, 92] },
  { tornado: [20, 50], support: [12, 42], dps: [12, 58] },
];
/** The tornado a weapon at p leaves: the one of TORNADO_BAITS on its cardinal. */
export function tornadoNear(p: Point): Point {
  const near = TORNADO_BAITS.find((b) => dist(b.tornado, p) < 10);
  if (!near) throw new Error("no tornado spot near the weapon at " + p.join(","));
  return near.tornado;
}
/** The shown spot of the scythe's party stack, south behind the boss. */
export const SCYTHE_STACK_AT: Point = [50, 69];
/** Each player's tornado bait (Hector's video, 6:25): north MT and R1, east H2 and R2, south OT
    and M2, west H1 and M1. The support stands on the left facing in, the DPS on the right. */
export const TORNADO_BAIT_OF: Record<Role, Point> = {
  MT: TORNADO_BAITS[0].support,
  R1: TORNADO_BAITS[0].dps,
  H2: TORNADO_BAITS[1].support,
  R2: TORNADO_BAITS[1].dps,
  OT: TORNADO_BAITS[2].support,
  M2: TORNADO_BAITS[2].dps,
  H1: TORNADO_BAITS[3].support,
  M1: TORNADO_BAITS[3].dps,
};
/** The tornado a role baits. */
export const tornadoOf = (x: Role): Point => {
  const b = TORNADO_BAIT_OF[x],
    own = TORNADO_BAITS.find((t) => t.support === b || t.dps === b);
  if (!own) throw new Error("no tornado for " + x);
  return own.tornado;
};
