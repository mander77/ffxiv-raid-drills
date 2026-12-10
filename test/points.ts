// Point checks the tests share.

/** True when point a is within `within` arena units of b. An undefined a is near nothing. */
export const near = (a: readonly number[] | undefined, b: readonly number[], within = 1e-6): boolean =>
  a !== undefined && Math.hypot(a[0] - b[0], a[1] - b[1]) < within;

/** The same, for a point read back from the drawn page or a moving player: within 0.02 units,
    the rounding of a drawn position. */
export const nearDrawn = (a: readonly number[] | undefined, b: readonly number[]): boolean => near(a, b, 0.02);
