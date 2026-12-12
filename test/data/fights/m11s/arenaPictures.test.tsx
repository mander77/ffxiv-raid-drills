// M11S's arena pictures: the Arena Split framings, its rocks, its tether stretch, its zone labels
// and its Learn pictures with tethers, drawn in M11S. The rules of each piece for any fight are in
// test/components/arena/, in the test of the same name.
import { act, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, describe, test, vi } from "vitest";
import { Arena, type ArenaProps } from "../../../../src/components/arena/Arena";
import { LearnPicture } from "../../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../../src/components/arena/LiveArena";
import { Shape } from "../../../../src/components/arena/Shape";
import { Tether } from "../../../../src/components/arena/Tether";
import { ZoneLabel } from "../../../../src/components/arena/ZoneLabel";
import { M11S } from "../../../../src/data/fights/m11s";
import { behindRock, COMET_R, shockwave, TETHER_STRETCH } from "../../../../src/data/fights/m11s/attacks";
import { LEARN_PICTURES } from "../../../../src/data/fights/m11s/pictures";
import { FightFrameContext, FightFrames } from "../../../../src/hooks/useFightFrame";
import type { FightState } from "../../../../src/lib/fight";
import { dist, zoneCenter, zoneCorners } from "../../../../src/lib/geometry";
import { ROLE_NAMES } from "../../../../src/lib/party";
import { buildPattern } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import { stepZone } from "../../../../src/lib/scoring";
import { SPLIT_EASE, SplitEase } from "../../../../src/lib/splitFraming";
import type { Overlay, Point, StepResult, Zone } from "../../../../src/types";
import { render, render as renderIn, staticMarkup } from "../../../render";

describe("Arena", () => {
  /** Draws ui in M11S. */
  const render = (ui: ReactNode) => renderIn(ui, { fight: M11S });

  // The Arena Split frames your platform at the square arena's size (smaller while portals past its
  // north or south wall show), or shows the whole split smaller when your spots are on both platforms.
  describe("the Arena Split", () => {
    /** The CSS transform of an arena's floor and pieces. */
    const transformOf = (container: HTMLElement): string =>
      (container.querySelector("rect.floor")?.parentElement as HTMLElement | null)?.style.transform ?? "";
    const WEST = "translate(30.5px, 0px) scale(1)";
    const EAST = "translate(-30.5px, 0px) scale(1)";
    const WHOLE = "translate(19px, 19px) scale(0.62)";

    test("Practice frames the platform you stand on, and shows both when a knockback throws you across", () => {
      const drill = practiceDrill(M11S, "m-split-tower");
      // H1 soaks a west tower with a tether: its portal is on the west side, so the tower throws them east.
      const { scene, quarterTurns } = buildPattern(drill, "H1", "UEHC");
      const asked = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
      assert.equal(transformOf(asked.container), WEST, "asked on your platform");
      asked.unmount();
      const z = stepZone(scene.steps[0], []);
      if (!z) throw new Error("no zone");
      const results: StepResult[] = [{ spot: scene.steps[0].stand ?? zoneCenter(z), correct: true, zone: z, drop: null }];
      const thrown = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
      assert.equal(transformOf(thrown.container), WHOLE, "your tower and where you land");
    });

    test("the full fight frames the platform it is given", () => {
      const drill = practiceDrill(M11S, "m-split-tower");
      const { scene, quarterTurns } = buildPattern(drill, "H1", "UEHC");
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
      const fig = LEARN_PICTURES["k-split-fb"]?.("H1");
      if (!fig) throw new Error("no k-split-fb");
      const mine = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
      assert.equal(transformOf(mine.container), WEST);
      mine.unmount();
      const any = render(<LearnPicture fig={fig} answered label="x" />);
      assert.equal(transformOf(any.container), WHOLE);
    });

    test("every Arena Split card shows the whole split until it is answered, for every role", () => {
      // The question asks about both platforms or a portal across: a framed platform shows the
      // other one as a strip at the edge.
      const split = Object.entries(LEARN_PICTURES).filter(([, build]) => build?.("H1").split);
      assert.isAtLeast(split.length, 6, "the Arena Split cards");
      for (const [id, build] of split)
        for (const role of ROLE_NAMES) {
          const fig = build?.(role);
          if (!fig) throw new Error(`no ${id}`);
          for (const preview of [undefined, ...(fig.options ?? [])]) {
            const { container, unmount } = render(<LearnPicture fig={fig} answered={false} preview={preview} you={role} label="x" />);
            assert.equal(transformOf(container), WHOLE, `${id} as ${role}`);
            unmount();
          }
        }
    });

    /** A framed west platform drawn smaller, so the portals 12.5 units past its north or south
      wall fit the floor's height. */
    const WEST_ENDS = "translate(23.18px, 12px) scale(0.76)";

    test("portals past the north or south wall zoom a framed platform out, so they show", () => {
      const fig = LEARN_PICTURES["k-split-corner"]?.("H1");
      if (!fig) throw new Error("no k-split-corner");
      const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
      assert.equal(transformOf(container), WEST_ENDS);
    });

    test("Practice zooms out while the portal lines' portals are on the arena, and only then", () => {
      const drill = practiceDrill(M11S, "m-split-fire");
      // H1, no tether, on the west platform: the last step reads the portal lines from their portals.
      const { scene, quarterTurns } = buildPattern(drill, "H1", "R4DZ");
      const results: StepResult[] = [];
      for (const step of scene.steps.slice(0, -1)) {
        const z = stepZone(step, results);
        if (!z) throw new Error("no zone");
        results.push({ spot: step.stand ?? zoneCenter(z), correct: true, zone: z, drop: step.drop ? zoneCenter(z) : null });
      }
      const before = render(
        <LiveArena scene={scene} quarterTurns={quarterTurns} results={results.slice(0, -1)} showLast={false} hint={false} />,
      );
      assert.equal(transformOf(before.container), WEST, "before the portals show");
      before.unmount();
      const asked = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast={false} hint={false} />);
      assert.equal(transformOf(asked.container), WEST_ENDS, "the last step asked");
    });

    test("a split arena is clipped to the floor's width, so nothing draws under what sits beside it", () => {
      const fig = LEARN_PICTURES["k-split-corner"]?.("H1");
      if (!fig) throw new Error("no k-split-corner");
      const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
      const world = container.querySelector("rect.floor")?.parentElement;
      const clip = world?.parentElement?.getAttribute("clip-path")?.match(/^url\(#(.+)\)$/)?.[1];
      const box = [...container.querySelectorAll("clipPath")].find((c) => c.id === clip)?.querySelector("rect");
      assert.deepEqual([box?.getAttribute("x"), box?.getAttribute("width")], ["0", "100"]);
    });

    test("an answer with an area on each platform shows the whole split, so no area is cut", () => {
      // Massive Meteor: a stack at the inner edge of each platform.
      const fig = LEARN_PICTURES["k-massive"]?.("H1");
      if (!fig) throw new Error("no k-massive");
      const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
      assert.equal(transformOf(container), WHOLE);
    });

    test("a square arena has no split transform", () => {
      const fig = LEARN_PICTURES["k-hb"]?.("H1");
      if (!fig) throw new Error("no k-hb");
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
            frames.run({ time: t } as FightState);
          });
        return { container, frame, redraw: (p: Partial<ArenaProps>) => rerender(ui(p)), unmount };
      }

      /** The x the floor's group is moved by, in arena units. */
      const shiftOf = (container: HTMLElement): number =>
        Number(/translate\(([-\d.]+)px/.exec(worldOf(container)?.style.transform ?? "")?.[1] ?? 0);

      test("the arena moves into the split over the clock: midway it lies between the two views", () => {
        const { container, frame, redraw } = onClock({});
        frame(361);
        frame(361.8);
        assert.equal(shiftOf(container), 0);
        redraw({ split: true, view: "west" });
        frame(361.8 + 1 / 60);
        frame(361.8 + SPLIT_EASE / 2);
        const mid = shiftOf(container);
        assert.isTrue(mid > 0 && mid < 30.5, `midway x ${mid}`);
        // No CSS transition: the clock moves it.
        assert.notInclude(worldOf(container)?.getAttribute("class") ?? "", "transition");
        frame(361.8 + SPLIT_EASE);
        frame(361.8 + SPLIT_EASE + 0.1);
        assert.equal(worldOf(container)?.style.transform, WEST);
      });

      test("a seek into the split lands on your platform at once", () => {
        const { container, frame, redraw } = onClock({});
        frame(358);
        redraw({ split: true, view: "west" });
        frame(363);
        assert.equal(worldOf(container)?.style.transform, WEST);
      });

      test("with less motion, the arena lands on your platform at once", () => {
        const less = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
        const { container, frame, redraw } = onClock({});
        frame(361.8);
        redraw({ split: true, view: "west" });
        frame(361.8 + 1 / 60);
        assert.equal(worldOf(container)?.style.transform, WEST);
        less.mockRestore();
      });

      test("a new arena starts where the last one was, so a new mechanic does not jump", () => {
        const ease = new SplitEase();
        const first = onClock({ split: true, view: "west" }, ease);
        first.frame(479);
        first.frame(479.4);
        first.redraw({});
        first.frame(479.4 + SPLIT_EASE / 2);
        const mid = shiftOf(first.container);
        first.unmount();
        const next = onClock({}, ease);
        assert.equal(shiftOf(next.container), mid, "drawn where the last arena was");
        assert.equal(worldOf(next.container)?.parentElement?.getAttribute("clip-path")?.startsWith("url(#"), true, "clipped while moved");
        next.frame(479.4 + SPLIT_EASE + 0.1);
        assert.equal(worldOf(next.container)?.style.transform, "", "the square arena, not moved");
        assert.isNull(worldOf(next.container)?.parentElement?.getAttribute("clip-path") ?? null, "and no longer clipped");
      });
    });
  });
});

describe("Shape", () => {
  /** Draws ui in M11S. */
  const render = (ui: ReactNode) => renderIn(ui, { fight: M11S });

  const ROCK: Point = [10, 90];
  const BOSS: Point = [50, 50];

  /** One piece, drawn on its own. */
  const drawn = (o: Overlay): HTMLElement =>
    render(
      <svg role="img" aria-label="piece">
        <Shape overlay={o} />
      </svg>,
    ).container;

  /** The polygons a piece draws, each as its list of corners. */
  function polygonsOf(o: Overlay): Point[][] {
    return [...drawn(o).querySelectorAll("polygon")].map((p) =>
      (p.getAttribute("points") ?? "").split(" ").map((xy): Point => {
        const [x, y] = xy.split(",").map(Number);
        return [x, y];
      }),
    );
  }

  /** How close the edge from a to b comes to c. */
  function edgeDist(a: Point, b: Point, c: Point): number {
    const v: Point = [b[0] - a[0], b[1] - a[1]],
      len2 = v[0] * v[0] + v[1] * v[1];
    const k = Math.max(0, Math.min(1, ((c[0] - a[0]) * v[0] + (c[1] - a[1]) * v[1]) / len2));
    return dist([a[0] + v[0] * k, a[1] + v[1] * k], c);
  }

  /** The polygon's edges, each as its two corners. */
  const edgesOf = (poly: readonly Point[]): [Point, Point][] => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);

  test("a rock is drawn at the size it blocks: never smaller, and not much bigger", () => {
    const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] });
    // Rounded to 2 decimals in the drawing: a hair of slack.
    for (const [a, b] of edgesOf(rock)) assert.isAtLeast(edgeDist(a, b, ROCK), COMET_R - 0.01, "every edge outside the circle it blocks");
    for (const p of rock) assert.isAtMost(dist(p, ROCK), COMET_R * 1.15, "every corner close to that circle");
  });

  test("a cracked rock still reaches out to the size it blocks", () => {
    const pieces = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1], state: "broken" });
    assert.lengthOf(pieces, 4);
    // The outer edges: both ends on the rock's outline, not on a crack inside it.
    const outer = pieces.flatMap(edgesOf).filter(([a, b]) => dist(a, ROCK) >= COMET_R && dist(b, ROCK) >= COMET_R);
    assert.isAtLeast(outer.length, 6);
    for (const [a, b] of outer) assert.isAtLeast(edgeDist(a, b, ROCK), COMET_R - 0.01);
  });

  test("a player the rock hides looks hidden: the drawn rock and its shadow hold every hidden spot", () => {
    const [rock] = polygonsOf({ t: "rock", x: ROCK[0], y: ROCK[1] });
    const wave = shockwave(BOSS, ROCK);
    assert.ok(wave.t === "raidwide" && wave.cover);
    const shadow = wave.cover;
    // Even-odd point in polygon.
    const inside = (p: Point, poly: readonly Point[]): boolean =>
      edgesOf(poly).reduce(
        (odd, [a, b]) => (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((p[1] - a[1]) * (b[0] - a[0])) / (b[1] - a[1]) ? !odd : odd),
        false,
      );
    // Every spot near the rock, on a grid a quarter unit apart, that BossMod's line of sight hides.
    let hidden = 0;
    for (let x = 0; x <= 20; x += 0.25)
      for (let y = 80; y <= 100; y += 0.25) {
        const p: Point = [x, y];
        if (!behindRock(BOSS, ROCK, p)) continue;
        hidden++;
        assert.ok(inside(p, rock) || inside(p, shadow), `(${x}, ${y}) is hidden, and looks it`);
      }
    assert.isAbove(hidden, 100);
  });

  test("a raidwide with a shadow leaves the shadow out of its tint and of its edge glow", () => {
    const wave = shockwave(BOSS, ROCK);
    const container = drawn(wave);
    const tint = container.querySelector(".tint"),
      glow = container.querySelector(".glow"),
      clip = container.querySelector("clipPath");
    assert.ok(tint && glow && clip);
    assert.equal(glow.getAttribute("clip-path"), `url(#${clip.id})`);
    assert.equal(clip.querySelector("path")?.getAttribute("d"), tint.getAttribute("d"));
  });
});

describe("Tether", () => {
  test("a tether as long as the fight's stretch distance is stretched", () => {
    render(
      <svg aria-label="arena">
        <title>arena</title>
        <Tether portal={[10, 50]} to={[10 + TETHER_STRETCH, 50]} />
      </svg>,
      { fight: M11S },
    );
    assert.match(screen.getByLabelText("Tether, stretched").getAttribute("class") ?? "", /\bstretched\b/);
  });
});

describe("ZoneLabel", () => {
  /** The label's box, as [x0, y0, x1, y1]. */
  function labelBox(html: string): number[] {
    const [x, y, w, h] = ["x", "y", "width", "height"].map((a) => Number(html.match(new RegExp(`<rect[^>]* ${a}="([\\d.-]+)"`))?.[1]));
    return [x, y, x + w, y + h];
  }

  /** Whether two boxes overlap. */
  const overlap = (a: number[], b: number[]): boolean => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  /** The box around a zone. */
  function zoneBox(z: Zone): number[] {
    const c = zoneCorners(z);
    return [
      Math.min(...c.map((p) => p[0])),
      Math.min(...c.map((p) => p[1])),
      Math.max(...c.map((p) => p[0])),
      Math.max(...c.map((p) => p[1])),
    ];
  }

  test("the label of a small area decided by a rule (a tower half) sits beside it, not on it", () => {
    const drill = practiceDrill(M11S, "m-split-tower");
    for (const code of ["2222", "2345", "3K7Q"]) {
      const z = stepZone(buildPattern(drill, "H1", code).scene.steps[0], []);
      if (!z) throw new Error("no zone");
      const html = staticMarkup(<ZoneLabel zone={z} kind="go" boss={[50, 50]} />, M11S);
      assert.isFalse(overlap(labelBox(html), zoneBox(z)), `code ${code}`);
    }
  });

  test("Show Me draws the area's outline again over the players' marks, under your own", () => {
    const drill = practiceDrill(M11S, "m-split-tower");
    const { scene, quarterTurns } = buildPattern(drill, "H1", "2222");
    const { container } = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint />, {
      fight: M11S,
    });
    const layerOf = (el: Element | null) => el?.closest("[data-layer]")?.getAttribute("data-layer");
    assert.equal(layerOf(container.querySelector(".zone.pick:not(.edge)")), "zones", "the filled area under the marks");
    assert.equal(layerOf(container.querySelector(".zone.pick.edge")), "labels", "its outline over them");
  });

  test("a zone label on the boss moves straight out of his ring", () => {
    // A small zone on the boss's south side: above it would be on him, so the label goes south.
    const svg = staticMarkup(<ZoneLabel zone={{ c: [50, 55], r: 3 }} kind="correct" boss={[50, 50]} />, M11S);
    const y = Number(svg.match(/<rect x="[\d.-]+" y="([\d.-]+)"/)?.[1]);
    assert.isAtLeast(y, 50 + 14.5, "the box's top is past his ring and its ticks");
    assert.include(svg, 'x="41.5"', "straight below him");
  });
});

describe("LearnPicture", () => {
  test.each(["k-split-kb", "k-split-fb", "k-split-corner", "k-split-towers23"])(
    "%s: after the answer, each other tethered player has a lighter tether from their portal to their mark",
    (id) => {
      for (const role of ROLE_NAMES) {
        const f = LEARN_PICTURES[id]?.(role);
        if (!f) throw new Error(`no picture ${id}`);
        const tethered = Object.entries(f.tethers?.party ?? {});
        assert.isAtLeast(tethered.length, 3, `${role}: the others' tethers`);
        const { container, unmount } = render(<LearnPicture fig={f} answered label={id} />, { fight: M11S });
        const marks = new Map(
          [...container.querySelectorAll(".mk text")].map((t) => [
            t.textContent ?? "",
            [Number(t.getAttribute("x")), Number(t.getAttribute("y"))],
          ]),
        );
        const cords = [...container.querySelectorAll("g.tether.other line.cord")].map((l) =>
          ["x1", "y1", "x2", "y2"].map((a) => Number(l.getAttribute(a))),
        );
        for (const [who, portal] of tethered) {
          const at = marks.get(who);
          assert.ok(at, `${role}: ${who} is drawn`);
          assert.ok(
            cords.some((c) => Math.abs(c[0] - portal[0]) < 0.01 && Math.abs(c[1] - portal[1]) < 0.01 && c[2] === at[0] && c[3] === at[1]),
            `${role}: ${who}'s tether runs from their portal to their mark`,
          );
        }
        unmount();
        // Before the answer the other players are not drawn, so neither are their tethers.
        const before = render(<LearnPicture fig={f} answered={false} label={id} />, { fight: M11S });
        assert.isNull(before.container.querySelector("g.tether.other"), `${role}: none before the answer`);
        before.unmount();
      }
    },
  );
});
