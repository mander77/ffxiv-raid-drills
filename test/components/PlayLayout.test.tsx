import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { type ListPlace, PlayLayout } from "../../src/components/PlayLayout";
import { WIDE_QUERY } from "../../src/hooks/useIsWide";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A wide screen (lg and up), or a narrow one. */
function screenIs(wide: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === WIDE_QUERY && wide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** The list, saying where it was placed. */
const List = (place: ListPlace) => <p>{place.axis === "y" ? `list down, ${place.className}` : "list sideways"}</p>;

function drawLayout(stickyHead: boolean, panel?: string) {
  render(
    <PlayLayout head={<p>The prompt.</p>} stickyHead={stickyHead} panel={panel && <p>{panel}</p>} bar={<p>The bar.</p>} list={List}>
      <svg aria-label="The arena" />
    </PlayLayout>,
  );
}

/** True when the text sits in a box that sticks to the top of a narrow screen. */
function sticks(text: string): boolean {
  for (let el: HTMLElement | null = screen.getByText(text); el; el = el.parentElement)
    if (el.className.includes("max-lg:sticky")) return true;
  return false;
}

/** True when `a` comes before `b` on the page. */
const before = (a: string, b: string): boolean =>
  Boolean(screen.getByText(a).compareDocumentPosition(screen.getByText(b)) & Node.DOCUMENT_POSITION_FOLLOWING);

test("a wide screen: the head over the panel on the left, the bar over the list down the right", () => {
  screenIs(true);
  drawLayout(true, "The mechanic.");
  assert.ok(screen.getByLabelText("The arena"));
  assert.isTrue(before("The prompt.", "The mechanic."));
  assert.isTrue(before("The bar.", "list down, flex-1"));
  // The head stays in its column: nothing sticks to the top of a wide screen.
  assert.isFalse(sticks("The prompt."));
});

test("a narrow screen: a sticky head and the panel over the arena, the bar and the list sideways under it", () => {
  screenIs(false);
  drawLayout(true, "The mechanic.");
  assert.isTrue(sticks("The prompt."));
  assert.isTrue(before("The prompt.", "The mechanic."));
  assert.isTrue(before("The mechanic.", "The bar."));
  assert.isTrue(before("The bar.", "list sideways"));
});

test("a narrow screen: a head that does not stick sits over the arena with the panel", () => {
  screenIs(false);
  drawLayout(false, "The mechanic.");
  assert.isFalse(sticks("The prompt."));
  assert.isTrue(before("The prompt.", "The mechanic."));
});

test("with no panel, the head alone sits in the left column", () => {
  screenIs(true);
  drawLayout(true);
  assert.isNull(screen.queryByText("The mechanic."));
  assert.isTrue(before("The prompt.", "The bar."));
});
