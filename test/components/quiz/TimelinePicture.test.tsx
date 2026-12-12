// TimelinePicture: the fight timeline on a Timeline card, the way the cactbot overlay shows it, on
// the made-up test fight. M11S's own card is in test/data/fights/m11s/components.test.tsx.

import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { TimelinePicture } from "../../../src/components/quiz/TimelinePicture";
import { timelineRowOf } from "../../../src/lib/timelineCard";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

const CARD = TEST_FIGHT.timelineCards[0];
const ROW = timelineRowOf(CARD) ?? -1;
/** The row after the one that just happened, as the correct answer. */
const CORRECT = TEST_FIGHT.timeline[ROW + 1].name;

test("before the answer the coming rows hide their names; after it, they show", () => {
  const { rerender } = render(<TimelinePicture row={ROW} time={CARD.time} answered={false} correctName={CORRECT} />);
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.isAbove(screen.getAllByText("? ? ?").length, 0);
  rerender(<TimelinePicture row={ROW} time={CARD.time} answered correctName={CORRECT} />);
  assert.lengthOf(screen.queryAllByText("? ? ?"), 0);
  assert.isAbove(screen.getAllByText(CORRECT).length, 0);
});
