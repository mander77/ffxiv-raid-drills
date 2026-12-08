// Answers that depend on your slot, role or light party: bySlot, byRole, byHealer, byTank and byLp.
import type { JobType, SlotName } from "../types";
import { isTank, partyOf, type ReadyJobType, type ReadySlot } from "./party";

/** The values of a slot-dependent answer: one for every slot you can pick, and any others. */
// TS note: an intersection (&) must fit both types: a value for every ReadySlot, and maybe values
// for the other slots. When a role becomes ready, each call that misses its slots is a type error,
// so no slot falls back to another slot's value by accident.
export type BySlot<T> = Record<ReadySlot, T> & Partial<Record<SlotName, T>>;

/** Pick the version of a value for your slot: bySlot(s, {H1:"left", H2:"right"}). A slot with no
    value is a slot you cannot pick yet, so asking for it is a bug. */
// The compiler infers T from the entries, so bySlot(s, {H1:1, H2:-1}) gives a number.
export function bySlot<T>(s: SlotName, v: BySlot<T>): T {
  // TS note: Partial makes every value T | undefined, so the check also narrows the type to T.
  const value: T | undefined = (v as Partial<Record<SlotName, T>>)[s];
  if (value === undefined) throw new Error(`No answer for ${s} yet`);
  return value;
}

/** Pick a healer's version of a value: byHealer(s, {H1:"NW", H2:"SW"}). Only for code a healer
    alone reaches, such as a healer's own path through a mechanic; any other slot is a bug. */
export function byHealer<T>(s: SlotName, v: Record<"H1" | "H2", T>): T {
  if (s !== "H1" && s !== "H2") throw new Error(`${s} is not a healer`);
  return v[s];
}

/** Pick a tank's version of a value: byTank(s, {MT:"north", OT:"south"}). Only for code a tank
    alone reaches; any other slot is a bug. */
export function byTank<T>(s: SlotName, v: Record<"MT" | "OT", T>): T {
  if (!isTank(s)) throw new Error(`${s} is not a tank`);
  return v[s];
}

/** The values of a role-dependent answer: one for every role you can pick, and any others. */
export type ByJobType<T> = Record<ReadyJobType, T> & Partial<Record<JobType, T>>;

/** Pick the version of a value for your slot's role: byRole(s, {Healer:"Heal them.", Melee:"Hit him."}).
    Like bySlot, a role with no value is a role you cannot pick yet. */
export function byJobType<T>(s: SlotName, v: ByJobType<T>): T {
  const jobType = partyOf(s).jobType;
  const value: T | undefined = (v as Partial<Record<JobType, T>>)[jobType];
  if (value === undefined) throw new Error(`No answer for ${jobType} yet`);
  return value;
}

/** Pick your light party's version of a value: byLp(s, "west", "east") is "west" in light party 1. */
export const byLp = <T>(s: SlotName, lp1: T, lp2: T): T => (partyOf(s).lp === 1 ? lp1 : lp2);

/** Check that a record built step by step has a value for every key, and throw if one is missing.
    After the call, the compiler treats `r` as complete: assertEveryKey(SLOT_NAMES, plan). */
// TS note: `asserts r is Record<K, V>` makes this an assertion function. If it returns at all,
// the compiler narrows `r` from Partial<Record<K, V>> to Record<K, V> in the code after the call,
// like a C# method marked [DoesNotReturnIf(false)]. The check itself is plain code you write.
export function assertEveryKey<K extends string, V>(keys: readonly K[], r: Partial<Record<K, V>>): asserts r is Record<K, V> {
  const missing = keys.filter((k) => r[k] === undefined);
  if (missing.length) throw new Error(`No value for ${missing.join(", ")}`);
}
