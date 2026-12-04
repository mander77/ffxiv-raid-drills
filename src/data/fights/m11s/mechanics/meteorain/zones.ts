// Meteorain and Great Wall of Fire: the correct areas: each meteor drop, the baits, the hiding
// spot from Triple Tyrannhilation, the tanks' spots and the tether lines.

import { addVec, angOf, attackHits, DEG, dist, inArena, polar, unit } from "../../../../../lib/geometry";
import type { Overlay, Point, Zone } from "../../../../../types";
import { behindRock, HITBOX, MELEE_R, ROCK_BLAST, ROCK_GAP, rockShadow, WALL_SECOND_FACING } from "../../attacks";
import { bossmod } from "../../sources";
import { crossCircle, cutOut, rayArea, type Stretch } from "../areas";
import { CENTER } from "../shared";
import {
  clearOfNeRock,
  clearOfRowEnd,
  clearOfSwRock,
  M1_METEOR_R,
  M2_METEOR_R,
  MELEE_BAIT_R,
  MELEE_ROCK_HOLES,
  METEOR_ROCKS,
  R1_METEOR_R,
  TETHER_HALF,
} from "./plan";

/** Where you hide from Triple Tyrannhilation: in the shadow of the last rock of the SW row. Each
    Shockwave breaks the nearest rock, so only the last one still blocks the third. */
export const TRIPLE_HIDE: Zone = {
  fn: (p) => inArena(p) && behindRock(CENTER, METEOR_ROCKS.sw3, p),
  label: [5, 96],
  show: [{ poly: rockShadow(CENTER, METEOR_ROCKS.sw3) }],
};
/** H1's meteor: anywhere NW of the boss in his max melee, from 290 to 345 degrees, a ROCK_GAP
    from both melee rocks. The ends near west and near north lose the part too close to them. */
export const H1_METEOR: Zone = {
  fn: (p) => {
    const r = dist(p, CENTER),
      a = angOf([p[0] - 50, p[1] - 50]);
    return r >= HITBOX && r <= MELEE_R && a >= 290 && a <= 345 && clearOfSwRock(p) && clearOfNeRock(p);
  },
  label: METEOR_ROCKS.nw,
  show: rayArea(
    CENTER,
    Array.from({ length: 56 }, (_x, i) => 290 + i),
    (deg) => cutOut([[HITBOX, MELEE_R]], CENTER, deg, MELEE_ROCK_HOLES)[0] ?? null,
  ),
};
/** The size of H2's drop spot around METEOR_ROCKS.sw2. The app's choice. */
const H2_METEOR_R = 8;
/** H2's meteor: SW, around METEOR_ROCKS.sw2, but never too close to M2's SW rock. Its picture is
    the circle with the part too close to the rock cut off along the gap. */
export const H2_METEOR: Zone = {
  fn: (p) => dist(p, METEOR_ROCKS.sw2) <= H2_METEOR_R && clearOfSwRock(p) && clearOfRowEnd(p),
  label: METEOR_ROCKS.sw2,
  // The circle, with the parts too close to M2's rock and to R1's cut off along each gap.
  show: [
    {
      poly: Array.from({ length: 36 }, (_, i): Point => {
        const q = polar(i * 10, H2_METEOR_R, METEOR_ROCKS.sw2),
          push = (c: Point, r: number): Point => addVec(c, unit([q[0] - c[0], q[1] - c[1]]), r);
        return !clearOfSwRock(q)
          ? push(METEOR_ROCKS.sw, ROCK_GAP + M2_METEOR_R)
          : !clearOfRowEnd(q)
            ? push(METEOR_ROCKS.sw3, ROCK_GAP + R1_METEOR_R)
            : q;
      }),
    },
  ],
};
/** A meteor dropped in max melee (the melee's, and R2's): within `rad` of its rock spot, and in
    max melee. Its picture is that circle, cut to max melee. */
function meleeMeteor(rock: Point, rad: number): Zone {
  const inMelee = (p: Point): boolean => dist(p, CENTER) >= HITBOX && dist(p, CENTER) <= MELEE_R;
  const deg = angOf([rock[0] - 50, rock[1] - 50]),
    half = Math.ceil(Math.asin(rad / dist(rock, CENTER)) / DEG);
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, rock, rad);
    if (!x) return null;
    const f: Stretch = [Math.max(x[0], HITBOX), Math.min(x[1], MELEE_R)];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  return {
    fn: (p) => dist(p, rock) <= rad && inMelee(p),
    label: rock,
    show: rayArea(
      CENTER,
      Array.from({ length: 2 * half + 1 }, (_x, i) => deg - half + i),
      part,
    ),
  };
}
/** M1's meteor: NE of the boss in his max melee (wtfdig), at METEOR_ROCKS.ne. */
export const M1_METEOR = meleeMeteor(METEOR_ROCKS.ne, M1_METEOR_R);
/** M2's meteor: SW, next to his hitbox, at METEOR_ROCKS.sw: the start of the SW row. */
export const M2_METEOR = meleeMeteor(METEOR_ROCKS.sw, M2_METEOR_R);
/** R1's meteor, the third set: far SW, at the end of the SW row, in line with the other two rocks
    (wtfdig: "drop SW far in line with other two meteors"). The radius is the app's choice. */
export const R1_METEOR: Zone = { c: METEOR_ROCKS.sw3, r: R1_METEOR_R };
/** R2's meteor: NE, in max melee (wtfdig: "drop NE"), where the fourth Line Stack breaks it. */
export const R2_METEOR = meleeMeteor(METEOR_ROCKS.ne2, 4);
/** Where a ranged baits the third meteors: under the boss, but out of the broken NE rock, which
    explodes (ExplosionComet) just after the markers come. Its 8 yalms reach the boss's middle. */
export const THIRD_BAIT: Zone = {
  fn: (p) => dist(p, CENTER) <= HITBOX && dist(p, METEOR_ROCKS.ne) > ROCK_BLAST,
  // The shown spot is the app's choice: south of his middle, clear of a tank on a tether from the south portal.
  label: polar(180, 8),
  show: rayArea(
    CENTER,
    Array.from({ length: 361 }, (_x, d) => d + 45),
    (deg) => cutOut([[0, HITBOX]], CENTER, deg, [{ q: METEOR_ROCKS.ne, r: ROCK_BLAST }])[0] ?? null,
  ),
};
/** After the second Great Wall of Fire: anywhere in max melee out of its line, which runs from
    the boss toward NE and leaves a fire trail (half its width each side of the line). */
export const WALL_STEP_OFF: Zone = (() => {
  const half = (bossmod("WallExplosion").width * 2.5) / 2,
    off = (deg: number): number => ((deg - WALL_SECOND_FACING + 540) % 360) - 180;
  const part = (deg: number): Stretch | null => {
    const a = off(deg) * DEG,
      lo = Math.abs(off(deg)) >= 90 ? HITBOX : Math.max(HITBOX, half / Math.abs(Math.sin(a)) + 0.01);
    return lo < MELEE_R ? [lo, MELEE_R] : null;
  };
  const fn = (p: Point): boolean => {
    const r = dist(p, CENTER),
      f = part(angOf([p[0] - 50, p[1] - 50]));
    return f !== null && r >= f[0] && r <= f[1];
  };
  const degs = Array.from({ length: 361 }, (_x, d) => d),
    from = degs.find((d) => !part(d)) ?? 0;
  return {
    fn,
    label: polar(315, 17),
    show: rayArea(
      CENTER,
      degs.map((d) => d + from),
      part,
    ),
  };
})();
/** Where a tank takes the first Line Stack: under the boss, in front of the NW line, farther out
    than the melee who bait the meteors (wtfdig: "Stand in front of NW line stack"; decisions). How
    far out and how wide it is, is the app's choice: from just past the melee's bait area to just
    inside the hitbox, 4 units each side of the line. */
export const FIRST_STACK_FRONT: Zone = (() => {
  const u = unit(polar(315, 1, [0, 0])),
    n: Point = [-u[1], u[0]],
    lo = MELEE_BAIT_R + 1,
    hi = Math.sqrt(HITBOX * HITBOX - 16),
    W = 4;
  const at = (k: number, off: number): Point => addVec(addVec(CENTER, u, k), n, off);
  return {
    fn: (p: Point) => {
      const v: Point = [p[0] - 50, p[1] - 50],
        k = v[0] * u[0] + v[1] * u[1],
        off = v[0] * n[0] + v[1] * n[1];
      return k >= lo && k <= hi && Math.abs(off) <= W;
    },
    label: polar(315, (lo + hi) / 2),
    show: [{ poly: [at(lo, -W), at(hi, -W), at(hi, W), at(lo, W)] }],
  };
})();
/** How far from its rock a tank may stand on a tether: the app's choice. */
const TETHER_ROCK_GAP = 5;
/** The clear stretches of a Meteorain tether's line, from its portal toward its rock: where it
    is in the arena and clear of `away` for TETHER_HALF each side, and keeps TETHER_ROCK_GAP from
    the rock. Each is [lo, hi], in units along the line, checked on half-unit steps; one a single
    step long is left out. `at(k, off)` is the point k units along the line and `off` to its side. */
function clearStretches(portal: Point, rockAt: Point, away: readonly Overlay[]) {
  const d: Point = [rockAt[0] - portal[0], rockAt[1] - portal[1]],
    len = Math.hypot(d[0], d[1]),
    u = unit(d),
    n: Point = [-u[1], u[0]];
  const at = (k: number, off: number): Point => addVec(addVec(portal, u, k), n, off);
  const clearAt = (p: Point): boolean => inArena(p) && away.every((a) => !attackHits(a, p));
  const ok = (k: number): boolean => [-TETHER_HALF, -TETHER_HALF / 2, 0, TETHER_HALF / 2, TETHER_HALF].every((o) => clearAt(at(k, o)));
  const stretches: [number, number][] = [];
  let start = -1,
    end = -1;
  for (let k = 0; k <= len - TETHER_ROCK_GAP + 1e-9; k += 0.5) {
    if (ok(k)) {
      if (start < 0) start = k;
      end = k;
    } else if (start >= 0) {
      if (end > start) stretches.push([start, end]);
      start = -1;
    }
  }
  if (start >= 0 && end > start) stretches.push([start, end]);
  if (stretches.length === 0) throw new Error("no clear stretch on the tether");
  /** The half-unit step of the clear stretches nearest to k along the line. */
  const nearest = (k: number): number =>
    stretches
      .map(([lo, hi]) => Math.min(hi, Math.max(lo, Math.round(k * 2) / 2)))
      .reduce((best, x) => (Math.abs(x - k) < Math.abs(best - k) ? x : best));
  return { stretches, u, n, at, nearest, clearAt };
}
/** Where a tank stands on a Meteorain tether: the middle of its longest clear stretch
    (clearStretches), as far as it can be from everything in `away`. The app's choice (the owner,
    2026-12-04: in the middle, clear of the party and the rocks). On a half-unit step, where the
    stretches were checked. */
export function tetherSpot(portal: Point, rockAt: Point, away: readonly Overlay[]): Point {
  const { stretches, at } = clearStretches(portal, rockAt, away);
  const [lo, hi] = stretches.reduce((best, s) => (s[1] - s[0] > best[1] - best[0] ? s : best));
  return at(Math.round(lo + hi) / 2, 0);
}
/** Where a tank takes a Meteorain tether: anywhere on its line from the portal to the rock (the
    owner, 2026-11-29), TETHER_HALF each side, clear of the rock and of what it keeps clear of
    (`away`): every clear stretch of the line counts. `best` is the spot to show, moved onto the
    nearest clear stretch when it is not on one. */
export function tetherLine(portal: Point, rockAt: Point, best: Point, away: readonly Overlay[]): Zone {
  const { stretches, u, n, at, nearest, clearAt } = clearStretches(portal, rockAt, away);
  const fn = (p: Point): boolean => {
    const v: Point = [p[0] - portal[0], p[1] - portal[1]],
      k = v[0] * u[0] + v[1] * u[1],
      off = v[0] * n[0] + v[1] * n[1];
    // A little slack at the ends, so the shown spot at an end counts after rounding.
    return stretches.some(([lo, hi]) => k >= lo - 1e-6 && k <= hi + 1e-6) && Math.abs(off) <= TETHER_HALF + 1e-6 && clearAt(p);
  };
  // On the half-unit steps the stretches were checked at, so the shown spot is surely clear.
  const k0 = nearest((best[0] - portal[0]) * u[0] + (best[1] - portal[1]) * u[1]);
  return {
    fn,
    label: at(k0, 0),
    show: stretches.map(([lo, hi]) => ({ poly: [at(lo, -TETHER_HALF), at(hi, -TETHER_HALF), at(hi, TETHER_HALF), at(lo, TETHER_HALF)] })),
  };
}
