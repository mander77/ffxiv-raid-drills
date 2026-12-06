// Where each slot goes, in words, for the mechanics whose spots a Practice drill, a Learn card and
// the timeline's "what you do" all name. Written once here, so the three stay the same.
import type { SlotName } from "../../../types";

/** A spot's words as a line of its own: "far SW" gives "Far SW." */
export const asLine = (spot: string): string => spot[0].toUpperCase() + spot.slice(1) + ".";

/** A slot's value in a record that holds only the slots that do the mechanic:
    spotOf(METEOR_DROP, "M1"). Asking for any other slot is a bug. */
export function spotOf<T>(v: Partial<Record<SlotName, T>>, s: SlotName): T {
  const value = v[s];
  if (value === undefined) throw new Error(`No spot for ${s}`);
  return value;
}

/* ---------- Raw Steel Trophy: Axe ---------- */

/** An axe spread spot: its direction, and how far out. */
interface AxeSpot {
  dir: string;
  out: string;
}

/** Where each player but the tanks spreads for Raw Steel Trophy's axe: the direction, and how far
    out. The tanks stack in front. */
export const AXE_SPREAD_SPOT = {
  H1: { dir: "SSW", out: "far out" },
  H2: { dir: "SSE", out: "far out" },
  M1: { dir: "SW", out: "in max melee" },
  M2: { dir: "SE", out: "in max melee" },
  R1: { dir: "WSW", out: "at the west wall" },
  R2: { dir: "ESE", out: "at the east wall" },
} as const satisfies Partial<Record<SlotName, AxeSpot>>;

/** Your axe spread spot in one phrase: "SSW, far out". */
export const axeSpreadOf = (s: SlotName): string => {
  const { dir, out } = spotOf<AxeSpot>(AXE_SPREAD_SPOT, s);
  return `${dir}, ${out}`;
};

/** The axe spread directions of some players: "H1 SSW, H2 SSE". */
export const axeDirsOf = (xs: readonly SlotName[]): string => xs.map((x) => `${x} ${spotOf<AxeSpot>(AXE_SPREAD_SPOT, x).dir}`).join(", ");

/* ---------- Dance of Domination ---------- */

/** Each player's pair spot, relative to new north, and their partner. */
export const DANCE_PAIR_SPOT: Record<SlotName, { spot: string; with: SlotName }> = {
  H1: { spot: "relative SW, the outer spot", with: "R1" },
  H2: { spot: "relative SE, the outer spot", with: "R2" },
  M1: { spot: "relative west, the inner spot", with: "MT" },
  M2: { spot: "relative east, the inner spot", with: "OT" },
  R1: { spot: "relative SW, the outer spot", with: "H1" },
  R2: { spot: "relative SE, the outer spot", with: "H2" },
  MT: { spot: "relative west, the inner spot", with: "M1" },
  OT: { spot: "relative east, the inner spot", with: "M2" },
};

/** Your pair spot and partner in one phrase: "relative SW, the outer spot, with R1". */
export const dancePairOf = (s: SlotName): string => `${DANCE_PAIR_SPOT[s].spot}, with ${DANCE_PAIR_SPOT[s].with}`;

/* ---------- Void Stardust: Comet ---------- */

/** The fixed Comet spread spots of the tanks and melee (owner, 2026-11-25). Healers and ranged
    take any open spot. */
// TS note: `satisfies` checks the keys are slot names but keeps the exact keys, so COMET_FIXED.MT
// is a string and COMET_FIXED.H1 is a type error.
export const COMET_FIXED = { MT: "NW", OT: "NE", M1: "SW", M2: "SE" } as const satisfies Partial<Record<SlotName, string>>;

/** Your fixed Comet spread spot, or undefined when you take any open spot. */
export const cometFixed = (s: SlotName): string | undefined => (COMET_FIXED as Partial<Record<SlotName, string>>)[s];

/** The fixed spots in one line: "MT NW, OT NE, M1 SW, M2 SE". */
export const COMET_FIXED_LIST = Object.entries(COMET_FIXED)
  .map(([x, dir]) => `${x} ${dir}`)
  .join(", ");

/* ---------- Meteorain ---------- */

/** Where each meteor baiter drops their meteor (wtfdig): the melee the first set, the healers the
    second, the ranged the third. Tanks bait no meteors. */
export const METEOR_DROP = {
  M1: "NE, in max melee",
  M2: "SW, at the inner edge of max melee",
  H1: "NW, in max melee",
  H2: "SW, in a row with the first SW rock",
  R1: "far SW, at the end of the SW row",
  R2: "NE, in max melee",
} as const satisfies Partial<Record<SlotName, string>>;

/** How far out H2 drops: the first SW rock is in max melee, and two rocks too close together explode. */
export const H2_METEOR_OUT = "about halfway to the edge";

/** Your meteor drop spot in full, in one phrase: H2's says how far out. */
export const meteorDropOf = (s: SlotName): string => (s === "H2" ? `${METEOR_DROP.H2}, ${H2_METEOR_OUT}` : spotOf(METEOR_DROP, s));

/* ---------- Ecliptic Stampede ---------- */

/** Where each slot starts Ecliptic Stampede: the healers and ranged outside to bait the markers,
    the tanks and melee under the boss. */
export const ECL_START_AT: Record<SlotName, string> = {
  H1: "SW, outside",
  H2: "SE, outside",
  R1: "NW, outside",
  R2: "NE, outside",
  MT: "under the boss, with the melee",
  OT: "under the boss, with the melee",
  M1: "under the boss, with the tanks",
  M2: "under the boss, with the tanks",
};

/** Which way from A the tanks and melee count to their first tower: MT and M1 clockwise, OT and
    M2 counterclockwise. A healer or ranged in the middle goes by H1 > H2 > R1 > R2. */
export const ECL_TOWER_WAY = {
  MT: "clockwise",
  OT: "counterclockwise",
  M1: "clockwise",
  M2: "counterclockwise",
} as const satisfies Partial<Record<SlotName, string>>;

/** Where each melee waits under the boss during the tethers, and baits Four-way Fireball. */
export const ECL_MELEE_WAIT = { M1: "SW", M2: "SE" } as const;

/** The Two-way Fireball Line Stack each melee baits, under the boss. */
export const TWO_WAY_MELEE_SIDE = { M1: "west", M2: "east" } as const;
