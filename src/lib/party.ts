// Party slots: the light party and the role, and the short name they make (see types/party.ts).
import type { MarkRole, PartySlot, Role, SlotName } from "../types";

/** The roles whose drills are done, in party list order: you can pick their slots in the header. */
// TS note: `as const` keeps the exact strings, so ReadyRole below is "Healer", not string.
const READY_ROLES = ["Tank", "Healer", "Melee", "Ranged"] as const satisfies readonly Role[];
export type ReadyRole = (typeof READY_ROLES)[number];

/** Every role in the header, in party list order. `short` is the letter a narrow screen shows, the same
    letter as in the slot names. `ready` is true once its drills exist (READY_ROLES). */
// TS note: `readonly` on an array type means the code cannot push to it or change its entries,
// like IReadOnlyList<T> in C#.
export const ROLES: readonly { role: Role; short: string; ready: boolean }[] = (
  [
    ["Tank", "T"],
    ["Healer", "H"],
    ["Melee", "M"],
    ["Ranged", "R"],
  ] as const
).map(([role, short]) => ({ role, short, ready: READY_ROLES.some((r) => r === role) }));

// TS note: `satisfies` checks that the value fits the type, but keeps the value's own, narrower
// type. Here it makes sure every role has a pair of names, and none is left out.
const NAMES = {
  Tank: ["MT", "OT"],
  Healer: ["H1", "H2"],
  Melee: ["M1", "M2"],
  Ranged: ["R1", "R2"],
} as const satisfies Record<Role, readonly [SlotName, SlotName]>;

/** A slot you can pick: a slot of a role in READY_ROLES. bySlot (lib/slots.ts) needs a value for each. */
// TS note: an indexed access type. NAMES[ReadyRole] is the pair of names of each ready role, and
// [number] is any entry of that pair, so ReadySlot is "H1" | "H2" today.
export type ReadySlot = (typeof NAMES)[ReadyRole][number];

/** The slots you can pick, in the order of READY_ROLES. Tests run every drill for each one. */
export const READY_SLOTS: readonly ReadySlot[] = READY_ROLES.flatMap((r) => NAMES[r]);

/** The short name of a slot: Healer in light party 2 is "H2". */
export const slotName = (p: PartySlot): SlotName => NAMES[p.role][p.lp - 1];

// Every slot by its short name: "OT" is Tank in light party 2.
// TS note: Object.fromEntries builds an object from [key, value] pairs, but its type only says
// "string keys". `as` tells the compiler the keys are the eight slot names, which they are: the
// pairs come from every role in NAMES, in both light parties.
const PARTS = Object.fromEntries(
  ROLES.flatMap(({ role }) => ([1, 2] as const).map((lp): [SlotName, PartySlot] => [slotName({ lp, role }), { lp, role }])),
) as Record<SlotName, PartySlot>;

/** Every slot, in party list order. */
export const SLOT_NAMES: readonly SlotName[] = Object.keys(PARTS) as SlotName[];

/** The two parts of a slot: "H2" is Healer in light party 2. */
export const partyOf = (s: SlotName): PartySlot => PARTS[s];

/** The same role in the other light party: "H1" gives "H2". */
export const otherLightParty = (s: SlotName): SlotName => {
  const { lp, role } = partyOf(s);
  return slotName({ lp: lp === 1 ? 2 : 1, role });
};

/** True for a support: a tank or a healer. */
export const isSupport = (s: SlotName): boolean => partyOf(s).role === "Tank" || partyOf(s).role === "Healer";

/** True when a value is the name of a slot you can pick. A saved setting can hold any value, so
    the slot store checks it with this. */
// TS note: the return type `s is ReadySlot` makes this a type guard. Where it returns true, the
// compiler treats `s` as a ReadySlot, like `if (x is ReadySlot s)` in C#.
export const isReadySlot = (s: unknown): s is ReadySlot => READY_SLOTS.some((n) => n === s);

/** The colour of a role's player mark. */
export const markRole = (role: Role): MarkRole => (role === "Tank" ? "T" : role === "Healer" ? "H" : "D");
