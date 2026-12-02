// Tally: the counts of a round's answers.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { Tally } from "../../src/components/Tally";

test("Tally shows each count under its name", () => {
  render(<Tally correct={9} incorrect={2} missed={1} missedLabel="Froze" />);
  const count = (name: string): string | null | undefined => screen.getByText(name).nextElementSibling?.textContent;
  assert.equal(count("Correct"), "9");
  assert.equal(count("Incorrect"), "2");
  assert.equal(count("Froze"), "1");
});
