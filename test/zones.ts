// Checks of a drill step's zone, for the tests of a fight's drills.
import { assert } from "vitest";
import { dist, inPoly, inZone } from "../src/lib/geometry";
import type { Point, PolyShape, Zone } from "../src/types";

/** Narrow a step's zone to the fixed kind, failing the test when it is missing. */
export function zoneOf(z: Zone | undefined): Zone {
  if (!z) throw new Error("step has no fixed zone");
  return z;
}

/** True if p is within d of an edge of the polygon. */
const nearEdge = (p: Point, poly: Point[], d: number): boolean =>
  poly.some((a, i) => {
    const b = poly[(i + 1) % poly.length],
      ab: Point = [b[0] - a[0], b[1] - a[1]],
      len2 = ab[0] * ab[0] + ab[1] * ab[1];
    const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / len2)) : 0;
    return dist(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]) < d;
  });

/** Away from the edge of the drawn area, a point is inside it exactly when the drill accepts it. */
export function drawnMatchesRule(z: Zone): void {
  if (!("fn" in z)) throw new Error("a rule zone");
  const polys = z.show.flatMap((sh) => ("poly" in sh ? [sh] : []));
  assert.isAbove(polys.length, 0, "the area is drawn");
  // A ring's hole is not part of its area, and neither is a hole the zone cuts out (RuleZone.holes).
  const near = (pt: Point, sh: PolyShape): boolean => nearEdge(pt, sh.poly, 0.8) || Boolean(sh.hole && nearEdge(pt, sh.hole, 0.8));
  const inside = (pt: Point, sh: PolyShape): boolean => inPoly(pt, sh.poly) && !(sh.hole && inPoly(pt, sh.hole));
  const holes = z.holes ?? [];
  // A hole is a circle, a rectangle (as its four corners) or a polygon, which may be a ring.
  const corners = (r: readonly number[]): Point[] => [
    [r[0], r[1]],
    [r[2], r[1]],
    [r[2], r[3]],
    [r[0], r[3]],
  ];
  const asPoly = (h: PolyShape | { rect: readonly number[] }): PolyShape => ("poly" in h ? h : { poly: corners(h.rect) });
  const nearHole = (pt: Point): boolean => holes.some((h) => ("c" in h ? Math.abs(dist(pt, h.c) - h.r) < 0.8 : near(pt, asPoly(h))));
  const inHole = (pt: Point): boolean => holes.some((h) => ("c" in h ? dist(pt, h.c) < h.r : inside(pt, asPoly(h))));
  for (let x = 0; x <= 100; x++)
    for (let y = 0; y <= 100; y++) {
      const pt: Point = [x, y];
      if (polys.some((sh) => near(pt, sh)) || nearHole(pt)) continue;
      assert.equal(polys.some((sh) => inside(pt, sh)) && !inHole(pt), inZone(pt, z), `drawn area and rule disagree at ${pt}`);
    }
}
