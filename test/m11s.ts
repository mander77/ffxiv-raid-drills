// M11S's full fight as the engine and the screens read it (M11S.fullFight.build), for the tests of
// shared code. The tests of M11S's own data use buildFight in src/data/fights/m11s/fight/.
import { M11S } from "../src/data/fights/m11s";
import { newCode } from "../src/lib/random";
import type { Choices, Fight, SlotName } from "../src/types";

/** The time limit, in milliseconds, of a test that builds hundreds of fights or patterns in one
    loop, for every slot. Such a test takes up to about 10 seconds on a fast computer and twice that
    on a busy CI runner, where a tighter limit failed with nothing wrong. Fewer repeats would check
    fewer patterns, so these tests get more room instead. */
export const MANY_FIGHTS_TIMEOUT = 60_000;

/** One M11S fight on the clock: a new code and Random picks unless you give them. */
export const buildFight = (s: SlotName, code = newCode(), choices: Choices = M11S.fullFight.random): Fight =>
  M11S.fullFight.build(s, code, choices);
