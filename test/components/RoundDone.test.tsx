// RoundDone: the end of a round, with your score and Go Again.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { RoundDone } from "../../src/components/RoundDone";

test("it shows the score as a count and a percent, and Go Again starts over", async () => {
  const onAgain = vi.fn();
  render(<RoundDone correct={7} done={9} onAgain={onAgain} />);
  assert.ok(screen.getByText("7 of 9 correct (78%)"));
  await userEvent.setup().click(screen.getByRole("button", { name: "Go Again" }));
  assert.equal(onAgain.mock.calls.length, 1);
});

test("a round with no answers is 0%", () => {
  render(<RoundDone correct={0} done={0} onAgain={() => {}} />);
  assert.ok(screen.getByText("0 of 0 correct (0%)"));
});
