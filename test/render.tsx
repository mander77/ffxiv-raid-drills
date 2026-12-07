// Shared set-up for the tests that draw components and pages: a render inside a fight, a router
// with an address probe, the stores and media queries reset or stubbed, a screen matrix for clicks
// on the arena, and a fight clock.
import { act, render as draw, type RenderOptions, type RenderResult, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { vi } from "vitest";
import { App } from "../src/App";
import { CastSquare } from "../src/components/CastSquare";
import type { LucideIcon } from "../src/components/icons";
import { TooltipProvider } from "../src/components/ui/tooltip";
import { FIGHTS } from "../src/data/fights";
import { M11S } from "../src/data/fights/m11s";
import { FightFrameContext, FightFrames } from "../src/hooks/useFightFrame";
import type { FightState } from "../src/lib/fight";
import { FightDataContext } from "../src/lib/fightScope";
import { KINDS } from "../src/lib/kinds";
import { useProgressStore } from "../src/stores/progress";
import { useSlotStore } from "../src/stores/slot";
import type { DrillKind, FightData, SlotName } from "../src/types";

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

/** Draws pages at path, each at its route pattern ("/learn/:card?"), with the address probe and
    the TooltipProvider the app puts around every page, in `fight` (M11S when left out). */
export const openRoute = (path: string, pages: Record<string, ReactNode>, fight?: FightData): RenderResult =>
  renderAt(
    path,
    <Routes>
      {Object.entries(pages).map(([route, page]) => (
        <Route key={route} path={route} element={page} />
      ))}
    </Routes>,
    { wrapper: TooltipProvider, fight },
  );

/** The stores as a new player finds them: your slot (H1 unless you give one), and no progress in
    any fight. */
export function resetStores(slot: SlotName = "H1"): void {
  useSlotStore.setState({ slot });
  for (const { id } of FIGHTS) useProgressStore.getState().reset(id);
}

/** happy-dom has no media queries: window.matchMedia answers `matches(query)`, no match unless
    you give one. Undo it with vi.unstubAllGlobals. */
export function stubMatchMedia(matches: (query: string) => boolean = () => false): void {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: matches(query), addEventListener: () => {}, removeEventListener: () => {} }));
}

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

/** Whether an svg on the page draws Icon: the same shapes, whatever its size, colour or class. An
    icon has no role or name (it is hidden from screen readers), so a test compares what it draws. */
export const drawsIcon = (svg: Element | null | undefined, Icon: LucideIcon): boolean => svg?.innerHTML === iconShape(Icon);

/** What an icon draws: the inside of its svg. */
export function iconShape(Icon: LucideIcon): string {
  const own = draw(<Icon />, { container: document.createElement("div") });
  const shape = own.container.querySelector("svg")?.innerHTML ?? "";
  own.unmount();
  return shape;
}

/** Draws an arena piece inside an svg, as the arena would. Returns the container. */
export const drawInSvg = (piece: ReactNode): HTMLElement =>
  draw(
    <svg aria-label="arena">
      <title>arena</title>
      {piece}
    </svg>,
  ).container;

/** Draws the square of a kind of mechanic, as a list of mechanics shows it, and finds it by its
    name. */
export function kindSquare(kind: DrillKind): HTMLElement {
  draw(<CastSquare mark={{ cats: [], kind }} />);
  return screen.getByTitle(KINDS[kind].name);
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
