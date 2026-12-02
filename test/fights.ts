// The fights the tests of the shared engine run on.
import { FIGHTS } from "../src/data/fights";
import type { FightData } from "../src/data/fights/types";
import { TEST_FIGHT } from "./fixtures/testFight";

/** Every fight of the site, and the made-up test fight. The tests of the shared engine (the fight
    clock, Practice, Pressure) run on each, so they cannot lean on M11S. The safety tests of a
    fight's own data run on FIGHTS only: the test fight is not real data. */
export const ENGINE_FIGHTS: readonly FightData[] = [...FIGHTS, TEST_FIGHT];
