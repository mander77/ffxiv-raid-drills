// Meteorain: each role that baits the meteors is asked where to go for the markers, with time to
// see the step and walk in under the boss.
import { assert, test } from "vitest";
import { CHOICE_ROWS } from "../../../../src/data/fights/m11s/fight";
import { askTime } from "../../../../src/lib/fight";
import { choicesText } from "../../../../src/lib/pressure";
import type { SlotName } from "../../../../src/types";
import { buildFight } from "../../../m11s";
import { FEW_FIGHT_CASES } from "../../../m11sCodes";

/** The least time, in seconds, between asking a bait step and its markers: the test's choice, under
    the healers' 1.8 seconds (Cosmic Kiss to "--Meteor Markers 2--"). */
const MIN_ASKED = 1.5;

/** Who baits which set: its segment, where the bait is the first step. */
const BAITERS: readonly [SlotName, string][] = [
  ["M1", "Meteorain: First Set"],
  ["M2", "Meteorain: First Set"],
  ["H1", "Meteorain: Second Set"],
  ["H2", "Meteorain: Second Set"],
  ["R1", "Meteorain: Third Set"],
  ["R2", "Meteorain: Third Set"],
];

test.each(BAITERS)("%s is asked where to bait in %s in time, in every fight", (slot, title) => {
  for (const { code, choices } of FEW_FIGHT_CASES) {
    const f = buildFight(slot, code, choices),
      what = `${slot}, code ${code} ${choicesText(CHOICE_ROWS, choices) || "random"}`;
    const seg = f.segs.find((x) => x.title === title);
    if (!seg) throw new Error(`${what}: no ${title}`);
    const asked = askTime(f, seg, 0);
    assert.isAtLeast(seg.due[0] - asked, MIN_ASKED, `${what}: asked at ${asked}, due at ${seg.due[0]}`);
  }
});
