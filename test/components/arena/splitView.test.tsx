// The Arena Split frames your platform at the square arena's size (smaller while portals past its
// north or south wall show), or shows the whole split smaller when your spots are on both platforms.
import { act } from "@testing-library/react";
import { assert, describe, test, vi } from "vitest";
import { Arena, type ArenaProps, pastEndsOf, splitViewOf } from "../../../src/components/arena/Arena";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { M11S } from "../../../src/data/fights/m11s";
import { DRILLS } from "../../../src/data/fights/m11s/drills";
import { LEARN_PICTURES } from "../../../src/data/fights/m11s/pictures";
import { FightFrameContext, FightFrames } from "../../../src/hooks/useFightFrame";
import type { FightState } from "../../../src/lib/fight";
import { stepZone, zoneCenter } from "../../../src/lib/geometry";
import { buildPattern } from "../../../src/lib/practice";
import { SPLIT_EASE, SplitEase } from "../../../src/lib/splitFrame";
import type { StepResult } from "../../../src/types";
import { render } from "../../render";

const SPLIT = M11S.arena.split;

test("spots on one platform frame it; spots on both, or none, show the whole split", () => {
  // The west platform runs from x -15 to 35, the east one from 65 to 115.
  assert.equal(splitViewOf([[10, 20]], SPLIT), "west");
  assert.equal(
    splitViewOf(
      [
        [-14, 95],
        [33, 5],
      ],
      SPLIT,
    ),
    "west",
  );
  assert.equal(splitViewOf([[90, 50]], SPLIT), "east");
  assert.equal(
    splitViewOf(
      [
        [10, 20],
        [90, 20],
      ],
      SPLIT,
    ),
    "whole",
  );
  assert.equal(splitViewOf([], SPLIT), "whole");
  // Near the boss both framings hold the spot: the side it leans to wins.
  assert.equal(splitViewOf([[52, 50]], SPLIT), "east");
  // A fight with no split.
  assert.equal(splitViewOf([[10, 20]], undefined), "whole");
});

/** The CSS transform of an arena's floor and pieces. */
const transformOf = (container: HTMLElement): string =>
  (container.querySelector("rect.floor")?.parentElement as HTMLElement | null)?.style.transform ?? "";
const WEST = "translate(30.5px, 0px) scale(1)";
const EAST = "translate(-30.5px, 0px) scale(1)";
const WHOLE = "translate(19px, 19px) scale(0.62)";

test("Practice frames the platform you stand on, and shows both when a knockback throws you across", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  // H1 soaks a west tower with a tether: its portal is on the west side, so the tower throws them east.
  const { scene, quarterTurns } = buildPattern(drill, "H1", "UEHC");
  const asked = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
  assert.equal(transformOf(asked.container), WEST, "asked on your platform");
  asked.unmount();
  const z = stepZone(scene.steps[0], []);
  if (!z) throw new Error("no zone");
  const results: StepResult[] = [{ p: scene.steps[0].stand ?? zoneCenter(z), correct: true, z, drop: null }];
  const thrown = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
  assert.equal(transformOf(thrown.container), WHOLE, "your tower and where you land");
});

test("the full fight frames the platform it is given", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "UEHC");
  const { container } = render(
    <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} view="east" />,
  );
  assert.equal(transformOf(container), EAST);
});

test("a Learn picture frames your platform, and only with your slot", () => {
  const fig = LEARN_PICTURES["k-split-fb"]?.("H1");
  if (!fig) throw new Error("no k-split-fb");
  const mine = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
  assert.equal(transformOf(mine.container), WEST);
  mine.unmount();
  const any = render(<LearnPicture fig={fig} answered label="x" />);
  assert.equal(transformOf(any.container), WHOLE);
});

/** A framed west platform drawn smaller, so the portals 12.5 units past its north or south
    wall fit the floor's height. */
const WEST_ENDS = "translate(23.18px, 12px) scale(0.76)";

test("portals past the north or south wall zoom a framed platform out, so they show", () => {
  assert.equal(pastEndsOf([{ t: "portal", x: 10, y: -12.5, vert: true }]), 12.5);
  assert.equal(pastEndsOf([{ t: "portal", x: 10, y: 112.5, vert: true }]), 12.5);
  // A side portal stands beside the platform, between its walls.
  assert.equal(pastEndsOf([{ t: "portal", x: -27.5, y: 12.5, vert: false }]), 0);
  const fig = LEARN_PICTURES["k-split-corner"]?.("H1");
  if (!fig) throw new Error("no k-split-corner");
  const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
  assert.equal(transformOf(container), WEST_ENDS);
});

test("Practice zooms out while the portal lines' portals are on the arena, and only then", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-fire");
  if (!drill) throw new Error("no m-split-fire");
  // H1, no tether, on the west platform: the last step reads the portal lines from their portals.
  const { scene, quarterTurns } = buildPattern(drill, "H1", "R4DZ");
  const results: StepResult[] = [];
  for (const step of scene.steps.slice(0, -1)) {
    const z = stepZone(step, results);
    if (!z) throw new Error("no zone");
    results.push({ p: step.stand ?? zoneCenter(z), correct: true, z, drop: step.drop ? zoneCenter(z) : null });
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
        frames.run({ t } as FightState);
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
