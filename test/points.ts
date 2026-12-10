// Point checks the tests share.

/** True when point a is within `within` arena units of b. An undefined a is near nothing. */
export const near = (a: readonly number[] | undefined, b: readonly number[], within = 1e-6): boolean =>
  a !== undefined && Math.hypot(a[0] - b[0], a[1] - b[1]) < within;

/** The same, for a point read back from the drawn page or a moving player: within 0.02 units,
    the rounding of a drawn position. */
export const nearDrawn = (a: readonly number[] | undefined, b: readonly number[]): boolean => near(a, b, 0.02);

/** Half a player mark, in arena units: two marks closer than this hide each other's names. */
export const HALF_MARK = 2.4;

/** The shortest distance between two of the points: Infinity for fewer than two. */
export const closestApart = (ps: readonly (readonly number[])[]): number =>
  Math.min(...ps.flatMap((p, i) => ps.slice(i + 1).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
