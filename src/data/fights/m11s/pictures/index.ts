// The arena pictures of the Learn cards. Each one shows the setup. Before you lock in an
// answer, you can see each answer drawn on it, correct or incorrect, in one neutral colour, together
// with the boss attack that answer assumes: a spread draws one AoE on each player, a stack one
// shared AoE, clock spots draw protean cones, and so on. So the quiz also asks what the boss
// does, not only where you go. After you answer, the picture shows what the mechanic really
// does and the correct spot in green. Where a Practice drill already draws the same moment, the
// picture is built from that drill, so the two always agree. Each mechanic's pictures are in its
// folder (mechanics/<area>/pictures.ts); others.ts holds those of a mechanic with no folder.

import { SLOT_NAMES } from "../../../../lib/party";
import { restSpot } from "../../../../lib/rest";
import type { Picture, Point, SlotName } from "../../../../types";
import { REACH } from "../attacks";
import { DANCE_PARTY, DANCE_PICTURES } from "../mechanics/dance/pictures";
import { ECLIPTIC_PARTY, ECLIPTIC_PICTURES } from "../mechanics/ecliptic/pictures";
import { METEORAIN_PARTY, METEORAIN_PICTURES } from "../mechanics/meteorain/pictures";
import { BOSS } from "../mechanics/shared";
import { SPLIT_PARTY, SPLIT_PICTURES } from "../mechanics/split/pictures";
import { VOID_PARTY, VOID_PICTURES } from "../mechanics/void/pictures";
import { WALL_PICTURES } from "../mechanics/wall/pictures";
import { WEAPONS_PARTY, WEAPONS_PICTURES } from "../mechanics/weapons/pictures";
import { OTHER_PICTURES } from "./others";

/** One picture per Mechanics question, by question id. The tests check that every question has
    one, and that `options` has one preview for each of its answers, in the question's order. */
// TS note: Partial<Record<string, ...>> says any key may be missing, so a lookup returns
// the function or undefined, and the caller must check before it calls it.
const PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  ...WEAPONS_PICTURES,
  ...VOID_PICTURES,
  ...DANCE_PICTURES,
  ...OTHER_PICTURES,
  ...WALL_PICTURES,
  ...METEORAIN_PICTURES,
  ...SPLIT_PICTURES,
  ...ECLIPTIC_PICTURES,
};

/* Where the other players stand on each answer picture, for the pictures that do not get it from
   their drill step (fromDrill). */
const PARTY_OF: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  ...WEAPONS_PARTY,
  ...VOID_PARTY,
  ...DANCE_PARTY,
  ...METEORAIN_PARTY,
  ...SPLIT_PARTY,
  ...ECLIPTIC_PARTY,
};

/** One picture per Mechanics question, by question id, each with the other players on its answer
    picture: from its drill step, from PARTY_OF, or else in the rest formation around the boss
    (a card about an order or a time, with no one moment of the drill). */
// TS note: Object.fromEntries builds the same kind of map back from [id, function] pairs.
export const LEARN_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = Object.fromEntries(
  Object.entries(PICTURES).flatMap(([id, fn]) => {
    if (!fn) return [];
    const withParty = (s: SlotName): Picture => {
      const f = fn(s),
        own = PARTY_OF[id];
      const rest = f.split ? {} : Object.fromEntries(SLOT_NAMES.filter((x) => x !== s).map((x) => [x, restSpot(x, f.boss ?? BOSS, REACH)]));
      return { ...f, party: own ? own(s) : (f.party ?? rest) };
    };
    return [[id, withParty]];
  }),
);
