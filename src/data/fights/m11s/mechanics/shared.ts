// What every M11S mechanic uses: the boss, the arena center, the slots, the party and the tanks.

import { polar } from "../../../../lib/geometry";
import type { Boss, PartySpot, PartySpots, Point, SlotName } from "../../../../types";
import { HITBOX } from "../attacks";

/** The arena center. */
export const CENTER: Point = [50, 50];
/** The boss at the arena center, facing north. */
export const BOSS: Boss = { x: 50, y: 50, f: 0 };
/** Just outside the boss's hitbox: where the first puddle and his butt spot are. */
export const OUTSIDE = HITBOX + 4.5;
/** The spot `deg` degrees clockwise from north and r units out from the arena center. */
export const POINT_AT = (deg: number, r: number): Point => polar(deg, r);

/** Every slot, in party order. */
export const SLOT_NAMES: readonly SlotName[] = ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"];
/** Every other player, each at the spot `at` gives them. */
export const partyBy = (s: SlotName, at: (x: SlotName) => PartySpot): PartySpots =>
  Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x): [SlotName, PartySpot] => [x, at(x)]));

/** The other tank. */
export const otherTank = (s: SlotName): "MT" | "OT" => (s === "MT" ? "OT" : "MT");
/** A tank's own value: MT's or OT's. */
export const byTank = <T>(s: SlotName, v: Record<"MT" | "OT", T>): T => {
  if (s !== "MT" && s !== "OT") throw new Error(`${s} is not a tank`);
  return v[s];
};
