// M11S's own case of the reveal check: test/data/fights/reveal.test.ts runs it on every drill of
// every fight. This shows that a broken M11S drill fails it, with a clear message.

import { expect, test } from "vitest";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import type { Drill } from "../../../../src/types";
import { shownEarly } from "../../../safety";

test("a reveal drawn early as a cue fails, with a clear message", () => {
  const drill = DRILLS.find((d) => d.id === "m-meteor-2");
  if (!drill) throw new Error("missing drill m-meteor-2");
  // The bug this test guards against: the drop's reveal also drawn as its cue.
  const early: Drill = {
    ...drill,
    build: (s, v) => {
      const sc = drill.build(s, v);
      return {
        ...sc,
        steps: sc.steps.map((st, i) => (i === 1 ? { ...st, cue: [...(st.cue ?? []), ...(st.reveal ?? []).slice(0, 1)] } : st)),
      };
    },
  };
  expect(shownEarly(early, "H1", "2222")).toEqual(["m-meteor-2, H1, code 2222, step 2: band shows before the click"]);
});
