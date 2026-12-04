// Meteorain: each role that baits the meteors is asked where to go for the markers, with time to
// see the step and walk in under the boss.
import { assert, test } from "vitest";
import { askAt } from "../../../../src/lib/fight";
import type { SlotName } from "../../../../src/types";
import { buildFight } from "../../../m11s";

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

test.each(BAITERS)("%s is asked where to bait in %s in time", (slot, title) => {
  const f = buildFight(slot);
  const seg = f.segs.find((x) => x.title === title);
  assert.exists(seg, `${slot} has ${title}`);
  if (!seg) return;
  const asked = askAt(f, seg, 0);
  assert.isAtLeast(seg.due[0] - asked, MIN_ASKED, `${slot}: asked at ${asked}, due at ${seg.due[0]}`);
});
