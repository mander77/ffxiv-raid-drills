// Party slots: the light party and the role in it.

// A party slot has two parts: the light party (1 or 2) and the role in it. Its short name comes
// from both: Tank 1 and 2 are MT and OT, Healer 1 and 2 are H1 and H2, Melee M1 and M2, Ranged
// R1 and R2. Casters count as Ranged.
// TS note: a union of number literals. A LightParty can only be the number 1 or 2.
export type LightParty = 1 | 2;
// TS note: a union of string literals, like a small C# enum whose values stay plain strings.
export type JobType = "Tank" | "Healer" | "Melee" | "Ranged";
export interface PartySlot {
  lp: LightParty;
  jobType: JobType;
}
/** A slot by its short name: "H2" is Healer in light party 2. Saved settings and links use these
    names. Every drill builds for any slot; `ReadySlot` (party.ts) is a slot you can pick. */
export type SlotName = "MT" | "OT" | "H1" | "H2" | "M1" | "M2" | "R1" | "R2";
/** The colour of a player mark: tank, healer or DPS. */
export type MarkJobType = "T" | "H" | "D";
