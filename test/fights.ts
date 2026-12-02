// The fights the tests run on, with their data loaded.
import { FIGHTS, type FightEntry, loadFight } from "../src/data/fights";
import type { FightData } from "../src/data/fights/types";
import { TEST_FIGHT } from "./fixtures/testFight";

/** The data of every fight of the site, in catalogue order. The safety tests of a fight's own data
    run on these: the test fight is not real data. */
// TS note: a module can `await` at its top level. A test file that imports this one waits until
// every fight has loaded.
export const FIGHT_DATA: readonly FightData[] = await Promise.all(FIGHTS.map(loadFight));

/** Every fight of the site, and the made-up test fight. The tests of the shared engine (the fight
    clock, Practice, Pressure) run on each, so they cannot lean on M11S. */
export const ENGINE_FIGHTS: readonly FightData[] = [...FIGHT_DATA, TEST_FIGHT];

/** A fight's catalogue entry, for a test that sets the fight in the scope or mocks the catalogue:
    its load gives this data. */
export const entryOf = (data: FightData): FightEntry => ({ id: data.id, info: data.info, load: () => Promise.resolve(data) });
