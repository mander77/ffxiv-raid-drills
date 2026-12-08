// Party slots: the light party and the role, and the short name they make (see types/party.ts).
import type { JobType, MarkJobType, PartySlot, PartySpot, PartySpots, SlotName } from "../types";

/** The roles whose drills are done, in party list order: you can pick their slots in the header. */
// TS note: `as const` keeps the exact strings, so ReadyRole below is "Healer", not string.
const READY_JOB_TYPES = ["Tank", "Healer", "Melee", "Ranged"] as const satisfies readonly JobType[];
export type ReadyJobType = (typeof READY_JOB_TYPES)[number];

/** Every role in the header, in party list order. `short` is the letter a narrow screen shows, the same
    letter as in the slot names. `ready` is true once its drills exist (READY_ROLES). */
// TS note: `readonly` on an array type means the code cannot push to it or change its entries,
// like IReadOnlyList<T> in C#.
export const JOB_TYPES: readonly { jobType: JobType; short: string; ready: boolean }[] = (
  [
    ["Tank", "T"],
    ["Healer", "H"],
    ["Melee", "M"],
    ["Ranged", "R"],
  ] as const
).map(([jobType, short]) => ({ jobType: jobType, short, ready: READY_JOB_TYPES.some((r) => r === jobType) }));

// TS note: `satisfies` checks that the value fits the type, but keeps the value's own, narrower
// type. Here it makes sure every role has a pair of names, and none is left out.
const NAMES = {
  Tank: ["MT", "OT"],
  Healer: ["H1", "H2"],
  Melee: ["M1", "M2"],
  Ranged: ["R1", "R2"],
} as const satisfies Record<JobType, readonly [SlotName, SlotName]>;

/** A slot you can pick: a slot of a role in READY_ROLES. bySlot (lib/slots.ts) needs a value for each. */
// TS note: an indexed access type. NAMES[ReadyRole] is the pair of names of each ready role, and
// [number] is any entry of that pair, so ReadySlot is "H1" | "H2" today.
export type ReadySlot = (typeof NAMES)[ReadyJobType][number];

/** The slots you can pick, in the order of READY_ROLES. Tests run every drill for each one. */
export const READY_SLOTS: readonly ReadySlot[] = READY_JOB_TYPES.flatMap((r) => NAMES[r]);

/** The short name of a slot: Healer in light party 2 is "H2". */
export const slotName = (p: PartySlot): SlotName => NAMES[p.jobType][p.lp - 1];

// Every slot by its short name: "OT" is Tank in light party 2.
// TS note: Object.fromEntries builds an object from [key, value] pairs, but its type only says
// "string keys". `as` tells the compiler the keys are the eight slot names, which they are: the
// pairs come from every role in NAMES, in both light parties.
const PARTS = Object.fromEntries(
  JOB_TYPES.flatMap(({ jobType }) =>
    ([1, 2] as const).map((lp): [SlotName, PartySlot] => [slotName({ lp, jobType: jobType }), { lp, jobType: jobType }]),
  ),
) as Record<SlotName, PartySlot>;

/** Every slot, in party list order. */
export const SLOT_NAMES: readonly SlotName[] = Object.keys(PARTS) as SlotName[];

/** The two parts of a slot: "H2" is Healer in light party 2. */
export const partyOf = (s: SlotName): PartySlot => PARTS[s];

/** The same role in the other light party: "H1" gives "H2". */
export const otherLightParty = (s: SlotName): SlotName => {
  const { lp, jobType } = partyOf(s);
  return slotName({ lp: lp === 1 ? 2 : 1, jobType: jobType });
};

/** True for a tank. */
// TS note: `s is "MT" | "OT"` makes this a type guard, like isReadySlot below. Where it returns
// true, the compiler knows s is "MT" or "OT", so `isTank(s) ? spots[s] : ...` can read a
// Record<"MT" | "OT", Point> with no cast.
export const isTank = (s: SlotName): s is "MT" | "OT" => s === "MT" || s === "OT";

/** The other tank. */
export const otherTank = (s: SlotName): "MT" | "OT" => (s === "MT" ? "OT" : "MT");

/** Every other player, each at the spot `at` gives them. */
export const partyBy = (s: SlotName, at: (x: SlotName) => PartySpot): PartySpots =>
  Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x): [SlotName, PartySpot] => [x, at(x)]));

/** True for a support: a tank or a healer. */
export const isSupport = (s: SlotName): boolean => partyOf(s).jobType === "Tank" || partyOf(s).jobType === "Healer";

/** True when a value is the name of a slot you can pick. A saved setting can hold any value, so
    the slot store checks it with this. */
// TS note: the return type `s is ReadySlot` makes this a type guard. Where it returns true, the
// compiler treats `s` as a ReadySlot, like `if (x is ReadySlot s)` in C#.
export const isReadySlot = (s: unknown): s is ReadySlot => READY_SLOTS.some((n) => n === s);

/** The colour of a role's player mark. */
export const markJobType = (jobType: JobType): MarkJobType => (jobType === "Tank" ? "T" : jobType === "Healer" ? "H" : "D");
