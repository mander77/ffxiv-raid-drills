import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { type ListPlace, PlayLayout } from "../../src/components/PlayLayout";
import { WIDE_QUERY } from "../../src/hooks/useIsWide";
import { stubMatchMedia } from "../render";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A wide screen (lg and up), or a narrow one. */
function screenIs(wide: boolean): void {
  stubMatchMedia((query) => query === WIDE_QUERY && wide);
}

/** The list, saying where it was placed. */
const List = (place: ListPlace) => <p>{place.axis === "y" ? "list down" : "list sideways"}</p>;

function drawLayout(stickyHead: boolean, panel?: string) {
  render(
    <PlayLayout head={<p>The prompt.</p>} stickyHead={stickyHead} panel={panel && <p>{panel}</p>} bar={<p>The bar.</p>} list={List}>
      <svg aria-label="The arena" />
    </PlayLayout>,
  );
}

/** True when `a` comes before `b` on the page. */
const before = (a: string, b: string): boolean =>
  Boolean(screen.getByText(a).compareDocumentPosition(screen.getByText(b)) & Node.DOCUMENT_POSITION_FOLLOWING);

test("a wide screen: the head over the panel on the left, the bar over the list down the right", () => {
  screenIs(true);
  drawLayout(true, "The mechanic.");
  assert.ok(screen.getByLabelText("The arena"));
  assert.isTrue(before("The prompt.", "The mechanic."));
  assert.isTrue(before("The bar.", "list down"));
});

test("a narrow screen: the head over the arena; the bar, the list sideways and the panel under it", () => {
  screenIs(false);
  drawLayout(true, "The mechanic.");
  assert.isTrue(before("The prompt.", "The bar."));
  assert.isTrue(before("The bar.", "list sideways"));
  // The panel's text changes with each step: under the arena, it never moves it.
  assert.isTrue(before("list sideways", "The mechanic."));
});

test("a narrow screen: a head that does not stick sits over the arena alone", () => {
  screenIs(false);
  drawLayout(false, "The mechanic.");
  assert.isTrue(before("The prompt.", "The bar."));
  assert.isTrue(before("The bar.", "The mechanic."));
});

test("with no panel, the head alone sits in the left column", () => {
  screenIs(true);
  drawLayout(true);
  assert.isNull(screen.queryByText("The mechanic."));
  assert.isTrue(before("The prompt.", "The bar."));
});
