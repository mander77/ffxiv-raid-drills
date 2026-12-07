// LastAnswer: how your last answer went, and the correct move.
import { cleanup, render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { LastAnswer } from "../../src/components/LastAnswer";

test("LastAnswer says Correct or Not there, with the correct move as a list", () => {
  render(<LastAnswer correct={true} answer={["North.", "Stack on H1."]} />);
  assert.ok(screen.getByText("Correct"));
  assert.ok(screen.getByRole("note"), "a note: the prompt bar says how the answer went, as a live region");
  assert.deepEqual(
    screen.getAllByRole("listitem").map((li) => li.textContent),
    ["North.", "Stack on H1."],
  );
  cleanup();
  render(<LastAnswer correct={false} answer={["North."]} />);
  assert.ok(screen.getByText("Not there"));
  cleanup();
  render(<LastAnswer correct={false} answer={["North."]} why="OT's Fire Breath hits you there." />);
  assert.ok(screen.getByText("OT's Fire Breath hits you there."), "says what hit you");
  cleanup();
  render(<LastAnswer correct={true} answer={["North."]} why="Not shown." />);
  assert.isNull(screen.queryByText("Not shown."), "only after an incorrect answer");
});
