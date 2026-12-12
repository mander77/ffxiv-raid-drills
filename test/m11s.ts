// M11S's full fight as the engine and the screens read it (M11S.fullFight.build), for the tests of
// shared code. The tests of M11S's own data use buildFight in src/data/fights/m11s/fight/.
import { M11S } from "../src/data/fights/m11s";
import { LEARN_CARDS, TIMELINE_CARDS } from "../src/data/fights/m11s/cards";
import type { Choices, Fight, Role } from "../src/types";

/** One M11S fight on the clock, from its code: Random picks unless you give them. */
export const buildFight = (role: Role, code: string, choices: Choices = M11S.fullFight.random): Fight =>
  M11S.fullFight.build(role, code, choices);

/** The text of a Learn or Timeline card's correct answer, for H1. */
export const correctAnswer = (id: string): string =>
  [...LEARN_CARDS, ...TIMELINE_CARDS]
    .find((x) => x.id === id)
    ?.build("H1")
    .options.find((o) => o.correct)?.text ?? "";
