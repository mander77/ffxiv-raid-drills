// Each fight's known exceptions to a check of the engine tests, kept with the fight's own tests in
// test/data/fights/<id>/known.ts. The engine tests read them by the fight's id, so they name no fight.
import type { Role } from "../src/types";

/** What a fight's known.ts exports as KNOWN. Each case waits for the owner. */
export interface KnownCases {
  /** Stops the runner reaches a little after the hit: at most `max` seconds of running, for
      `role` at step `step` (from 1) of the mechanic titled `title` (test/lib/route.test.ts). The
      test fails when a case no longer happens, so it is taken out. */
  late?: readonly { role: Role; title: string; step: number; max: number }[];
  /** Steps where the players who stand with you come closer than 2 units to the wall or a rock,
      as "<drill> step <n>" (test/lib/partyRoute.test.ts). */
  crowded?: readonly string[];
}

// TS note: import.meta.glob is Vite's: it imports every file that matches, keyed by its path.
const FILES = import.meta.glob<KnownCases>("./data/fights/*/known.ts", { eager: true, import: "KNOWN" });

/** A fight's known cases: none unless its folder has a known.ts. */
export const knownOf = (fightId: string): KnownCases => FILES[`./data/fights/${fightId}/known.ts`] ?? {};
