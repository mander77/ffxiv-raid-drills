// SetupText: a mechanic's setup, every line at once.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { SetupText } from "../../src/components/SetupText";

test("SetupText shows every line at once, with no button to open it", () => {
  render(<SetupText lines={["He jumps.", "He cleaves."]} />);
  assert.isNull(screen.queryByRole("button"));
  const list = screen.getByRole("list");
  assert.equal(list.tagName, "UL", "bulleted");
  assert.deepEqual(
    screen.getAllByRole("listitem").map((li) => li.textContent),
    ["He jumps.", "He cleaves."],
  );
});

test("SetupText numbers the lines when they happen in order", () => {
  render(<SetupText lines={["He jumps.", "He cleaves."]} ordered />);
  assert.equal(screen.getByRole("list").tagName, "OL");
});
