// The catalogue of fights with two fights in it, M11S and the made-up test fight
// (test/fixtures/testFight), for the tests of what the site shows only with more than one fight.
// It sits in its own file, not in test/fights.ts: that file imports the catalogue, so a mock of
// the catalogue that imported it would wait for itself.
import type { FightEntry } from "../src/data/fights";

// TS note: typeof import("...") is the type of a whole module, so importOriginal knows its exports.
type Catalogue = typeof import("../src/data/fights");

/** A vi.mock factory for src/data/fights: the catalogue lists M11S and the test fight; loading
    one still goes through the real loadFight. Use it from a test file as
    `vi.mock("../../src/data/fights", async (importOriginal) => (await import("../twoFights")).twoFights(importOriginal))`:
    vi.mock runs before the file's imports, so the factory imports this file itself. */
export async function twoFights(importOriginal: <T>() => Promise<T>): Promise<Catalogue> {
  const real = await importOriginal<Catalogue>();
  const { M11S } = await import("../src/data/fights/m11s");
  const { TEST_FIGHT } = await import("./fixtures/testFight");
  const FIGHTS: readonly FightEntry[] = [M11S, TEST_FIGHT].map((f) => ({ id: f.id, info: f.info, load: async () => f }));
  return { ...real, FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
}
