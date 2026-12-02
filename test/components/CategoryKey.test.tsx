// CategoryKey: every ability category beside its icon.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CategoryKey } from "../../src/components/CategoryKey";
import { CATEGORIES } from "../../src/data/categories";
import type { Category } from "../../src/types";

const ALL = Object.keys(CATEGORIES) as Category[];

test("the key names every category beside its icon", () => {
  const { container } = render(<CategoryKey />);
  for (const c of ALL) assert.ok(screen.getByText(CATEGORIES[c]), c);
  assert.equal(container.querySelectorAll("svg").length, ALL.length);
});
