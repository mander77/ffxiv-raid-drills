// The arena: its layers, its pieces, and how the Arena Split frames it, on the made-up test fight.
// M11S's own split framings are in test/data/fights/m11s/arenaPictures.test.tsx.
import { act, screen } from "@testing-library/react";
import { assert, describe, test, vi } from "vitest";
import { Arena, type ArenaProps } from "../../../src/components/arena/Arena";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { Pieces } from "../../../src/components/arena/Pieces";
import { FightFrameContext, FightFrames } from "../../../src/hooks/useFightFrame";
import type { FightState } from "../../../src/lib/fight";
import { stepZone } from "../../../src/lib/geometry";
import { LAYERS, pieceLayers } from "../../../src/lib/layers";
import { buildPattern } from "../../../src/lib/practice";
import { practiceDrill } from "../../../src/lib/reference";
import { framingTransform, SPLIT_EASE, SplitEase, type SplitView, splitFramingOf } from "../../../src/lib/splitFraming";
import type { Overlay, Picture, StepResult, ZoneShape } from "../../../src/types";
import { CODES } from "../../codes";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

/** Each layer of `os`, drawn. */
const layersOf = (os: readonly Overlay[]) =>
  Object.fromEntries(Object.entries(pieceLayers(os)).map(([l, list]) => [l, <Pieces key={l} pieces={list} />]));

test("an arena is a labelled picture with its layers in order, your own marks on top", () => {
  render(<Arena label="Sword example" layers={{}} />);
  const svg = screen.getByRole("img", { name: "Sword example" });
  const order = [...svg.querySelectorAll("[data-layer]")].map((g) => g.getAttribute("data-layer"));
  assert.deepEqual(order, [...LAYERS]);
  assert.equal(order.at(-1), "me");
  assert.equal(svg.querySelectorAll(".wm").length, 8, "the eight waymarks");
});

test("two arenas on one page never share a clip or a pattern", () => {
  render(
    <>
      <Arena label="a" layers={{}} />
      <Arena label="b" layers={{}} />
    </>,
  );
  const ids = [...document.querySelectorAll("clipPath, pattern")].map((e) => e.id);
  assert.equal(new Set(ids).size, 4);
});

test("pieces go to their layers: attacks on the ground, weapons over the waymarks, tags to labels, player marks to marks", () => {
  const os: Overlay[] = [
    { t: "sword", x: 30, y: 30 },
    { t: "aoe", x: 50, y: 50, r: 10 },
    { t: "tag", x: 20, y: 20, text: "SWORD" },
    { t: "mark", x: 40, y: 40, label: "H1", jobType: "H" },
  ];
  render(<Arena label="x" layers={layersOf(os)} />);
  const layer = (l: string): Element | null => document.querySelector(`[data-layer="${l}"]`);
  assert.deepEqual(
    [...(layer("ground")?.children ?? [])].map((e) => e.getAttribute("class")),
    ["aoe"],
  );
  assert.deepEqual(
    [...(layer("weapons")?.children ?? [])].map((e) => e.getAttribute("class")),
    ["wpn sword"],
  );
  assert.equal(layer("labels")?.textContent, "SWORD");
  assert.equal(layer("marks")?.textContent, "H1");
});

test("a tether runs all the way to its portal outside the wall: its layer is not clipped, the floor's are", () => {
  const os: Overlay[] = [
    { t: "portal", x: -5, y: 20, vert: false },
    { t: "tether", x: -5, y: 20, x2: 30, y2: 50 },
  ];
  render(<Arena label="x" layers={layersOf(os)} />);
  const layer = (l: string): Element | null => document.querySelector(`[data-layer="${l}"]`);
  assert.ok(layer("tethers")?.querySelector(".tether"), "the tether is in its own layer");
  assert.isNull(layer("tethers")?.getAttribute("clip-path"), "not cut at the wall");
  for (const l of ["ground", "drops", "zones"]) assert.ok(layer(l)?.getAttribute("clip-path"), `${l} stays clipped`);
  assert.ok(layer("labels")?.querySelector(".portal"), "the portal");
});

test("an aim is an arrow on the ground, drawn over the cone it points along", () => {
  const os: Overlay[] = [
    { t: "aim", x: 20, y: 50, x2: 4, y2: 34 },
    {
      t: "poly",
      pts: [
        [20, 50],
        [0, 0],
        [0, 100],
      ],
    },
  ];
  render(<Arena label="x" layers={layersOf(os)} />);
  const ground = document.querySelector('[data-layer="ground"]');
  assert.deepEqual(
    [...(ground?.children ?? [])].map((e) => e.getAttribute("class")),
    ["aoe", "aim"],
  );
  const aim = ground?.querySelector(".aim");
  assert.deepEqual(
    [...(aim?.children ?? [])].map((e) => e.getAttribute("class")),
    ["halo", "shaft", "head"],
    "a light outline under the arrow",
  );
  assert.match(aim?.querySelector(".shaft")?.getAttribute("d") ?? "", /^M20,50 /, "the shaft starts at the source");
  assert.match(aim?.querySelector(".head")?.getAttribute("d") ?? "", /^M4,34 /, "the head ends at the tip");
});

test("a line stack has arrows from both edges pointing in at its middle line; a line to dodge has none", () => {
  const stack: Overlay = { t: "band", x: 0, y: 50, x2: 60, y2: 50, w: 15, stack: true };
  const dodge: Overlay = { t: "band", x: 0, y: 20, x2: 60, y2: 20, w: 15 };
  render(<Arena label="x" layers={layersOf([stack, dodge])} />);
  const ground = document.querySelector('[data-layer="ground"]');
  assert.equal(ground?.querySelectorAll(".aoeband").length, 2, "both are lines");
  const lineStack = screen.getByLabelText("Line stack");
  const arrows = [...lineStack.querySelectorAll(".stackarrows line")];
  assert.equal(arrows.length, 8, "a pair every 15 units along its 60");
  for (const a of arrows) {
    const [y1, y2] = [Number(a.getAttribute("y1")), Number(a.getAttribute("y2"))];
    assert.isBelow(Math.abs(y2 - 50), Math.abs(y1 - 50), "it points in at the middle line");
    assert.isBelow(Math.abs(y1 - 50), 7.5, "it starts inside the line");
  }
  assert.equal(document.querySelectorAll(".stackarrows").length, 1, "only the line stack has arrows");
});

// The Arena Split frames your platform at the square arena's size (smaller while portals past its
// north or south wall show), or shows the whole split when your spots are on both platforms.
describe("the Arena Split", () => {
  const split = TEST_FIGHT.arena.split;
  if (!split) throw new Error("the test fight has no split arena");
  /** The CSS transform of a framing of the test fight's split arena. */
  const framed = (view: SplitView, pastEnds = 0): string => framingTransform(splitFramingOf(split, view, pastEnds));
  const WEST = framed("west");
  const EAST = framed("east");
  const WHOLE = framed("whole");

  /** The CSS transform of an arena's floor and pieces. */
  const transformOf = (container: HTMLElement): string =>
    (container.querySelector("rect.floor")?.parentElement as HTMLElement | null)?.style.transform ?? "";

  /** A split Learn picture: H1's mark on the west platform, and the answer areas given. */
  const splitPicture = (answer: ZoneShape[], more: Overlay[] = []): Picture => ({
    split: true,
    overlays: [{ t: "mark", x: 25, y: 60, label: "H1", jobType: "H" }, ...more],
    answer,
  });
  const WEST_SPOT: ZoneShape = { c: [18, 70], r: 5 };

  test("Practice frames the platform you stand on, and shows both when your answer is on the other", () => {
    const drill = practiceDrill(TEST_FIGHT, "t-split");
    // H1 starts on the west platform, and clicks past the east one, further than a framed west
    // platform shows.
    const { scene, quarterTurns } = buildPattern(drill, "H1", CODES[0]);
    const asked = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
    assert.equal(transformOf(asked.container), WEST, "asked on your platform");
    asked.unmount();
    const z = stepZone(scene.steps[0], []);
    if (!z) throw new Error("no zone");
    const results: StepResult[] = [{ spot: [98, 50], correct: false, zone: z, drop: null }];
    const across = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
    assert.equal(transformOf(across.container), WHOLE, "your click and the correct area");
  });

  test("the full fight frames the platform it is given", () => {
    const { scene, quarterTurns } = buildPattern(practiceDrill(TEST_FIGHT, "t-split"), "H1", CODES[0]);
    const { container } = render(
      <LiveArena
        scene={scene}
        quarterTurns={quarterTurns}
        results={[]}
        showLast={false}
        hint={false}
        clock={{ boss: null, runner: null, splitView: "east" }}
      />,
    );
    assert.equal(transformOf(container), EAST);
  });

  test("a Learn picture frames your platform, and only with your role", () => {
    const fig = splitPicture([WEST_SPOT]);
    const mine = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
    assert.equal(transformOf(mine.container), WEST);
    mine.unmount();
    const any = render(<LearnPicture fig={fig} answered label="x" />);
    assert.equal(transformOf(any.container), WHOLE);
  });

  test("portals past the north or south wall zoom a framed platform out, so they show", () => {
    const fig = splitPicture([WEST_SPOT], [{ t: "portal", x: 25, y: 110, vert: false }]);
    const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
    assert.equal(transformOf(container), framed("west", 10));
    assert.notEqual(framed("west", 10), WEST, "drawn smaller");
  });

  test("a split arena is clipped to the floor's width, so nothing draws under what sits beside it", () => {
    const { container } = render(<LearnPicture fig={splitPicture([WEST_SPOT])} answered you="H1" label="x" />);
    const world = container.querySelector("rect.floor")?.parentElement;
    const clip = world?.parentElement?.getAttribute("clip-path")?.match(/^url\(#(.+)\)$/)?.[1];
    const box = [...container.querySelectorAll("clipPath")].find((c) => c.id === clip)?.querySelector("rect");
    assert.deepEqual([box?.getAttribute("x"), box?.getAttribute("width")], ["0", "100"]);
  });

  test("an answer with an area on each platform shows the whole split, so no area is cut", () => {
    // Each at the outer edge of its platform.
    const fig = splitPicture([
      { c: [12, 50], r: 6 },
      { c: [88, 50], r: 6 },
    ]);
    const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
    assert.equal(transformOf(container), WHOLE);
  });

  test("a square arena has no split transform", () => {
    const fig = TEST_FIGHT.pictures["t-learn"]?.("H1");
    if (!fig) throw new Error("no t-learn");
    const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
    assert.equal(transformOf(container), "");
  });

  /** The floor's group of the arena in `container`. */
  const worldOf = (container: HTMLElement): HTMLElement | null =>
    (container.querySelector("rect.floor")?.parentElement as HTMLElement | null) ?? null;

  test("off the fight clock, the arena keeps its floor's group when it splits, so it slides there", () => {
    const { container, rerender } = render(<Arena label="x" layers={{}} />);
    const square = worldOf(container);
    assert.equal(square?.style.transform, "", "the square arena is not moved");
    rerender(<Arena label="x" layers={{}} split view="west" />);
    assert.equal(worldOf(container), square, "the same group");
    assert.equal(square?.style.transform, WEST);
    assert.include(square?.getAttribute("class") ?? "", "motion-safe:transition-transform");
  });

  describe("on the fight clock", () => {
    /** Draws an arena on a fight clock; returns its container, a frame at fight time t, and a
        redraw with new props. */
    function onClock(props: Partial<ArenaProps>, ease = new SplitEase()) {
      const frames = new FightFrames();
      const ui = (p: Partial<ArenaProps>) => (
        <FightFrameContext value={frames}>
          <Arena label="x" layers={{}} ease={ease} {...p} />
        </FightFrameContext>
      );
      const { container, rerender, unmount } = render(ui(props));
      const frame = (t: number) =>
        act(() => {
          frames.run({ t } as FightState);
        });
      return { container, frame, redraw: (p: Partial<ArenaProps>) => rerender(ui(p)), unmount };
    }

    /** The x the floor's group is moved by, in arena units. */
    const shiftOf = (container: HTMLElement): number =>
      Number(/translate\(([-\d.]+)px/.exec(worldOf(container)?.style.transform ?? "")?.[1] ?? 0);
    /** The x a framed west platform is moved by. */
    const westX = splitFramingOf(split, "west", 0).x;
    /** When the arena splits, in seconds on the test fight's clock. */
    const [splits, joins] = TEST_FIGHT.fullFight.build("H1", CODES[0], {}).platforms?.split ?? [0, 0];

    test("the arena moves into the split over the clock: midway it lies between the two views", () => {
      assert.notEqual(westX, 0, "the west platform is framed off the middle");
      const { container, frame, redraw } = onClock({});
      frame(splits - 0.8);
      frame(splits);
      assert.equal(shiftOf(container), 0);
      redraw({ split: true, view: "west" });
      frame(splits + 1 / 60);
      frame(splits + SPLIT_EASE / 2);
      const mid = shiftOf(container);
      assert.isTrue(mid !== 0 && Math.sign(mid) === Math.sign(westX) && Math.abs(mid) < Math.abs(westX), `midway x ${mid}`);
      // No CSS transition: the clock moves it.
      assert.notInclude(worldOf(container)?.getAttribute("class") ?? "", "transition");
      frame(splits + SPLIT_EASE);
      frame(splits + SPLIT_EASE + 0.1);
      assert.equal(worldOf(container)?.style.transform, WEST);
    });

    test("a seek into the split lands on your platform at once", () => {
      const { container, frame, redraw } = onClock({});
      frame(splits - 4);
      redraw({ split: true, view: "west" });
      frame(splits + 1);
      assert.equal(worldOf(container)?.style.transform, WEST);
    });

    test("with less motion, the arena lands on your platform at once", () => {
      const less = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
      const { container, frame, redraw } = onClock({});
      frame(splits);
      redraw({ split: true, view: "west" });
      frame(splits + 1 / 60);
      assert.equal(worldOf(container)?.style.transform, WEST);
      less.mockRestore();
    });

    test("a new arena starts where the last one was, so a new mechanic does not jump", () => {
      const ease = new SplitEase();
      const first = onClock({ split: true, view: "west" }, ease);
      first.frame(joins - 0.4);
      first.frame(joins);
      first.redraw({});
      first.frame(joins + SPLIT_EASE / 2);
      const mid = shiftOf(first.container);
      first.unmount();
      const next = onClock({}, ease);
      assert.equal(shiftOf(next.container), mid, "drawn where the last arena was");
      assert.equal(worldOf(next.container)?.parentElement?.getAttribute("clip-path")?.startsWith("url(#"), true, "clipped while moved");
      next.frame(joins + SPLIT_EASE + 0.1);
      assert.equal(worldOf(next.container)?.style.transform, "", "the square arena, not moved");
      assert.isNull(worldOf(next.container)?.parentElement?.getAttribute("clip-path") ?? null, "and no longer clipped");
    });
  });
});
