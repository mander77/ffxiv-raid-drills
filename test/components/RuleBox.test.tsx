// RuleBox: the rule under its heading.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { RuleBox } from "../../src/components/RuleBox";

test("RuleBox shows the rule under its heading, one list item per line", () => {
  render(<RuleBox rule={["Stand <south>.", "Then go west."]} />);
  assert.ok(screen.getByRole("note"), "a note: the prompt bar is the screen's one live region");
  assert.ok(screen.getByText("Rule"));
  assert.ok(screen.getByText("Stand <south>."), "text, not HTML");
  const lines = screen.getAllByRole("listitem").map((li) => li.textContent);
  assert.deepEqual(lines, ["Stand <south>.", "Then go west."]);
});
