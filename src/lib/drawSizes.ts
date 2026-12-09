// Drawing sizes the arena's pieces share, in arena units.

import type { Overlay, Point } from "../types";
import { DEG } from "./geometry";

/** How far inside its true edge a safe ring is drawn, in arena units. The scythe's safe edge is
    5 yalms, the same as the boss's hitbox ring, so without this the green ring would hide under
    it. Inside, not outside, so the ring never makes the safe ground look bigger than it is. */
export const SAFE_INSET = 1.6;

/** A spread marker's target circle: its radius. The app's choice. */
export const TARGET_R = 4.2;

/** The radius of the round badge each weapon's icon sits on. The app's choice. */
export const WEAPON_BADGE_R = 4.6;

/* ---------- a rock, drawn at the size it blocks ---------- */

/** A rock's outline for a rock that blocks out to radius 1: ten corners, each a little past 1, so
    every edge stays outside the circle it blocks. Shape scales it by the fight's rock radius, so
    the rock you see is never smaller than the rock that blocks, and at most 12% bigger. */
export const ROCK_OUTLINE: readonly Point[] = (
  [
    [0, 1.1],
    [38, 1.07],
    [70, 1.12],
    [108, 1.08],
    [145, 1.11],
    [180, 1.07],
    [215, 1.12],
    [250, 1.08],
    [288, 1.1],
    [325, 1.07],
  ] as const
).map(([deg, r]): Point => [r * Math.sin(deg * DEG), -r * Math.cos(deg * DEG)]);

/** Where the cracks of a cracked rock meet, a hair off the middle. */
const CRACK_MIDDLE: Point = [0.05, -0.04];
/** The corners of ROCK_OUTLINE the four cracks run out to. */
const CRACK_ENDS = [0, 3, 5, 8] as const;
/** How far each piece of a cracked rock shifts out from the middle, for a rock of radius 1. */
const CRACK_SHIFT = 0.05;

/** A jagged crack from CRACK_MIDDLE out to corner `end` of the outline: two kinks on the way. */
function crack(end: number): Point[] {
  const [x, y] = ROCK_OUTLINE[end],
    [mx, my] = CRACK_MIDDLE;
  const len = Math.hypot(x - mx, y - my),
    nx = -(y - my) / len,
    ny = (x - mx) / len;
  return [
    [mx + (x - mx) * 0.35 + nx * 0.09, my + (y - my) * 0.35 + ny * 0.09],
    [mx + (x - mx) * 0.7 - nx * 0.07, my + (y - my) * 0.7 - ny * 0.07],
  ];
}

/** A cracked rock: ROCK_OUTLINE split by four jagged cracks into four pieces, each shifted a
    hair out from the middle. Every cracked rock looks the same. */
export const CRACKED_ROCK: readonly (readonly Point[])[] = CRACK_ENDS.map((from, i) => {
  const to = CRACK_ENDS[(i + 1) % CRACK_ENDS.length];
  const corners: Point[] = [];
  for (let k = from; k !== to; k = (k + 1) % ROCK_OUTLINE.length) corners.push(ROCK_OUTLINE[k]);
  corners.push(ROCK_OUTLINE[to]);
  const piece = [CRACK_MIDDLE, ...crack(from), ...corners, ...crack(to).reverse()];
  // Out from the middle, toward the middle of the piece's own corners.
  const [sx, sy] = corners.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]),
    len = Math.hypot(sx, sy);
  return piece.map(([x, y]): Point => [x + (sx / len) * CRACK_SHIFT, y + (sy / len) * CRACK_SHIFT]);
});

/** The corners of ROCK_OUTLINE the glowing cracks of a burning rock run out to. */
const BURN_ENDS = [0, 2, 3, 5, 7, 8] as const;
/** A burning rock's glowing cracks, for a rock of radius 1: jagged lines from the middle out to
    the edge, as a Line Stack leaves the rock before it explodes. */
export const BURNING_CRACKS: readonly (readonly Point[])[] = BURN_ENDS.map((end) => {
  const [x, y] = ROCK_OUTLINE[end];
  return [CRACK_MIDDLE, ...crack(end), [x * 0.92, y * 0.92]];
});

/** How far each piece of a bursting rock is pushed out, and how far it tips (degrees, each piece
    the other way from the last), for a rock of radius 1: the app's choice, for the picture. */
const BURST_SHIFT = 0.35;
const BURST_TILT = 14;
/** The flash in the middle of a bursting rock, for a rock of radius 1. */
export const BURST_FLASH = 0.8;
/** A cracked rock in the act of exploding: its four pieces pushed apart and tipped outward, the
    flash showing between them. Every exploding rock looks the same. */
export const BURSTING_ROCK: readonly (readonly Point[])[] = CRACKED_ROCK.map((piece, i) => {
  const [cx, cy] = piece.reduce(([a, b], [x, y]) => [a + x / piece.length, b + y / piece.length], [0, 0]),
    len = Math.hypot(cx, cy),
    tilt = (i % 2 ? -BURST_TILT : BURST_TILT) * DEG,
    c = Math.cos(tilt),
    s = Math.sin(tilt);
  // Tipped around its own middle, then pushed out from the rock's.
  return piece.map(
    ([x, y]): Point => [
      cx + (x - cx) * c - (y - cy) * s + (cx / len) * BURST_SHIFT,
      cy + (x - cx) * s + (y - cy) * c + (cy / len) * BURST_SHIFT,
    ],
  );
});

/** The motion lines of a bursting rock, for a rock of radius 1: two short lines past each piece,
    a little to each side of the way it flies, from STREAK_FROM out to STREAK_TO. The app's choice,
    for the picture: they show the pieces flying out. */
const STREAK_FROM = 1.45;
const STREAK_TO = 2.05;
const STREAK_SPREAD = 11;
export const BURST_STREAKS: readonly (readonly [Point, Point])[] = BURSTING_ROCK.flatMap((piece) => {
  const [cx, cy] = piece.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
  const dir = Math.atan2(cy, cx);
  return [-STREAK_SPREAD, STREAK_SPREAD].map((d): [Point, Point] => {
    const a = dir + d * DEG;
    return [
      [Math.cos(a) * STREAK_FROM, Math.sin(a) * STREAK_FROM],
      [Math.cos(a) * STREAK_TO, Math.sin(a) * STREAK_TO],
    ];
  });
});

/** How long the arrowhead of an aim is, and how wide each side of it is, in arena units. The
    app's choice, for the picture. A turn's arrowhead is as wide. */
export const HEAD_LEN = 4.2;
export const HEAD_HALF = 2.8;

/** The radius of the boss's dot. It is wider than a weapon's badge, so when he stands on a weapon a red
    band shows around the badge's rim and you see where each one ends. The app's choice. */
export const DOT_R = 5.8;

/** The arrow on the boss's ring that shows where he faces: its tip stands FACE_OUT past his ring,
    its base FACE_IN inside it, and it is FACE_HALF wide on each side. The app's choice: small,
    like the game's mark. */
export const FACE_OUT = 3.6;
export const FACE_IN = 0.6;
export const FACE_HALF = 2.6;

/** Half the side of a player's mark, a square. */
export const MARK_HALF = 2.4;

/** How far the white glow round your own mark reaches past its square, and how thick the thin dark
    edge round the glow is (the owner's choice), so you find your mark at a glance among the others. */
export const YOU_GLOW = 0.9;
export const YOU_EDGE = 0.3;

/** Half the side of your own mark with its glow and edge. */
export const YOU_HALF = MARK_HALF + YOU_GLOW + YOU_EDGE;

/** A name tag's box, as [x0, y0, x1, y1] in arena units: as wide as its text, centred on its spot. */
export function tagBox(o: Extract<Overlay, { t: "tag" }>): readonly [number, number, number, number] {
  const w = o.text.length * 1.75 + 2.4;
  return [o.x - w / 2, o.y - 1.9, o.x + w / 2, o.y + 1.9];
}
