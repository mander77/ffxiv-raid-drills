// Answers that depend on your role, job type or light party: byRole, byJobType, byHealer, byTank and byLp.
import type { JobType, Role } from "../types";
import { isTank, partyOf, type ReadyJobType, type ReadyRole } from "./party";

/** The values of a role-dependent answer: one for every role you can pick, and any others. */
// TS note: an intersection (&) must fit both types: a value for every ReadyRole, and maybe values
// for the other roles. When a job type becomes ready, each call that misses its roles is a type error,
// so no role falls back to another role's value by accident.
export type ByRole<T> = Record<ReadyRole, T> & Partial<Record<Role, T>>;

/** Pick the version of a value for your role: byRole(s, {H1:"left", H2:"right"}). A role with no
    value is a role you cannot pick yet, so asking for it is a bug. */
// The compiler infers T from the entries, so byRole(s, {H1:1, H2:-1}) gives a number.
export function byRole<T>(role: Role, v: ByRole<T>): T {
  // TS note: Partial makes every value T | undefined, so the check also narrows the type to T.
  const value: T | undefined = (v as Partial<Record<Role, T>>)[role];
  if (value === undefined) throw new Error(`No answer for ${role} yet`);
  return value;
}

/** Pick a healer's version of a value: byHealer(s, {H1:"NW", H2:"SW"}). Only for code a healer
    alone reaches, such as a healer's own path through a mechanic; any other role is a bug. */
export function byHealer<T>(role: Role, v: Record<"H1" | "H2", T>): T {
  if (role !== "H1" && role !== "H2") throw new Error(`${role} is not a healer`);
  return v[role];
}

/** Pick a tank's version of a value: byTank(s, {MT:"north", OT:"south"}). Only for code a tank
    alone reaches; any other role is a bug. */
export function byTank<T>(role: Role, v: Record<"MT" | "OT", T>): T {
  if (!isTank(role)) throw new Error(`${role} is not a tank`);
  return v[role];
}

/** The values of a job-type-dependent answer: one for every job type you can pick, and any others. */
export type ByJobType<T> = Record<ReadyJobType, T> & Partial<Record<JobType, T>>;

/** Pick the version of a value for your role's job type: byJobType(s, {Healer:"Heal them.", Melee:"Hit him."}).
    Like byRole, a job type with no value is a job type you cannot pick yet. */
export function byJobType<T>(role: Role, v: ByJobType<T>): T {
  const jobType = partyOf(role).jobType;
  const value: T | undefined = (v as Partial<Record<JobType, T>>)[jobType];
  if (value === undefined) throw new Error(`No answer for ${jobType} yet`);
  return value;
}

/** Pick your light party's version of a value: byLp(s, "west", "east") is "west" in light party 1. */
export const byLp = <T>(role: Role, lp1: T, lp2: T): T => (partyOf(role).lp === 1 ? lp1 : lp2);

/** Check that a record built step by step has a value for every key, and throw if one is missing.
    After the call, the compiler treats `r` as complete: assertEveryKey(ROLE_NAMES, plan). */
// TS note: `asserts r is Record<K, V>` makes this an assertion function. If it returns at all,
// the compiler narrows `r` from Partial<Record<K, V>> to Record<K, V> in the code after the call,
// like a C# method marked [DoesNotReturnIf(false)]. The check itself is plain code you write.
export function assertEveryKey<K extends string, V>(keys: readonly K[], r: Partial<Record<K, V>>): asserts r is Record<K, V> {
  const missing = keys.filter((k) => r[k] === undefined);
  if (missing.length) throw new Error(`No value for ${missing.join(", ")}`);
}
