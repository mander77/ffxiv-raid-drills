// The timeline and the ability list.

import type { Lines } from "./drills";
import type { Role } from "./party";
import type { CircleZone } from "./zones";

/** One row of the cheat-sheet timeline. Its categories come from the ability list (timelineCategories). */
export interface TimelineRow {
  /** When it happens, as text: "1:24". */
  time: string;
  name: string;
  /** The earlier row this one comes back to ("the second time"), by its name. Until that row has
      happened, this row is not offered as an incorrect answer: its name would give it away. */
  after?: string;
  /** What you do, one short line each. */
  job: (role: Role) => Lines;
}

/* ---------- abilities ---------- */

/** The colour categories of the ability list (the keys of CATEGORIES in data/categories.ts).
    "spot" is "Positioning Required". */
export type Category = "raid" | "tank" | "spot" | "dodge" | "target" | "mech" | "enrage";

/** How the full fight shows an ability's hits, where its categories alone do not say it.
    `shared`: the party shares the hit (a stack or a tower), so it flashes softer.
    `times`: its hits, each with its own time (a timeline line) and name.
    `lines`: each timeline line named `lines` and a number, up to the next ability, is one hit.
    `area`: the circle it hits, when that is not the whole floor (a tower), so only it flashes. */
export interface HitRule {
  shared?: boolean;
  times?: readonly { time: number; name: string }[];
  lines?: string;
  area?: CircleZone;
}

/** One row of the ability list. `time` is when it hits, in seconds into the fight. */
export interface Ability {
  time: number;
  name: string;
  cats: Category[];
  note: string;
  hit?: HitRule;
}
