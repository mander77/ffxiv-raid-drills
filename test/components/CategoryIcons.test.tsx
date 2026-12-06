// The icons of the ability categories: each category has its own icon, so no place tells them
// apart by colour alone.
import { render } from "@testing-library/react";
import { assert, test } from "vitest";
import { CategoryIcons } from "../../src/components/CategoryIcons";
import { CATEGORIES } from "../../src/data/categories";
import { CATEGORY_ICON } from "../../src/lib/categoryStyle";
import type { Category } from "../../src/types";
import { drawsIcon } from "../render";

const ALL = Object.keys(CATEGORIES) as Category[];

/** What each icon in a container draws: what tells two icons apart. */
const shapes = (container: HTMLElement): string[] => [...container.querySelectorAll("svg")].map((svg) => svg.innerHTML);

test("every category draws its own icon", () => {
  const { container } = render(<CategoryIcons cats={ALL} />);
  assert.equal(new Set(shapes(container)).size, ALL.length);
});

test("a row with two categories shows both icons, in order", () => {
  const { container } = render(<CategoryIcons cats={["tank", "dodge"]} />);
  const [first, second] = container.querySelectorAll("svg");
  assert.isTrue(drawsIcon(first, CATEGORY_ICON.tank));
  assert.isTrue(drawsIcon(second, CATEGORY_ICON.dodge));
});

test("a row with no category shows no icon", () => {
  const { container } = render(<CategoryIcons cats={[]} />);
  assert.equal(container.querySelector("svg"), null);
});
