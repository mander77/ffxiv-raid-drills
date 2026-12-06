import { assert, test } from "vitest";
import { CATEGORIES } from "../../src/data/categories";
import { CATEGORY_BORDER, CATEGORY_FILL, CATEGORY_ICON, CATEGORY_TEXT, categoryNames } from "../../src/lib/categoryStyle";
import type { Category } from "../../src/types";

const ALL = Object.keys(CATEGORIES) as Category[];

test("no two categories share an icon or a colour", () => {
  for (const look of [CATEGORY_ICON, CATEGORY_TEXT, CATEGORY_FILL, CATEGORY_BORDER]) {
    assert.equal(new Set(ALL.map((c) => look[c])).size, ALL.length);
  }
});

test("each colour is a complete class name of its category", () => {
  for (const c of ALL) {
    assert.equal(CATEGORY_TEXT[c], `text-cat-${c}-icon`);
    assert.include(CATEGORY_FILL[c], `bg-cat-${c} `);
    assert.equal(CATEGORY_BORDER[c], `border-cat-${c}`);
  }
});

test("categoryNames joins a row's names, or says it has none", () => {
  assert.equal(categoryNames(["raid", "mech"]), `${CATEGORIES.raid}, ${CATEGORIES.mech}`);
  assert.equal(categoryNames([]), "No category");
});
