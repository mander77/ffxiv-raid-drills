// M11S's arena pictures: its Arena Split framings, its rocks' radius, its zone labels and its
// Learn pictures with tethers, drawn in M11S. The rules of each piece for every fight are in
// test/components/arena/, in the test of the same name.
import type { ReactNode } from "react";
import { assert, describe, test } from "vitest";
import { LearnPicture } from "../../../../src/components/arena/LearnPicture";
import { LiveArena } from "../../../../src/components/arena/LiveArena";
import { ZoneLabel } from "../../../../src/components/arena/ZoneLabel";
import { M11S } from "../../../../src/data/fights/m11s";
import { behindRock, COMET_R, shockwave } from "../../../../src/data/fights/m11s/attacks";
import { LEARN_PICTURES } from "../../../../src/data/fights/m11s/pictures";
import { zoneCenter, zoneCorners } from "../../../../src/lib/geometry";
import { ROLE_NAMES } from "../../../../src/lib/party";
import { buildPattern } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import { stepZone } from "../../../../src/lib/scoring";
import type { StepResult, Zone } from "../../../../src/types";
import { transformOf } from "../../../arena";
import { render, render as renderIn, staticMarkup } from "../../../render";

describe("Arena", () => {
  /** Draws ui in M11S. */
  const render = (ui: ReactNode) => renderIn(ui, { fight: M11S });

  // The Arena Split frames your platform at the square arena's size (smaller while portals past its
  // north or south wall show), or shows the whole split smaller when your spots are on both platforms.
  describe("the Arena Split", () => {
    const WEST = "translate(30.5px, 0px) scale(1)";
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

    test("the Fire Breath card frames your platform, and only with your role", () => {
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

    test("the corner card's portals past the north or south wall zoom a framed platform out", () => {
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

    test("Massive Meteor's answer, a stack on each platform, shows the whole split", () => {
      // Massive Meteor: a stack at the inner edge of each platform.
      const fig = LEARN_PICTURES["k-massive"]?.("H1");
      if (!fig) throw new Error("no k-massive");
      const { container } = render(<LearnPicture fig={fig} answered you="H1" label="x" />);
      assert.equal(transformOf(container), WHOLE);
    });
  });
});

test("a rock is drawn at the radius its line of sight uses", () => {
  // The engine draws M11S's rocks at arena.rockR (test/components/arena/Shape.test.tsx); behindRock
  // and shockwave hide a player behind a rock of COMET_R.
  assert.equal(M11S.arena.rockR, COMET_R);
  const wave = shockwave([50, 50], [10, 90]);
  assert.ok(wave.t === "raidwide" && wave.cover);
  assert.isTrue(behindRock([50, 50], [10, 90], [8, 92]), "a spot just behind the rock");
  assert.isFalse(behindRock([50, 50], [10, 90], [30, 90]), "a spot beside it");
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
