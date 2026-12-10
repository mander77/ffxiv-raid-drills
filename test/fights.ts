// The fights the tests run on, with their data loaded, and the full fights the engine tests build.
import { test } from "vitest";
import { FIGHTS, loadFight } from "../src/data/fights";
import { choicesText } from "../src/lib/watch";
import type { ChoiceRow, Choices, Fight, FightData, Role } from "../src/types";
import { CODES } from "./codes";
import { TEST_FIGHT } from "./fixtures/testFight";

/** The time limit, in milliseconds, of a test that builds hundreds of fights or patterns in one
    loop, for every role. Such a test takes up to about 10 seconds on a fast computer and twice that
    on a busy CI runner, where a tighter limit failed with nothing wrong. Fewer repeats would check
    fewer patterns, so these tests get more room instead. */
export const MANY_FIGHTS_TIMEOUT = 60_000;

/** The data of every fight of the site, in catalogue order. The safety tests of a fight's own data
    run on these: the test fight is not real data. */
// TS note: a module can `await` at its top level. A test file that imports this one waits until
// every fight has loaded.
export const FIGHT_DATA: readonly FightData[] = await Promise.all(FIGHTS.map(loadFight));

/** Every fight of the site, and the made-up test fight. The tests of the shared engine (the fight
    clock, Practice, the full fight) run on each, so they cannot lean on M11S. */
export const ENGINE_FIGHTS: readonly FightData[] = [...FIGHT_DATA, TEST_FIGHT];

/** One full fight's code and picks. */
export interface FightCase<C = Choices> {
  code: string;
  choices: C;
}

/** Every value of every pick of a fight, with its other picks Random: none for a fight with no picks. */
export const everyPickOf = (data: FightData): Choices[] =>
  data.fullFight.rows.flatMap((row) => row.options.map(([value]) => ({ ...data.fullFight.random, [row.key]: value })));

/** The full fights the engine tests build of a fight, for every role: each code of CODES with
    Random picks, then one fight for each value of every pick, with a code of CODES. */
const engineCasesOf = (data: FightData): FightCase[] => [
  ...CODES.map((code) => ({ code, choices: data.fullFight.random })),
  ...everyPickOf(data).map((choices, i) => ({ code: CODES[i % CODES.length], choices })),
];

/** A fight case, built, with its picks as text for a failure's message. */
// TS note: <F, C> are generic type parameters, like BuiltFight<F, C> in C#. F names the kind of
// fight, C the kind of picks.
export interface BuiltFight<F = Fight, C = Choices> extends FightCase<C> {
  fight: F;
  picks: string;
}

/** Each fight case built for a role. */
export type FightsOf<F = Fight, C = Choices> = (role: Role) => readonly BuiltFight<F, C>[];

/** fights(role) for a fixture: the cases built with build, each role once, when a test first
    asks for it. rows name the picks in a failure's message. */
export function builtOnce<F, C extends Choices>(
  cases: readonly FightCase<C>[],
  rows: readonly ChoiceRow[],
  build: (role: Role, c: FightCase<C>) => F,
): FightsOf<F, C> {
  const built = new Map<Role, readonly BuiltFight<F, C>[]>();
  return (role) => {
    const fights = built.get(role) ?? cases.map((c) => ({ ...c, fight: build(role, c), picks: choicesText(rows, c.choices) }));
    built.set(role, fights);
    return fights;
  };
}

/** A Vitest test for the engine tests, with a `fights` fixture: fights(data, role) gives the
    fight's engineCasesOf, built by its own builder (data.fullFight.build) for that role. A file
    builds each fight's roles once (scope "file"), when a test first asks for them, so that test
    needs room for the build (MANY_FIGHTS_TIMEOUT). */
// TS note: test.extend returns a new `test` whose tests also get a `fights` argument.
export const engineFightTest = test.extend("fights", { scope: "file" }, () => {
  const byFight = new Map<string, FightsOf>();
  return (data: FightData, role: Role): readonly BuiltFight[] => {
    const fights =
      byFight.get(data.id) ??
      builtOnce(engineCasesOf(data), data.fullFight.rows, (role, c) => data.fullFight.build(role, c.code, c.choices));
    byFight.set(data.id, fights);
    return fights(role);
  };
});

/** Runs check for each built fight. A failure names the fight's code and its picks, so the
    fight's builder builds it again. */
export function eachFight<F, C>(fights: readonly BuiltFight<F, C>[], check: (f: F) => void): void {
  for (const c of fights)
    try {
      check(c.fight);
    } catch (e) {
      if (e instanceof Error) e.message = `code ${c.code}${c.picks ? `, picks ${c.picks}` : ""}: ${e.message}`;
      throw e;
    }
}
