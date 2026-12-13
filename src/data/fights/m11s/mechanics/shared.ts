// What every M11S mechanic uses: the boss and the spots around him.

import type { Boss } from "../../../../types";
import { HITBOX } from "../attacks";

/** The boss at the arena center, facing north. */
export const BOSS: Boss = { x: 50, y: 50, f: 0 };
/** Just outside the boss's hitbox: where the first puddle and his butt spot are. */
export const OUTSIDE = HITBOX + 4.5;

/** A library part, built once for what it is built from (`from`, its first item naming the
    part): a builder's area takes some milliseconds to draw, and the tests build the full fight
    many times, but each part stands on few places. */
export function partOf<T>(from: readonly unknown[], build: () => T): T {
  const key = JSON.stringify(from);
  if (!PARTS.has(key)) PARTS.set(key, build());
  return PARTS.get(key) as T;
}
const PARTS = new Map<string, unknown>();
