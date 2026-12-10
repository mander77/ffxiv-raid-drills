// Shared set-up for the tests that draw components and pages: a render inside a fight, a router
// with an address probe, the stores and media queries reset or stubbed, a screen matrix for clicks
// on the arena, and a fight clock.
import { act, render as draw, type RenderOptions, type RenderResult, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { type InitialEntry, MemoryRouter, Route, Routes, useLocation } from "react-router";
import { vi } from "vitest";
import { CastSquare } from "../src/components/CastSquare";
import type { LucideIcon } from "../src/components/icons";
import { TabLayout } from "../src/components/TabLayout";
import { TooltipProvider } from "../src/components/ui/tooltip";
import { FIGHTS } from "../src/data/fights";
import { FightFrameContext, FightFrames } from "../src/hooks/useFightFrame";
import type { FightState } from "../src/lib/fight";
import { FightDataContext } from "../src/lib/fightScope";
import { KINDS } from "../src/lib/kinds";
import { TABS, type TabPath } from "../src/lib/tabs";
import { useProgressStore } from "../src/stores/progress";
import { useRoleStore } from "../src/stores/role";
import type { DrillKind, FightData, Role } from "../src/types";
import { TEST_FIGHT } from "./fixtures/testFight";

export interface FightRenderOptions extends RenderOptions {
  /** The fight the component draws in: the test fight when left out. */
  fight?: FightData;
}

/** Testing Library's render, inside a fight, as FightGate draws every fight page: useFight and the
    arena's sizes read `fight` (the test fight when left out). A `wrapper` of the test's own goes inside it. */
export function render(ui: ReactNode, { fight = TEST_FIGHT, wrapper: Inner, ...options }: FightRenderOptions = {}): RenderResult {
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

/** Draws ui in a router that starts at path (an address, or an address with the router's state),
    with the address probe. */
export const renderAt = (path: InitialEntry, ui: ReactNode, options?: FightRenderOptions): RenderResult =>
  render(
    <MemoryRouter initialEntries={[path]}>
      {ui}
      <Where />
    </MemoryRouter>,
    options,
  );

/** The address the router is at now, from renderAt's probe. */
export const where = (): string => screen.getByTestId("where").textContent ?? "";

/** Draws pages at path, each at its tab's route (lib/tabs.ts) in the tabs' layout, as App does,
    with the address probe and the TooltipProvider the app puts around every page, in `fight` (the
    test fight when left out). */
export const openRoute = (path: InitialEntry, pages: Partial<Record<TabPath, ReactNode>>, fight?: FightData): RenderResult =>
  renderAt(
    path,
    <Routes>
      <Route element={<TabLayout />}>
        {TABS.map(
          (t) => "route" in t && pages[t.path] !== undefined && <Route key={t.path} path={`/${t.route}`} element={pages[t.path]} />,
        )}
      </Route>
    </Routes>,
    { wrapper: TooltipProvider, fight },
  );

/** The stores as a new player finds them: your role (H1 unless you give one), and no progress in
    any fight, the test fight too. */
export function resetStores(role: Role = "H1"): void {
  useRoleStore.setState({ role });
  for (const { id } of [...FIGHTS, TEST_FIGHT]) useProgressStore.getState().reset(id);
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

/** Draws ui inside a fight clock, in `fight` (the test fight when left out); the test runs a
    frame with the function it returns. */
export function renderOnClock(ui: ReactNode, fight?: FightData): (s: FightState) => void {
  const frames = new FightFrames();
  render(<FightFrameContext value={frames}>{ui}</FightFrameContext>, { fight });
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

/** React's renderToStaticMarkup, inside a fight (the test fight when left out): the HTML a component draws. */
export const staticMarkup = (ui: ReactNode, fight: FightData = TEST_FIGHT): string =>
  renderToStaticMarkup(<FightDataContext value={fight}>{ui}</FightDataContext>);
