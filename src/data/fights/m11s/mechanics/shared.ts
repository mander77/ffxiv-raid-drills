// What every M11S mechanic uses: the boss and the spots around him.

import type { Boss } from "../../../../types";
import { HITBOX } from "../attacks";

/** The boss at the arena center, facing north. */
export const BOSS: Boss = { x: 50, y: 50, f: 0 };
/** Just outside the boss's hitbox: where the first puddle and his butt spot are. */
export const OUTSIDE = HITBOX + 4.5;
