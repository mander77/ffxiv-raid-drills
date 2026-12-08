// The random parts of the full fight (Picks), the player's choices for them, and the rows of the
// Settings panel.

import { cleanChoices } from "../../../../lib/fightBuild";
import { nearClock } from "../../../../lib/time";
import type { JobType } from "../../../../types";
import type { EclMeteors } from "../mechanics/ecliptic";
import type { JumpWeaponType } from "../mechanics/weapons";
import { cactbot } from "../sources";

// TS note: a template literal type builds a string type from other types, the way a C#
// interpolated string builds a value. A WeaponOrder is three weapon names joined by "-",
// for example "sword-axe-scythe".
/** The weapons of one Assault Evolved set, in the order the boss takes them. */
export type WeaponOrder = `${JumpWeaponType}-${JumpWeaponType}-${JumpWeaponType}`;

/** How each random part of a fight comes out. `set1` and `set2` are the weapon orders of the
    Assault Evolved sets at 0:48 and 1:33. */
export interface Picks {
  raw: "axe" | "scythe";
  void: "stack" | "spread";
  set1: WeaponOrder;
  set2: WeaponOrder;
  ult: "cw" | "ccw";
  tether: "first" | "second";
  fireball: "two" | "four";
  meteors: EclMeteors;
  wall: "north" | "south" | "none";
  kick: "party" | "tanks";
}
// TS note: M11sChoices is a mapped type. `[K in keyof Picks]` walks every field of Picks, so
// M11sChoices has the same fields, and each one takes the same values or "random". Add a field to
// Picks and M11sChoices gets it too. C# has no direct match; you would write the second class by hand.
export type M11sChoices = { [K in keyof Picks]: Picks[K] | "random" };
export const RANDOM: M11sChoices = {
  raw: "random",
  void: "random",
  set1: "random",
  set2: "random",
  ult: "random",
  tether: "random",
  fireball: "random",
  meteors: "random",
  wall: "random",
  kick: "random",
};

/** The six weapon orders, as [value, text]: "sword-axe-scythe" shows as "Sword, axe, scythe". */
export const orderText = (o: string): string => {
  const s = o.split("-").join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** A one-word part of a mechanic's name, with a capital first letter: "axe" gives "Axe". */
export const titleCase = (w: string): string => w.charAt(0).toUpperCase() + w.slice(1);
const ORDER_LIST: readonly WeaponOrder[] = [
  "sword-axe-scythe",
  "sword-scythe-axe",
  "axe-sword-scythe",
  "axe-scythe-sword",
  "scythe-sword-axe",
  "scythe-axe-sword",
];
const ORDERS = ORDER_LIST.map((o) => [o, orderText(o)] as const);

/** One row of the Settings panel: a pick, its label, and each value it can take with its text. */
// TS note: this mapped type makes one row type per key of Picks, then `[keyof Picks]` joins them
// into a union. So a "raw" row can only list "axe" and "scythe" as its values.
type ChoiceRow<K extends keyof Picks = keyof Picks> = {
  [P in K]: { key: P; label: string; options: readonly (readonly [Picks[P], string])[]; jobTypes?: readonly JobType[] };
}[K];

/** The choices in the player's Settings panel, in fight order, with the text for each value. */
// TS note: `as const` keeps every key and value as its exact text, and `satisfies` checks the
// list against ChoiceRow without widening it. A value that a pick cannot take is a type error.
export const CHOICE_ROWS = [
  {
    key: "raw",
    label: "First Raw Steel Trophy",
    options: [
      ["axe", "Axe"],
      ["scythe", "Scythe"],
    ],
  },
  { key: "set1", label: `Weapon order at ${nearClock(cactbot("Assault Evolved"))}`, options: ORDERS },
  {
    key: "void",
    label: "First Void Stardust ends in",
    options: [
      ["stack", "Stack"],
      ["spread", "Spread"],
    ],
  },
  { key: "set2", label: `Weapon order at ${nearClock(cactbot("Assault Evolved", 2))}`, options: ORDERS },
  {
    key: "ult",
    label: "Ultimate Trophy Weapons",
    options: [
      ["cw", "Clockwise"],
      ["ccw", "Counterclockwise"],
    ],
  },
  {
    key: "tether",
    label: "Your Arena Split tether",
    options: [
      ["first", "First round"],
      ["second", "Second round"],
    ],
  },
  {
    key: "fireball",
    label: "Ecliptic Fireball",
    options: [
      ["two", "Two-way"],
      ["four", "Four-way"],
    ],
  },
  {
    key: "meteors",
    label: "Ecliptic proximity AoEs",
    options: [
      ["nw-se", "NW and SE"],
      ["ne-sw", "NE and SW"],
    ],
  },
  // Only the healers and ranged get Ecliptic puddles.
  {
    key: "wall",
    label: "Your Ecliptic puddles",
    options: [
      ["north", "North wall"],
      ["south", "South wall"],
      ["none", "No puddles"],
    ],
    jobTypes: ["Healer", "Ranged"],
  },
  {
    key: "kick",
    label: "Heartbreak Kick",
    options: [
      ["party", "Party soaks"],
      ["tanks", "Tanks invuln"],
    ],
  },
] as const satisfies readonly ChoiceRow[];

/** M11S choices from saved settings or a link. Anything unknown becomes "random". */
export const m11sChoices = (x: unknown): M11sChoices => cleanChoices(CHOICE_ROWS, RANDOM, x);

/* A choice replaces a random result, but the random call still happens first. So the parts
   left on "random" come out the same as without the choice, and a code keeps its meaning. */
export const choose = <T extends string>(choice: T | "random", rolled: T): T => (choice === "random" ? rolled : choice);
// cleanChoices already checked the order against the six known ones, so the split is safe.
export const orderOf = (choice: WeaponOrder | "random"): JumpWeaponType[] | undefined =>
  choice === "random" ? undefined : (choice.split("-") as JumpWeaponType[]);
/** The order of a jump set's weapons, as a pick. */
export function orderIn(A: { W: Array<{ type: JumpWeaponType }> }): WeaponOrder {
  const order = A.W.map((w) => w.type).join("-");
  // TS note: find with a type guard (o is the order) gives a WeaponOrder, not a plain string.
  const known = ORDER_LIST.find((o): o is WeaponOrder => o === order);
  if (!known) throw new Error(`No weapon order ${order}`);
  return known;
}
