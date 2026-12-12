// Party roles: the light party and the job type, and the short name they make (see types/party.ts).
import type { JobType, MarkJobType, PartySpot, PartySpots, Role, RoleParts } from "../types";

/** The job types whose drills are done, in party list order: you can pick their roles in the header. */
// TS note: `as const` keeps the exact strings, so ReadyJobType below is "Healer", not string.
const READY_JOB_TYPES = ["Tank", "Healer", "Melee", "Ranged"] as const satisfies readonly JobType[];
export type ReadyJobType = (typeof READY_JOB_TYPES)[number];

/** Every job type in the header, in party list order. `short` is the letter a narrow screen shows, the same
    letter as in the role names. `ready` is true once its drills exist (READY_JOB_TYPES). */
// TS note: `readonly` on an array type means the code cannot push to it or change its entries,
// like IReadOnlyList<T> in C#.
export const JOB_TYPES: readonly { jobType: JobType; short: string; ready: boolean }[] = (
  [
    ["Tank", "T"],
    ["Healer", "H"],
    ["Melee", "M"],
    ["Ranged", "R"],
  ] as const
).map(([jobType, short]) => ({ jobType, short, ready: READY_JOB_TYPES.some((r) => r === jobType) }));

// TS note: `satisfies` checks that the value fits the type, but keeps the value's own, narrower
// type. Here it makes sure every job type has a pair of names, and none is left out.
const NAMES = {
  Tank: ["MT", "OT"],
  Healer: ["H1", "H2"],
  Melee: ["M1", "M2"],
  Ranged: ["R1", "R2"],
} as const satisfies Record<JobType, readonly [Role, Role]>;

/** A role you can pick: a role of a job type in READY_JOB_TYPES. byRole (lib/roles.ts) needs a value for each. */
// TS note: an indexed access type. NAMES[ReadyJobType] is the pair of names of each ready job type, and
// [number] is any entry of that pair, so ReadyRole is every role of the ready job types.
export type ReadyRole = (typeof NAMES)[ReadyJobType][number];

/** The roles you can pick, in the order of READY_JOB_TYPES. Tests run every drill for each one. */
export const READY_ROLES: readonly ReadyRole[] = READY_JOB_TYPES.flatMap((r) => NAMES[r]);

/** The short name of a role: Healer in light party 2 is "H2". */
export const roleName = (p: RoleParts): Role => NAMES[p.jobType][p.lp - 1];

// Every role by its short name: "OT" is Tank in light party 2.
// TS note: Object.fromEntries builds an object from [key, value] pairs, but its type only says
// "string keys". `as` tells the compiler the keys are the eight role names, which they are: the
// pairs come from every job type in NAMES, in both light parties.
const PARTS = Object.fromEntries(
  JOB_TYPES.flatMap(({ jobType }) => ([1, 2] as const).map((lp): [Role, RoleParts] => [roleName({ lp, jobType }), { lp, jobType }])),
) as Record<Role, RoleParts>;

/** Every role, in party list order. */
export const ROLE_NAMES: readonly Role[] = Object.keys(PARTS) as Role[];

/** The two parts of a role: "H2" is Healer in light party 2. */
export const partyOf = (role: Role): RoleParts => PARTS[role];

/** The same job type in the other light party: "H1" gives "H2". */
export const otherLightParty = (role: Role): Role => {
  const { lp, jobType } = partyOf(role);
  return roleName({ lp: lp === 1 ? 2 : 1, jobType });
};

/** True for a tank. */
// TS note: `role is "MT" | "OT"` makes this a type guard, like isReadyRole below. Where it returns
// true, the compiler knows role is "MT" or "OT", so `isTank(role) ? spots[role] : ...` can read a
// Record<"MT" | "OT", Point> with no cast.
export const isTank = (role: Role): role is "MT" | "OT" => role === "MT" || role === "OT";

/** The other tank. */
export const otherTank = (role: Role): "MT" | "OT" => (role === "MT" ? "OT" : "MT");

/** The other healer. Only for a healer: any other role is a bug. */
export function otherHealer(role: Role): "H1" | "H2" {
  if (role !== "H1" && role !== "H2") throw new Error(`${role} is not a healer`);
  return role === "H1" ? "H2" : "H1";
}

/** Every other player, each at the spot `at` gives them. */
export const partyBy = (role: Role, at: (x: Role) => PartySpot): PartySpots =>
  Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x): [Role, PartySpot] => [x, at(x)]));

/** True for a support: a tank or a healer. */
export const isSupport = (role: Role): boolean => partyOf(role).jobType === "Tank" || partyOf(role).jobType === "Healer";

/** True when a value is the name of a role you can pick. A saved setting can hold any value, so
    the role store checks it with this. */
// TS note: the return type `value is ReadyRole` makes this a type guard. Where it returns true, the
// compiler treats `value` as a ReadyRole, like `if (x is ReadyRole value)` in C#.
export const isReadyRole = (value: unknown): value is ReadyRole => READY_ROLES.some((n) => n === value);

/** The colour of a job type's player mark. */
export const markJobType = (jobType: JobType): MarkJobType => (jobType === "Tank" ? "T" : jobType === "Healer" ? "H" : "D");
