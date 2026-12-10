import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { ArenaFrame } from "../../../src/components/arena/ArenaFrame";
import { ARENA_ASPECT } from "../../../src/lib/arenaView";

afterEach(() => {
  vi.restoreAllMocks();
});

/** The frame around the arena: it holds the picture grid, which holds the arena's box. */
const frameOf = (arena: HTMLElement): HTMLElement => arena.parentElement?.parentElement?.parentElement as HTMLElement;

/** A frame that starts `top` pixels down a screen `screen` pixels tall. */
function frameAt(top: number, screenHeight: number, below = 0): HTMLElement {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, top, 100, 100));
  Object.defineProperty(window, "innerHeight", { configurable: true, value: screenHeight });
  render(
    <ArenaFrame below={below}>
      <p>arena</p>
    </ArenaFrame>,
  );
  return frameOf(screen.getByText("arena"));
}

test("the arena is as tall as the room down to the bottom of the screen", () => {
  // 800 - 200 - 24 (the margin) = 576 tall.
  assert.equal(frameAt(200, 800).style.maxWidth, `${576 * ARENA_ASPECT}px`);
});

test("room kept for what comes under it makes the arena smaller", () => {
  assert.equal(frameAt(200, 800, 48).style.maxWidth, `${528 * ARENA_ASPECT}px`);
});

test("it never gets larger than 720 or smaller than 360 pixels", () => {
  assert.equal(frameAt(0, 2000).style.maxWidth, "720px");
  cleanup();
  assert.equal(frameAt(600, 700).style.maxWidth, "360px");
});

// happy-dom drops a margin-top or a height in container units (cqw), so the column's top and its
// fixed height are checked in the browser (e2e/layout.spec.ts: Learn's two kinds of card line up).
/** The floor's height: 100 of the picture's 108 units across, in container units. */
const FLOOR_HEIGHT = `${(100 / 108) * 100}cqw`;

test("a column beside the arena sits against the floor's right edge", () => {
  render(
    <ArenaFrame beside={<p>controls</p>}>
      <p>arena</p>
    </ArenaFrame>,
  );
  const column = screen.getByText("controls").parentElement as HTMLElement;
  // The floor ends at 104 of the picture's 108 units across.
  assert.equal(column.style.marginLeft, `calc(${(104 / 108) * 100}% + 0.5rem)`);
  assert.notInclude(column.getAttribute("style"), "min-height");
});

test("a column before the arena sits against the floor's left edge", () => {
  render(
    <ArenaFrame before={<p>mechanic</p>}>
      <p>arena</p>
    </ArenaFrame>,
  );
  const column = screen.getByText("mechanic").parentElement as HTMLElement;
  // The floor starts at 4 of the picture's 108 units across: 104 units from the frame's right.
  assert.equal(column.style.marginRight, `calc(${(104 / 108) * 100}% + 0.5rem)`);
});

test("growing side columns are only never shorter than the floor, so they grow with what they hold", () => {
  render(
    <ArenaFrame growSides before={<p>answers</p>}>
      <p>arena</p>
    </ArenaFrame>,
  );
  const style = (screen.getByText("answers").parentElement as HTMLElement).getAttribute("style");
  assert.include(style, `min-height: ${FLOOR_HEIGHT}`);
  assert.notMatch(style ?? "", /(^|[^-])height:/);
});

test("what sits under the arena lines up with the floor's sides", () => {
  render(
    <ArenaFrame under={<p>play bar</p>}>
      <p>arena</p>
    </ArenaFrame>,
  );
  const under = screen.getByText("play bar").parentElement as HTMLElement;
  assert.equal(under.style.marginInline, `${(4 / 108) * 100}%`);
});

test("a filling arena keeps its full size, however short the screen", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 600, 100, 100));
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 700 });
  render(
    <ArenaFrame fill over={<p>mechanic</p>}>
      <p>arena</p>
    </ArenaFrame>,
  );
  const frame = frameOf(screen.getByText("arena"));
  assert.equal(frame.style.maxWidth, "720px");
  // What sits over it lines up with the floor's sides.
  assert.equal((screen.getByText("mechanic").parentElement as HTMLElement).style.marginInline, `${(4 / 108) * 100}%`);
});
