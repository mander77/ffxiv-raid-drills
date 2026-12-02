// SVG text the arena's pieces share.

import { round2 } from "../../lib/geometry";
import type { Point } from "../../types";

/** "x,y" for an SVG points or path list, to 2 decimals. */
export const pt = (p: Point): string => `${round2(p[0])},${round2(p[1])}`;
