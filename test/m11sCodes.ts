// M11S's fixed pattern codes for the tests: together they reach every pattern of a random part,
// so a test needs no random repeats. test/data/fights/m11s/codes.test.ts checks each list.
import { test } from "vitest";
import { M11S } from "../src/data/fights/m11s";
import { DRILLS } from "../src/data/fights/m11s/drills";
import { buildFight, CHOICE_ROWS, type M11sBuild, type M11sChoices, RANDOM } from "../src/data/fights/m11s/fight";
import { buildOrbital } from "../src/data/fights/m11s/mechanics/void";
import { buildAssault, buildUltimate } from "../src/data/fights/m11s/mechanics/weapons";
import { choicesText } from "../src/lib/pressure";
import type { Fight, SlotName } from "../src/types";
import { CODES, everyPattern, fixedCodes } from "./codes";

/** Where a jump set's weapons stand and which is which, in the order the boss takes them. */
const weaponsOf = (set: { W: ReadonlyArray<{ a: number; type: string }> }): string => set.W.map((w) => `${w.a} ${w.type}`).join(", ");

/** Every Assault Evolved pattern: 8 turns of the triangle, 3 first weapons, 6 weapon orders. */
export const ASSAULT_PATTERNS = 8 * 3 * 6;
/** A first-set pattern, for everyPattern. Every slot draws the same random numbers, so the codes
    found for H1 reach every pattern for each slot (test/data/fights/m11s/codes.test.ts checks it). The second set
    (buildAssault2) draws its weapons the same way, so the same codes reach all of its patterns. */
export const assaultPattern = (s: SlotName): string => weaponsOf(buildAssault(s));
/** A code for each Assault Evolved pattern. */
export const ASSAULT_CODES = everyPattern(ASSAULT_PATTERNS, () => assaultPattern("H1"));

/** Every Ultimate Trophy Weapons pattern: 2 directions, and 6 orders for each group of three weapons. */
export const ULTIMATE_PATTERNS = 2 * 6 * 6;
export const ultimatePattern = (s: SlotName): string => {
  const U = buildUltimate(s);
  return `${U.cw ? "cw" : "ccw"}: ${weaponsOf(U)}`;
};
/** A code for each Ultimate Trophy Weapons pattern: all 72 weapon orders. */
export const ULTIMATE_CODES = everyPattern(ULTIMATE_PATTERNS, () => ultimatePattern("H1"));

/** Every Orbital Omen pattern: for the columns and for the rows, which middle line is #2 (2) and
    the order of the other three (6). */
export const ORBITAL_PATTERNS = (2 * 6) ** 2;
export const orbitalPattern = (): unknown => buildOrbital().overlays;
/** A code for each Orbital Omen pattern. */
export const ORBITAL_CODES = everyPattern(ORBITAL_PATTERNS, orbitalPattern);

/** Every pattern of Void Stardust into the Second Weapons: each second set of weapons, and either
    healer marked for the stack. */
export const VOID_PATTERNS = ASSAULT_PATTERNS * 2;
export const voidPattern = (s: SlotName): unknown => {
  const drill = DRILLS.find((d) => d.id === "m-void");
  if (!drill) throw new Error("missing drill m-void");
  return drill.build(s, "stack");
};
/** A code for each pattern of Void Stardust into the Second Weapons. */
export const VOID_CODES = everyPattern(VOID_PATTERNS, () => voidPattern("H1"));

/** One full fight's code and picks. */
export interface FightCase {
  code: string;
  choices: M11sChoices;
}

/** How many fights with Random picks the full-fight tests build for each slot. The full fight has
    many more random parts than its picks (the Arena Split rounds, the Ecliptic corners...), and
    nearly every code builds a fight of its own, so the tests keep this many. */
const RANDOM_FIGHTS = 200;

/** The fights the full-fight tests build, for every slot: fixed codes with Random picks, then one
    fight for each value of every pick, with the other picks from a code of CODES.
    test/data/fights/m11s/codes.test.ts checks that they reach every value of every pick for every slot. */
export const FIGHT_CASES: readonly FightCase[] = [
  ...fixedCodes(RANDOM_FIGHTS).map((code) => ({ code, choices: RANDOM })),
  ...CHOICE_ROWS.flatMap((row) => row.options.map(([value]): M11sChoices => ({ ...RANDOM, [row.key]: value }))).map((choices, i) => ({
    code: CODES[i % CODES.length],
    choices,
  })),
];

/** The fights the engine's full-fight tests build, for every slot: each code of CODES with
    Random picks, and one fight for each value of every pick (the end of FIGHT_CASES). Fewer than
    FIGHT_CASES, because these tests also work out each fight's routes, which costs more than the
    build. */
export const FEW_FIGHT_CASES: readonly FightCase[] = [...FIGHT_CASES.slice(0, CODES.length), ...FIGHT_CASES.slice(RANDOM_FIGHTS)];

/** A fight case, built. */
// TS note: <F> is a generic type parameter, like BuiltFight<F> in C#. It names the kind of fight.
export interface BuiltFight<F = M11sBuild> extends FightCase {
  fight: F;
}

/** Each fight case built for a slot, once per test file: the tests only read the fights. */
export type FightsOf<F = M11sBuild> = (s: SlotName) => readonly BuiltFight<F>[];

/** fights(slot) for a fixture: the cases built with build, each slot once, when a test first
    asks for it. */
function builtOnce<F>(cases: readonly FightCase[], build: (s: SlotName, c: FightCase) => F): FightsOf<F> {
  const built = new Map<SlotName, readonly BuiltFight<F>[]>();
  return (s) => {
    const fights = built.get(s) ?? cases.map((c) => ({ ...c, fight: build(s, c) }));
    built.set(s, fights);
    return fights;
  };
}

/** A Vitest test with a `fights` fixture: fights(slot) gives FIGHT_CASES built for that slot. A
    file builds each slot's fights once (scope "file"), when a test first asks for them, so that
    test needs room for the build (MANY_FIGHTS_TIMEOUT). */
// TS note: test.extend returns a new `test` whose tests also get a `fights` argument.
export const fightTest = test.extend(
  "fights",
  { scope: "file" },
  (): FightsOf => builtOnce(FIGHT_CASES, (s, c) => buildFight(s, c.code, c.choices)),
);

/** fightTest for the tests of the engine (the routes, the fight clock): fights(slot) gives
    FEW_FIGHT_CASES as the engine and the screens read them (M11S.fullFight.build). */
export const engineFightTest = test.extend(
  "fights",
  { scope: "file" },
  (): FightsOf<Fight> => builtOnce(FEW_FIGHT_CASES, (s, c) => M11S.fullFight.build(s, c.code, c.choices)),
);

/** Runs check for each built fight. A failure names the fight's code and its picks, so
    buildFight(slot, code, picks) builds it again. */
export function eachFight<F>(fights: readonly BuiltFight<F>[], check: (f: F) => void): void {
  for (const c of fights)
    try {
      check(c.fight);
    } catch (e) {
      const picks = choicesText(CHOICE_ROWS, c.choices);
      if (e instanceof Error) e.message = `code ${c.code}${picks ? `, picks ${picks}` : ""}: ${e.message}`;
      throw e;
    }
}
