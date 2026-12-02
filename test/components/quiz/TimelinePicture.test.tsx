// TimelinePicture: the fight timeline on a Timeline card, the way the cactbot overlay shows it.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { TimelinePicture, timelineRowOf } from "../../../src/components/quiz/TimelinePicture";
import { TIMELINE_CARDS } from "../../../src/data/fights/m11s/cards";
import { render } from "../../render";

const CARD = [...TIMELINE_CARDS].sort((a, b) => a.order - b.order)[0];
const ROW = timelineRowOf(CARD) ?? -1;
const CORRECT = CARD.build("H1").options.find((o) => o.correct)?.t ?? "";

test("a Timeline card's id names its row; any other card has none", () => {
  assert.isAtLeast(ROW, 0);
  assert.isNull(timelineRowOf({ ...CARD, id: "k-sword" }));
});

test("before the answer the coming rows hide their names; after it, they show", () => {
  const { rerender } = render(<TimelinePicture row={ROW} time={CARD.time} answered={false} correctName={CORRECT} />);
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.isAbove(screen.getAllByText("? ? ?").length, 0);
  rerender(<TimelinePicture row={ROW} time={CARD.time} answered correctName={CORRECT} />);
  assert.lengthOf(screen.queryAllByText("? ? ?"), 0);
  assert.isAbove(screen.getAllByText(CORRECT.replace(/ again$/, "")).length, 0);
});
