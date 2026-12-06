// TimelinePicture: the fight timeline on a Timeline card, the way the cactbot overlay shows it.

import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { TimelinePicture } from "../../../src/components/quiz/TimelinePicture";
import { TIMELINE_CARDS } from "../../../src/data/fights/m11s/cards";
import { inFightOrder } from "../../../src/lib/practice";
import { timelineRowOf } from "../../../src/lib/timelineCard";
import { render } from "../../render";

const CARD = [...TIMELINE_CARDS].sort(inFightOrder)[0];
const ROW = timelineRowOf(CARD) ?? -1;
const CORRECT = CARD.build("H1").options.find((o) => o.correct)?.t ?? "";

test("before the answer the coming rows hide their names; after it, they show", () => {
  const { rerender } = render(<TimelinePicture row={ROW} time={CARD.time} answered={false} correctName={CORRECT} />);
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.isAbove(screen.getAllByText("? ? ?").length, 0);
  rerender(<TimelinePicture row={ROW} time={CARD.time} answered correctName={CORRECT} />);
  assert.lengthOf(screen.queryAllByText("? ? ?"), 0);
  assert.isAbove(screen.getAllByText(CORRECT.replace(/ again$/, "")).length, 0);
});
