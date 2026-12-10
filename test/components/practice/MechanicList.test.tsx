// Practice's list of mechanics (MechanicList): down the box beside the arena, and sideways under it,
// on the made-up test fight. M11S's own list is in test/data/fights/m11s/components.test.tsx.
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, test, vi } from "vitest";
import { MechanicList } from "../../../src/components/practice/MechanicList";
import { drillsFor } from "../../../src/lib/practice";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render, resetStores } from "../../render";

afterEach(() => resetStores());

/** The mechanics in Practice order. */
// The list shows the drills of your role, H1 here: a healer plays no tank drill.
const IN_ORDER = drillsFor(TEST_FIGHT.drills, "H1");

/** Draw the list along `axis`, with the last mechanic on screen. */
function showList(axis: "x" | "y", onPick = vi.fn()): HTMLElement {
  render(
    <MemoryRouter>
      <MechanicList axis={axis} current={IN_ORDER[IN_ORDER.length - 1].id} onPick={onPick} />
    </MemoryRouter>,
  );
  return screen.getByRole("navigation", { name: "Mechanics" });
}

test("a tank sees a tank's own kind in the list, where it differs from the others'", () => {
  resetStores("MT");
  const nav = showList("y");
  const spread = within(nav).getByRole("link", { name: /Test Spread$/ });
  assert.ok(within(spread).getByTitle("Shared Tank Buster"));
  assert.isNull(within(spread).queryByTitle("Spread"));
});

test("a list of one phase has no phase buttons, down the box or sideways", () => {
  for (const axis of ["y", "x"] as const) {
    showList(axis);
    assert.isNull(screen.queryByRole("navigation", { name: "Phases" }));
    cleanup();
  }
});

for (const [axis, along] of [
  ["y", "clientY"],
  ["x", "clientX"],
] as const) {
  test(`the list (${axis}) links every mechanic, in Practice order, and marks the one on screen`, () => {
    const nav = showList(axis);
    const links = within(nav).getAllByRole("link");
    assert.deepEqual(
      links.map((a) => a.getAttribute("href")),
      IN_ORDER.map((d) => `/practice/${d.id}`),
    );
    assert.notInclude(
      links.map((a) => a.getAttribute("href")),
      "/practice/t-buster",
      "a healer has no tank drill",
    );
    for (const d of IN_ORDER) assert.ok(within(nav).getByText(d.title));
    // Each mechanic's square names what you do in it, for a pointer that rests on it.
    assert.ok(within(within(nav).getByRole("link", { name: /Test Spread$/ })).getByTitle("Spread"));
    assert.deepEqual(
      links.filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.getAttribute("href")),
      [`/practice/${IN_ORDER[IN_ORDER.length - 1].id}`],
    );
    // One heading per phase.
    assert.equal(within(nav).getAllByRole("heading").length, new Set(IN_ORDER.map((d) => d.phase)).size);
  });

  test(`the list (${axis}): a click on a mechanic opens it`, () => {
    const onPick = vi.fn();
    const nav = showList(axis, onPick);
    fireEvent.click(within(nav).getByRole("link", { name: new RegExp(`${IN_ORDER[1].title}$`) }));
    assert.deepEqual(onPick.mock.calls, [[IN_ORDER[1].id]]);
  });

  test(`the list (${axis}): a mouse drag scrolls it and opens nothing; a finger is left to the browser`, () => {
    const onPick = vi.fn();
    const nav = showList(axis, onPick);
    const scrolled = vi.spyOn(nav, "scrollTo");
    fireEvent.pointerDown(nav, { pointerId: 1, button: 0, pointerType: "mouse", [along]: 300 });
    fireEvent.pointerMove(nav, { pointerId: 1, pointerType: "mouse", [along]: 200 });
    fireEvent.pointerUp(nav, { pointerId: 1, pointerType: "mouse", [along]: 200 });
    // Dragging up (or left) by 100 pixels scrolls the list on by 100.
    assert.deepEqual<unknown[] | undefined>(scrolled.mock.calls.at(-1), [axis === "y" ? { top: 100 } : { left: 100 }]);
    scrolled.mockClear();
    fireEvent.pointerDown(nav, { pointerId: 2, button: 0, pointerType: "touch", [along]: 300 });
    fireEvent.pointerMove(nav, { pointerId: 2, pointerType: "touch", [along]: 200 });
    assert.equal(scrolled.mock.calls.length, 0);
    assert.equal(onPick.mock.calls.length, 0);
  });
}
