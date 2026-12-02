// Shared set-up for the tests that draw pages: a router with an address probe, a screen matrix
// for clicks on the arena, and a fight clock.
import { act, type RenderOptions, type RenderResult, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { FightFrameContext, FightFrames } from "../src/hooks/useFightFrame";
import type { FightState } from "../src/lib/fight";

/** Shows the address (path and query), so a test can see where a click went. */
function Where() {
  const at = useLocation();
  return <output data-testid="where">{at.pathname + at.search}</output>;
}

/** Draws ui in a router that starts at path, with the address probe. */
export const renderAt = (path: string, ui: ReactNode, options?: RenderOptions): RenderResult =>
  render(
    <MemoryRouter initialEntries={[path]}>
      {ui}
      <Where />
    </MemoryRouter>,
    options,
  );

/** The address the router is at now, from renderAt's probe. */
export const where = (): string => screen.getByTestId("where").textContent ?? "";

/** happy-dom does no layout. A one-to-one screen matrix makes a click at (x, y) in the page the
    spot (x, y) on the arena. Call it in beforeAll. */
export function stubScreenMatrix(): void {
  Object.defineProperty(SVGSVGElement.prototype, "getScreenCTM", { configurable: true, value: () => new DOMMatrix() });
}

/** Draws ui inside a fight clock; the test runs a frame with the function it returns. */
export function renderOnClock(ui: ReactNode): (s: FightState) => void {
  const frames = new FightFrames();
  render(<FightFrameContext value={frames}>{ui}</FightFrameContext>);
  return (s: FightState) =>
    act(() => {
      frames.run(s);
    });
}
