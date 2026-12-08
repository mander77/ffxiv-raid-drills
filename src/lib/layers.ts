import type { Overlay } from "../types";

/** The layers of an arena picture, from the bottom up. Every picture draws in this order, so a
    piece looks the same everywhere.
    ground: the attacks, then the other pieces on the floor (clipped to the arena).
    drops: puddles and other pieces that stay on the floor after a step (clipped to the arena).
    zones: where to stand, as the correct answer, a preview or a target (clipped to the arena).
    tethers: each tether, from its portal to its player. Not clipped: a portal stands outside the
    wall, and the whole cord shows, so you see which portal is yours.
    waymarks, then boss: the boss and his ring.
    weapons: the boss's weapons, over the waymarks they often land next to, and over the boss
    when he stands on one (his dot shows through the clear badge).
    pushes: knockback arrows, over the waymarks and the boss so the push is never hidden.
    party: the other players at their spots, under the labels, so a stack around you never hides
    the name of the spot.
    labels: name tags for weapons and zones, over the boss so they stay readable.
    effects: what the full fight adds over the arena (the flash, the countdown ring, a tank buster).
    marks: one-off player marks. me: your own click and your moving marker, on top of everything. */
export const LAYERS = [
  "ground",
  "drops",
  "zones",
  "tethers",
  "waymarks",
  "boss",
  "weapons",
  "pushes",
  "party",
  "labels",
  "effects",
  "marks",
  "me",
] as const;
// TS note: `typeof LAYERS[number]` is the union of the array's values: "ground" | "drops" | ...
export type Layer = (typeof LAYERS)[number];

// TS note: Extract keeps the members of a union that fit the shape: here the three weapons.
export type WeaponPiece = Extract<Overlay, { t: "axe" | "sword" | "scythe" }>;

/** True for one of the boss's weapons. */
// TS note: `o is WeaponPiece` makes this a type guard: after `if (isWeapon(o))`, o is a weapon.
export const isWeapon = (o: Overlay): o is WeaponPiece => o.t === "axe" || o.t === "sword" || o.t === "scythe";

/** True for the filled area of an attack. */
const isHit = (o: Overlay): boolean =>
  o.t === "aoe" || o.t === "raidwide" || o.t === "donut" || o.t === "band" || o.t === "poly" || (o.t === "lane" && !o.soft);

/** Overlays with the attacks first, then the rest (safe rings, towers) on top, so an attack never
    covers them. */
export const hitsFirst = (os: readonly Overlay[]): Overlay[] => [...os.filter(isHit), ...os.filter((o) => !isHit(o))];

/** How far past the north or south wall the portals in `os` stand, in arena units: 0 when none
    does. A framed platform zooms out to show them (the portals of the side portal lines). */
export function pastEndsOf(os: readonly Overlay[]): number {
  return os.reduce((most, o) => (o.t === "portal" ? Math.max(most, -o.y, o.y - 100) : most), 0);
}

/** The layers pieceLayers sorts overlays into. */
export type PieceLayer = "ground" | "tethers" | "weapons" | "pushes" | "labels" | "marks";

/** Overlays sorted into their layers: name tags, order numbers and portals are labels, tethers
    are tethers, knockback arrows are pushes, player marks are marks, the boss's weapons are
    weapons, and the rest is ground, with the attacks under the other pieces. Portals, tethers and
    knockback arrows stay out of the ground, which is clipped to the floor: a tether portal stands
    outside the wall, and a knockback arrow must show over the waymarks (owner's choice). */
export function pieceLayers(os: readonly Overlay[]): Record<PieceLayer, Overlay[]> {
  const isMark = (o: Overlay): boolean => o.t === "mark" || o.t === "stackMark" || o.t === "meteorMark";
  const isLabel = (o: Overlay): boolean => o.t === "tag" || o.t === "order" || o.t === "portal";
  return {
    ground: hitsFirst(os.filter((o) => !isMark(o) && !isLabel(o) && o.t !== "tether" && o.t !== "knockback" && !isWeapon(o))),
    tethers: os.filter((o) => o.t === "tether"),
    weapons: os.filter(isWeapon),
    pushes: os.filter((o) => o.t === "knockback"),
    labels: os.filter(isLabel),
    marks: os.filter(isMark),
  };
}
