// Shared set-up for the tests that draw components and pages: a render inside a fight, a router
// with an address probe, a screen matrix for clicks on the arena, and a fight clock.
import { act, render as draw, type RenderOptions, type RenderResult, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, useLocation } from "react-router";
import { App } from "../src/App";
import { M11S } from "../src/data/fights/m11s";
import type { FightData } from "../src/data/fights/types";
import { FightFrameContext, FightFrames } from "../src/hooks/useFightFrame";
import type { FightState } from "../src/lib/fight";
import { FightDataContext } from "../src/lib/fightScope";

export interface FightRenderOptions extends RenderOptions {
  /** The fight the component draws in: M11S when left out. */
  fight?: FightData;
}

/** Testing Library's render, inside a fight, as FightGate draws every fight page: useFight and the
    arena's sizes read `fight` (M11S when left out). A `wrapper` of the test's own goes inside it. */
export function render(ui: ReactNode, { fight = M11S, wrapper: Inner, ...options }: FightRenderOptions = {}): RenderResult {
  // A component written inline: the wrapper stays around ui on a rerender too.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <FightDataContext value={fight}>{Inner ? <Inner>{children}</Inner> : children}</FightDataContext>
  );
  return draw(ui, { ...options, wrapper });
}

/** Shows the address (path and query), so a test can see where a click went. */
function Where() {
  const at = useLocation();
  return <output data-testid="where">{at.pathname + at.search}</output>;
}

/** Draws ui in a router that starts at path, with the address probe. */
export const renderAt = (path: string, ui: ReactNode, options?: FightRenderOptions): RenderResult =>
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

/** React's renderToStaticMarkup, inside a fight (M11S when left out): the HTML a component draws. */
export const staticMarkup = (ui: ReactNode, fight: FightData = M11S): string =>
  renderToStaticMarkup(<FightDataContext value={fight}>{ui}</FightDataContext>);

/** Draws the whole app at path, and waits until the first draw settles. A fight's pages wait for
    its data (FightGate's `use`), and React asks for an awaited act around a draw that waits. */
export async function renderAppAt(path: string): Promise<RenderResult> {
  let result: RenderResult | undefined;
  await act(async () => {
    result = renderAt(path, <App />);
  });
  if (!result) throw new Error("the app did not draw");
  return result;
}
