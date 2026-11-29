// @vitest-environment happy-dom
// The Arena Split frames your platform at the square arena's size, or shows the whole split
// smaller when your spots are on both platforms.
import { cleanup, render } from "@testing-library/react";
import { afterEach, assert, test } from "vitest";
import { splitViewOf } from "../../../src/components/arena/Arena";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../src/components/arena/LiveArena";
import { M11S } from "../../../src/data/fights/m11s";
import { DRILLS } from "../../../src/data/fights/m11s/drills";
import { LEARN_PICTURES } from "../../../src/data/fights/m11s/pictures";
import { stepZone, zoneCenter } from "../../../src/geometry";
import { buildPattern } from "../../../src/lib/practice";
import type { StepResult } from "../../../src/types";

afterEach(cleanup);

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
const WEST = "translate(26.5px, 0px) scale(1)";
const EAST = "translate(-26.5px, 0px) scale(1)";
const WHOLE = "translate(19px, 19px) scale(0.62)";

test("Practice frames the platform you stand on, and shows both when a knockback throws you across", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  // H1 soaks a west tower with a tether: its portal is on the west side, so the tower throws them east.
  const { scene, k } = buildPattern(drill, "H1", "UEHC");
  const asked = render(<LiveArena scene={scene} k={k} results={[]} showLast={false} hint={false} />);
  assert.equal(transformOf(asked.container), WEST, "asked on your platform");
  asked.unmount();
  const z = stepZone(scene.steps[0], []);
  if (!z) throw new Error("no zone");
  const results: StepResult[] = [{ p: scene.steps[0].stand ?? zoneCenter(z), ok: true, z, drop: null }];
  const thrown = render(<LiveArena scene={scene} k={k} results={results} showLast hint={false} />);
  assert.equal(transformOf(thrown.container), WHOLE, "your tower and where you land");
});

test("the full fight frames the platform it is given", () => {
  const drill = DRILLS.find((d) => d.id === "m-split-tower");
  if (!drill) throw new Error("no m-split-tower");
  const { scene, k } = buildPattern(drill, "H1", "UEHC");
  const { container } = render(<LiveArena scene={scene} k={k} results={[]} showLast={false} hint={false} view="east" />);
  assert.equal(transformOf(container), EAST);
});

test("a Learn picture frames your platform, and only with your slot", () => {
  const fig = LEARN_PICTURES["k-split-corner"]?.("H1");
  if (!fig) throw new Error("no k-split-corner");
  const mine = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
  assert.equal(transformOf(mine.container), WEST);
  mine.unmount();
  const any = render(<LearnPicture fig={fig} answered label="x" />);
  assert.equal(transformOf(any.container), WHOLE);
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
