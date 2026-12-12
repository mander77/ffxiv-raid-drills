// Helpers for the tests of the arena pictures, which loop over every fight (ENGINE_FIGHTS): the
// shapes a piece draws, the Arena Split's framings, and an arena on a fight clock.
import { act } from "@testing-library/react";
import { Arena, type ArenaProps } from "../src/components/arena/Arena";
import { Shape } from "../src/components/arena/Shape";
import { FightFrameContext, FightFrames } from "../src/hooks/useFightFrame";
import type { FightState } from "../src/lib/fight";
import { dist } from "../src/lib/geometry";
import { SplitEase } from "../src/lib/splitFraming";
import type { FightData, Overlay, Point } from "../src/types";
import { render } from "./render";

/** One piece, drawn on its own in a fight. */
export const drawnPiece = (o: Overlay, fight: FightData): HTMLElement =>
  render(
    <svg role="img" aria-label="piece">
      <Shape overlay={o} />
    </svg>,
    { fight },
  ).container;

/** The polygons a piece draws in a fight, each as its list of corners. */
export function polygonsOf(o: Overlay, fight: FightData): Point[][] {
  return [...drawnPiece(o, fight).querySelectorAll("polygon")].map((p) =>
    (p.getAttribute("points") ?? "").split(" ").map((xy): Point => {
      const [x, y] = xy.split(",").map(Number);
      return [x, y];
    }),
  );
}

/** How close the edge from a to b comes to c. */
export function edgeDist(a: Point, b: Point, c: Point): number {
  const v: Point = [b[0] - a[0], b[1] - a[1]],
    len2 = v[0] * v[0] + v[1] * v[1];
  const k = Math.max(0, Math.min(1, ((c[0] - a[0]) * v[0] + (c[1] - a[1]) * v[1]) / len2));
  return dist([a[0] + v[0] * k, a[1] + v[1] * k], c);
}

/** The polygon's edges, each as its two corners. */
export const edgesOf = (poly: readonly Point[]): [Point, Point][] => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);

/** Whether p is inside the polygon (even-odd rule). */
export const insidePolygon = (p: Point, poly: readonly Point[]): boolean =>
  edgesOf(poly).reduce(
    (odd, [a, b]) => (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !odd : odd),
    false,
  );

/** True when a rock of radius r hides p from an attack sent out from `from`: the straight line
    from `from` to p passes through the rock. */
export function behindRock(from: Point, rock: Point, r: number, p: Point): boolean {
  const v: Point = [p[0] - from[0], p[1] - from[1]],
    len2 = v[0] * v[0] + v[1] * v[1];
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((rock[0] - from[0]) * v[0] + (rock[1] - from[1]) * v[1]) / len2));
  return dist([from[0] + v[0] * k, from[1] + v[1] * k], rock) < r;
}

/** The CSS transform of an arena's floor and pieces. */
export const transformOf = (container: HTMLElement): string =>
  (container.querySelector("rect.floor")?.parentElement as HTMLElement | null)?.style.transform ?? "";

/** The floor's group of the arena in `container`. */
export const worldOf = (container: HTMLElement): HTMLElement | null =>
  (container.querySelector("rect.floor")?.parentElement as HTMLElement | null) ?? null;

/** The x the floor's group is moved by, in arena units. */
export const shiftOf = (container: HTMLElement): number =>
  Number(/translate\(([-\d.]+)px/.exec(worldOf(container)?.style.transform ?? "")?.[1] ?? 0);

/** Draws an arena of a fight on a fight clock; returns its container, a frame at fight time t, and
    a redraw with new props. */
export function arenaOnClock(fight: FightData, props: Partial<ArenaProps>, ease = new SplitEase()) {
  const frames = new FightFrames();
  const ui = (p: Partial<ArenaProps>) => (
    <FightFrameContext value={frames}>
      <Arena label="x" layers={{}} ease={ease} {...p} />
    </FightFrameContext>
  );
  const { container, rerender, unmount } = render(ui(props), { fight });
  const frame = (t: number) =>
    act(() => {
      frames.run({ time: t } as FightState);
    });
  return { container, frame, redraw: (p: Partial<ArenaProps>) => rerender(ui(p)), unmount };
}
