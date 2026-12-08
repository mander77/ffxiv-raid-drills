// Party roles: the light party and the job type in it.

// A party role has two parts: the light party (1 or 2) and the job type in it. Its short name comes
// from both: Tank 1 and 2 are MT and OT, Healer 1 and 2 are H1 and H2, Melee M1 and M2, Ranged
// R1 and R2. Casters count as Ranged.
// TS note: a union of number literals. A LightParty can only be the number 1 or 2.
export type LightParty = 1 | 2;
// TS note: a union of string literals, like a small C# enum whose values stay plain strings.
export type JobType = "Tank" | "Healer" | "Melee" | "Ranged";
export interface RoleParts {
  lp: LightParty;
  jobType: JobType;
}
/** A role by its short name: "H2" is Healer in light party 2. Saved settings and links use these
    names. Every drill builds for any role; `ReadyRole` (party.ts) is a role you can pick. */
export type Role = "MT" | "OT" | "H1" | "H2" | "M1" | "M2" | "R1" | "R2";
/** The colour of a player mark: tank, healer or DPS. */
export type MarkJobType = "T" | "H" | "D";
