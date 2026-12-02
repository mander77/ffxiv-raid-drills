// LearnPicture: a still arena picture for a Learn card.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LEARN_PICTURES } from "../../../src/data/fights/m11s/pictures";
import { render } from "../../render";

/** The first picture with a correct area to show after the answer. */
const FIG = Object.values(LEARN_PICTURES)
  .map((build) => build?.("H1"))
  .find((f) => f?.answer?.length);

test("the correct area shows in green only after the answer", () => {
  if (!FIG) throw new Error("no picture with an answer");
  const { container, rerender } = render(<LearnPicture fig={FIG} answered={false} label="The card" />);
  assert.ok(screen.getByRole("img", { name: "The card" }));
  assert.isNull(container.querySelector(".zone.correct"));
  rerender(<LearnPicture fig={FIG} answered label="The card" />);
  assert.ok(container.querySelector(".zone.correct"));
});
