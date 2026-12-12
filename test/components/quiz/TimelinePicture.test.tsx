// TimelinePicture: the fight timeline on a Timeline card, the way the cactbot overlay shows it,
// on every fight's first timeline card.

import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { TimelinePicture } from "../../../src/components/quiz/TimelinePicture";
import { inFightOrder } from "../../../src/lib/practice";
import { timelineRowOf } from "../../../src/lib/timelineCard";
import { ENGINE_FIGHTS } from "../../fights";
import { render } from "../../render";

test.each(ENGINE_FIGHTS)("$id: before the answer the coming rows hide their names; after it, they show", (fight) => {
  const card = [...fight.timelineCards].sort(inFightOrder)[0];
  const row = timelineRowOf(card) ?? -1;
  const correct = card.build("H1").options.find((o) => o.correct)?.text ?? "";
  const { rerender } = render(<TimelinePicture row={row} time={card.time} answered={false} correctName={correct} />, { fight });
  assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
  assert.isAbove(screen.getAllByText("? ? ?").length, 0);
  rerender(<TimelinePicture row={row} time={card.time} answered correctName={correct} />);
  assert.lengthOf(screen.queryAllByText("? ? ?"), 0);
  // A card's answer may name a mechanic that comes back ("... again"); the row shows its name.
  assert.isAbove(screen.getAllByText(correct.replace(/ again$/, "")).length, 0);
});
