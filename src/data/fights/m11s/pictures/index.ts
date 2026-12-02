// Arena pictures for the Mechanics questions. Each one shows the setup. Before you lock in an
// answer, you can see each answer drawn on it, correct or incorrect, in one neutral colour, together
// with the boss attack that answer assumes: a spread draws one AoE on each player, a stack one
// shared AoE, clock spots draw protean cones, and so on. So the quiz also asks what the boss
// does, not only where you go. After you answer, the picture shows what the mechanic really
// does and the correct spot in green. Where a map drill already draws the same moment, the
// picture is built from that drill, so the two always agree.

import { SLOT_NAMES } from "../../../../lib/party";
import { restSpot } from "../../../../lib/rest";
import type { Picture, Point, SlotName } from "../../../../types";
import { REACH } from "../attacks";
import { BOSS } from "../mechanics/shared";
import { PHASE1_PARTY, PHASE1_PICTURES } from "./phase1";
import { PHASE2_PARTY, PHASE2_PICTURES } from "./phase2";
import { PHASE3_PARTY, PHASE3_PICTURES } from "./phase3";
import { PHASE4_PARTY, PHASE4_PICTURES } from "./phase4";

/** One picture per Mechanics question, by question id. The tests check that every question has
    one, and that `options` has one preview for each of its answers, in the question's order. */
// TS note: Partial<Record<string, ...>> says any key may be missing, so a lookup returns
// the function or undefined, and the caller must check before it calls it.
const PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {...PHASE1_PICTURES, ...PHASE2_PICTURES, ...PHASE3_PICTURES, ...PHASE4_PICTURES};

/* Where the other players stand on each answer picture, for the pictures that do not get it from
   their drill step (fromDrill). */
const PARTY_OF: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {...PHASE1_PARTY, ...PHASE2_PARTY, ...PHASE3_PARTY, ...PHASE4_PARTY};

/** One picture per Mechanics question, by question id, each with the other players on its answer
    picture: from its drill step, from PARTY_OF, or else in the rest formation around the boss
    (a card about an order or a time, with no one moment of the drill). */
// TS note: Object.fromEntries builds the same kind of map back from [id, function] pairs.
export const LEARN_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = Object.fromEntries(
  Object.entries(PICTURES).map(([id, fn]) => [id, (s: SlotName): Picture => {
    const f = (fn as (s: SlotName) => Picture)(s), own = PARTY_OF[id];
    const rest = f.split ? {} : Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, restSpot(x, f.boss ?? BOSS, REACH)]));
    return {...f, party:own ? own(s) : f.party ?? rest};
  }]));
