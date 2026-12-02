// The Arena Split frames your platform at the square arena's size (smaller while portals past its
// north or south wall show), or shows the whole split smaller when your spots are on both platforms.
import { render } from "@testing-library/react";
import { assert, test } from "vitest";
import { pastEndsOf, splitViewOf } from "../../../src/components/arena/Arena";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { M11S } from "../../../src/data/fights/m11s";
import { DRILLS } from "../../../src/data/fights/m11s/drills";
import { LEARN_PICTURES } from "../../../src/data/fights/m11s/pictures";
import { stepZone, zoneCenter } from "../../../src/lib/geometry";
import { buildPattern } from "../../../src/lib/practice";
import type { StepResult } from "../../../src/types";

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
