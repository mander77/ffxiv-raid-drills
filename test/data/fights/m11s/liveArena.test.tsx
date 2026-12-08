// M11S's own cases of the live arena: its weapons, puddles, markers, tethers, rocks and the Arena
// Split, drawn in M11S. The live arena's rules for any fight are in test/components/arena/LiveArena.test.tsx.
import { cleanup, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { LiveArena, type LiveArenaProps } from "../../../../src/components/arena/LiveArena";
import { M11S } from "../../../../src/data/fights/m11s";
import { crushingComet } from "../../../../src/data/fights/m11s/attacks";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { CHOICE_ROWS, RANDOM } from "../../../../src/data/fights/m11s/fight/picks";
import { METEOR_ROCKS } from "../../../../src/data/fights/m11s/mechanics/meteorain";
import { avalancheScene, firstTowersScene, lineupPlan, portalAt, splitRound } from "../../../../src/data/fights/m11s/mechanics/split";
import { spreadMarks, voidAgain, voidIntoWeapons } from "../../../../src/data/fights/m11s/mechanics/void";
import { buildAssault2 } from "../../../../src/data/fights/m11s/mechanics/weapons";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
import { newFightState, RESULT_HOLD, seek, tickFight, viewOf } from "../../../../src/lib/fight";
import { round2, stepZone, takeTetherEnd, zoneCenter } from "../../../../src/lib/geometry";
import { partyOf, READY_ROLES } from "../../../../src/lib/party";
import { partyStart, withYourSpot, youStart } from "../../../../src/lib/partyRoute";
import { buildPattern, drillFor } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import { restSpot } from "../../../../src/lib/rest";
import type { StepResult } from "../../../../src/types";
import { CODES, eachOf, variantOf } from "../../../codes";
import { MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { render as renderIn } from "../../../render";
import { rolesOf } from "../../../roles";

/** Draws ui in M11S. */
const render = (ui: ReactNode) => renderIn(ui, { fight: M11S });

/** Assault Evolved for H1, with the first weapon answered correctly. */
function afterFirstJump() {
  const drill = practiceDrill(M11S, "m-assault");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "K7Q2");
  const z = stepZone(scene.steps[0], []);
  if (!z) throw new Error("no zone");
  const results: StepResult[] = [{ spot: zoneCenter(z), correct: true, zone: z, drop: null }];
  return { scene, quarterTurns, results };
}

test("once the boss stands on a weapon, its name goes; the other weapons keep theirs", () => {
  const { scene, quarterTurns, results } = afterFirstJump();
  const names = scene.overlays.flatMap((o) => (o.t === "tag" ? [o.text] : []));
  render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
  const shown = names.filter((s) => screen.queryByText(s));
  assert.equal(shown.length, names.length - 1, "one weapon name is gone");
});

test("the Correct spot label stays out of the boss's ring", () => {
  const { scene, quarterTurns, results } = afterFirstJump();
  const { container } = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
  const label = screen.getByText("Correct spot");
  const box = label.parentElement?.querySelector("rect");
  const ring = container.querySelector(".ring")?.closest("g[transform]");
  const [bx, by] = (ring?.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
  const x = Number(box?.getAttribute("x")),
    y = Number(box?.getAttribute("y")),
    w = Number(box?.getAttribute("width")),
    h = Number(box?.getAttribute("height"));
  // The label box's nearest point to the boss is outside his 12.5 ring.
  const nx = Math.max(x, Math.min(bx, x + w)),
    ny = Math.max(y, Math.min(by, y + h));
  assert.isAbove(Math.hypot(nx - bx, ny - by), 12.5);
});

test("the arena's name says that a click picks where you stand, only when it does", () => {
  const { scene, quarterTurns } = afterFirstJump();
  const { rerender } = render(
    <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} onPointClick={() => {}} />,
  );
  assert.ok(screen.getByRole("img", { name: "Arena map. Click where you stand." }));
  // Watch the correct moves: a click pauses the player, so the name leaves it out.
  rerender(
    <LiveArena
      scene={scene}
      quarterTurns={quarterTurns}
      results={[]}
      showLast={false}
      hint={false}
      onPointClick={() => {}}
      clock={{ boss: null, runner: null, pickSpot: false }}
    />,
  );
  assert.ok(screen.getByRole("img", { name: "Arena map." }));
  rerender(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
  assert.ok(screen.getByRole("img", { name: "Arena map." }));
});

test("the next step's cue shows after a correct answer, and waits after an incorrect one", () => {
  // Arena Split: the portal lines' portals are the cue of the lineup, after the three puddles. The
  // four tether portals show from the start.
  const portals = (): number => document.querySelectorAll(".portal").length;
  const scene = splitRound("H1", {
      tether: false,
      side: "west",
      end: "north",
      covered: "inner",
      endsSide: "west",
      plan: lineupPlan("H1", false, { side: "west", end: "north" }),
    }),
    puddles: StepResult[] = [];
  for (const st of scene.steps.slice(0, 3)) {
    const z = stepZone(st, puddles);
    if (!z) throw new Error("no zone");
    puddles.push({ spot: zoneCenter(z), correct: true, zone: z, drop: zoneCenter(z) });
  }
  const last = puddles[2];
  const answer = (correct: boolean): StepResult[] => [...puddles.slice(0, 2), { ...last, correct, spot: correct ? last.spot : [50, 90] }];
  const { rerender } = render(<LiveArena scene={scene} quarterTurns={0} results={answer(true)} showLast hint={false} />);
  assert.equal(portals(), 6, "shown with the next question");
  rerender(<LiveArena scene={scene} quarterTurns={0} results={answer(false)} showLast hint={false} />);
  assert.equal(portals(), 4, "not before Next step");
  rerender(<LiveArena scene={scene} quarterTurns={0} results={answer(false)} showLast={false} hint={false} />);
  assert.equal(portals(), 6, "shown once the next step is asked");
});

test("Void Stardust: every puddle fades when Comet is asked, but stays for the stack", () => {
  const drill = practiceDrill(M11S, "m-void");
  // Answer every step up to the third puddle, so the step after it (Comet or the stack) is asked.
  const puddlesBefore = (variant: string) => {
    const scene = drill.build("H1", variant),
      results: StepResult[] = [],
      lastDrop = scene.steps.map((st) => Boolean(st.drop)).lastIndexOf(true);
    for (const st of scene.steps.slice(0, lastDrop + 1)) {
      const z = stepZone(st, results);
      if (!z) throw new Error("no zone");
      results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: st.drop ? zoneCenter(z) : null });
    }
    return { scene, results };
  };
  // A correct third puddle asks the next step at once, so it fades with or without its answer on
  // the floor. An incorrect one waits for Next step.
  for (const [variant, correct, showLast, lastFades] of [
    ["spread", true, false, true],
    ["spread", true, true, true],
    ["spread", false, true, false],
    ["stack", true, false, false],
    ["stack", true, true, false],
  ] as const) {
    const { scene, results } = puddlesBefore(variant);
    results[results.length - 1] = { ...results[results.length - 1], correct };
    const { container, unmount } = render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast={showLast} hint={false} />);
    const drops = [...container.querySelectorAll("circle.drop")];
    const name = `${variant}, ${correct ? "correct" : "incorrect"}, showLast ${showLast}`;
    assert.equal(drops.length, 3, `${name}: three puddles`);
    assert.equal(drops[2].classList.contains("fading"), lastFades, `${name}: the last puddle`);
    unmount();
  }
});

test("both Void Stardusts: the stack step shows Crushing Comet where the party stacks", () => {
  const r = crushingComet([0, 0]);
  if (r.t !== "aoe") throw new Error("Crushing Comet is not a circle");
  for (const id of ["m-void", "m-void-2"]) {
    const drill = practiceDrill(M11S, id);
    const scene = drill.build("H1", "stack"),
      stack = scene.steps.map((st) => Boolean(st.drop)).lastIndexOf(true) + 1,
      results: StepResult[] = [];
    for (const st of scene.steps.slice(0, stack + 1)) {
      const z = stepZone(st, results);
      if (!z) throw new Error("no zone");
      results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: st.drop ? zoneCenter(z) : null });
    }
    const spot = results[stack].spot;
    // Correct: on your click. Incorrect: on the correct spot, not on your click.
    for (const [correct, p] of [
      [true, spot],
      [false, [5, 5]],
    ] as const) {
      results[stack] = { ...results[stack], correct, spot: [...p] };
      const { container, unmount } = render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast hint={false} />);
      const at = [...container.querySelectorAll("circle.aoe")].map((c) => [
        c.getAttribute("cx"),
        c.getAttribute("cy"),
        c.getAttribute("r"),
      ]);
      assert.deepInclude(
        at,
        [String(round2(spot[0])), String(round2(spot[1])), String(r.r)],
        `${id}, ${correct ? "correct" : "incorrect"}`,
      );
      unmount();
    }
  }
});

test("Arena Split: your tether follows you, red until it is stretched, and the others show at the lineup", () => {
  const scene = splitRound("H1", {
      tether: true,
      side: "east",
      end: "south",
      covered: "inner",
      // The west portals near the middle: from the middle of the east platform, yours is short, and
      // from its south end it is stretched.
      endsSide: "east",
      plan: lineupPlan("H1", true, { side: "east", end: "south" }),
    }),
    results: StepResult[] = [];
  const { container, rerender } = render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast={false} hint={false} />);
  const answer = (): void => {
    const st = scene.steps[results.length],
      z = st && stepZone(st, results);
    if (!z) throw new Error("no zone");
    results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: st.drop ? zoneCenter(z) : null });
    rerender(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
  };
  const portal = scene.tethers?.you?.portal;
  if (!portal) throw new Error("no tether");
  const mine = (): string | undefined => tethersOn(container).find((c) => samePoint(c.from, portal))?.name;
  // From the first step: your tether to your mark, at the south end where the towers threw you,
  // away from your portal.
  assert.equal(mine(), "Tether, stretched");
  assert.isFalse(tethersOn(container).find((c) => samePoint(c.from, portal))?.other, "yours is drawn in full");
  // In the middle of the platform's inner edge, waiting for the markers, it is short.
  answer();
  assert.equal(mine(), "Tether, not stretched");
  while (results.length < scene.steps.length) answer();
  // At the lineup: yours and the three others, all stretched.
  assert.equal(screen.getAllByLabelText("Tether, stretched").length, 4);
  assert.isNull(screen.queryByLabelText("Tether, not stretched"));
  assert.ok(screen.getByText("M2"), "on the other tethered players");
});

test("Arena Split: with your portal across, a portal at the picture's edge says its half, on your tether's line", () => {
  // H1 on the east platform: the portal is on the west side, toward the north.
  const scene = splitRound("H1", {
      tether: true,
      side: "east",
      end: "south",
      covered: "inner",
      endsSide: "east",
      plan: lineupPlan("H1", true, { side: "east", end: "south" }),
    }),
    results: StepResult[] = [];
  const portal = scene.tethers?.you?.portal;
  if (!portal) throw new Error("no tether");
  const { rerender } = render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast={false} hint={false} />);
  for (;;) {
    // Every step of the round, as the portal is always across.
    const edge = screen.getByLabelText("Your portal, north half");
    const [x, y] = (edge.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
    // Just inside the framed east platform's picture, on the line from you to the portal.
    assert.isAbove(x, portal[0], `step ${results.length + 1}: the mark is in from the portal`);
    const to = results.at(-1)?.spot ?? [scene.tethers?.you?.you.x ?? 0, scene.tethers?.you?.you.y ?? 0];
    const onLine = to[1] + ((portal[1] - to[1]) * (x - to[0])) / (portal[0] - to[0]);
    assert.approximately(y, onLine, 0.05, `step ${results.length + 1}: the mark is on your tether`);
    const st = scene.steps[results.length];
    if (!st) break;
    const z = stepZone(st, results);
    if (!z) throw new Error("no zone");
    results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: st.drop ? zoneCenter(z) : null });
    rerender(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
  }
});

test("Arena Split: with your portal on your own platform's side, no edge mark: the portal itself shows", () => {
  // H1's first tower is on the west platform, the portal on the west side too.
  const scene = firstTowersScene("H1", { portal: portalAt("west", "north", "west") }, "west");
  render(<LiveArena scene={scene} quarterTurns={0} results={[]} showLast={false} hint={false} />);
  assert.isNull(screen.queryByLabelText(/^Your portal/));
});

/** The tethers on the arena: each one's name, its portal end and its player end. */
function tethersOn(container: HTMLElement): { name: string; from: [number, number]; to: [number, number]; other: boolean }[] {
  return [...container.querySelectorAll("g.tether")].map((g) => {
    const cord = g.querySelector("line.cord"),
      n = (a: string): number => Number(cord?.getAttribute(a));
    return {
      name: g.getAttribute("aria-label") ?? "",
      from: [n("x1"), n("y1")],
      to: [n("x2"), n("y2")],
      other: g.classList.contains("other"),
    };
  });
}
/** Two points the same, to the arena's drawn precision. */
const samePoint = (a: readonly number[], b: readonly number[]): boolean => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;

test.each(["m-split-tower", "m-split-fire", "m-split-towers2"])(
  "Arena Split: %s: every tethered player has a tether from their portal to their mark, at every step",
  (id) => {
    const drill = practiceDrill(M11S, id);
    // Three codes of each variant: with your tether and without. Drawing every code is too slow.
    const codes = (drill.variants ?? []).flatMap((v) => CODES.filter((c) => variantOf(drill, c) === v).slice(0, 3));
    for (const s of rolesOf(M11S, id))
      eachOf(codes, (code) => {
        const { scene } = buildPattern(drill, s, code),
          others = scene.tethers?.party ?? {},
          portals = scene.overlays.flatMap((o) => (o.t === "portal" && !o.vert ? [[o.x, o.y]] : []));
        // Four tethers in a round: yours when you have one, and each other tethered player's.
        assert.equal(Object.keys(others).length + (scene.tethers?.you ? 1 : 0), 4, `${s}: four tethered players`);
        const results: StepResult[] = [];
        const { container, rerender, unmount } = render(
          <LiveArena scene={scene} quarterTurns={0} results={[]} showLast={false} hint={false} />,
        );
        for (;;) {
          rerender(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast={results.length > 0} hint={false} />);
          const marks = marksOn(container),
            cords = tethersOn(container);
          for (const [who, portal] of Object.entries(others)) {
            assert.ok(
              portals.some((p) => samePoint(p, portal)),
              `${s}: ${who}'s portal is on the arena`,
            );
            const at = marks.get(who);
            assert.ok(at, `${s}: ${who} is drawn`);
            assert.ok(
              cords.some((c) => samePoint(c.from, portal) && samePoint(c.to, at) && c.other),
              `${s} after ${results.length} answers: ${who}'s lighter tether runs from their portal to their mark`,
            );
          }
          assert.equal(new Set(cords.map((c) => c.from.join())).size, cords.length, `${s}: one tether to each portal`);
          const st = scene.steps[results.length];
          if (!st) break;
          const z = stepZone(st, results);
          if (!z) throw new Error("no zone");
          results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: st.drop ? zoneCenter(z) : null });
        }
        unmount();
      });
  },
);

test("Meteorain: the tanks pick up Foregone Fatality's tethers, which never stretch", () => {
  const drill = practiceDrill(M11S, "m-meteor-3");
  const scene = drill.build("H1", null);
  render(<LiveArena scene={scene} quarterTurns={0} results={[]} showLast={false} hint={false} />);
  assert.equal(screen.getAllByLabelText("Tether").length, 2);
  assert.isNull(screen.queryByLabelText("Tether, stretched"));
  assert.ok(screen.getByText("MT"));
  assert.ok(screen.getByText("OT"));
});

test("Meteorain: the tank tethers stay on the arena after you drop your meteor", () => {
  const drill = practiceDrill(M11S, "m-meteor-2");
  const scene = drill.build("H1", null),
    results: StepResult[] = [];
  for (const st of scene.steps) {
    const z = stepZone(st, results);
    if (!z) throw new Error("no zone");
    results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: null });
  }
  render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast hint={false} />);
  assert.equal(screen.getAllByLabelText("Tether").length, 2);
});

test("Massive Meteor: the stack marker shows on its player, then the stack goes where the party went", () => {
  const drill = practiceDrill(M11S, "m-massive");
  const scene = buildPattern(drill, "H1", "5MPA").scene,
    head = scene.headMark,
    st = scene.steps[0];
  if (!head) throw new Error("no stack marker");
  const before = render(<LiveArena scene={scene} quarterTurns={0} results={[]} showLast={false} hint={false} />);
  const mark = before.container.querySelector(".stackmk");
  assert.ok(mark, "the marker shows before you answer");
  // On the player who has it: you, at the head mark's spot, or another player, on their mark.
  const on = head.you ? [round2(head.on.x), round2(head.on.y)] : marksOn(before.container).get(head.on.label);
  assert.equal(mark.getAttribute("transform"), `translate(${on?.[0]} ${on?.[1]})`);
  before.unmount();
  const z = stepZone(st, []);
  if (!z) throw new Error("no zone");
  const p = zoneCenter(z);
  const after = render(
    <LiveArena scene={scene} quarterTurns={0} results={[{ spot: p, correct: true, zone: z, drop: null }]} showLast hint={false} />,
  );
  // The player with the marker stands with you, or it is you.
  const at = after.container
    .querySelector(".stackmk")
    ?.getAttribute("transform")
    ?.match(/translate\(([\d.]+) ([\d.]+)\)/);
  assert.ok(at, "the marker moves to the stack");
  assert.isBelow(Math.hypot(Number(at[1]) - p[0], Number(at[2]) - p[1]), 6, "the stack is where you went");
  assert.ok(after.container.querySelector(`circle.aoe[cx="${at[1]}"][cy="${at[2]}"]`), "the stack's circle, on the marker");
  assert.equal(after.container.querySelectorAll(".stackmk").length, 1, "one marker");
});

test("Crushing Comet: the stack marker shows on the other healer, who stands with you, once the puddles are done", () => {
  const scene = voidAgain("H1", false, { x: 50, y: 50, f: 0 }, "H2");
  const results: StepResult[] = [];
  const markerAfter = (n: number) => {
    while (results.length < n) {
      const z = stepZone(scene.steps[results.length], results);
      if (!z) throw new Error("no zone");
      const p = zoneCenter(z);
      results.push({ spot: p, correct: true, zone: z, drop: p });
    }
    const view = render(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
    const at = view.container.querySelector(".stackmk")?.getAttribute("transform");
    view.unmount();
    return at;
  };
  assert.isUndefined(markerAfter(2), "no marker during the puddles");
  const last = results[1].spot;
  const at = markerAfter(3);
  const third = results[2].spot;
  assert.notDeepEqual(third, last);
  const h2 = withYourSpot(scene.steps[2], { spot: third, zone: results[2].zone }).get("H2") ?? [0, 0];
  assert.equal(at, `translate(${round2(h2[0])} ${round2(h2[1])})`, "on H2, beside your last spot");
  assert.isUndefined(markerAfter(4), "gone once the party stacks");
});

test("Ultimate Trophy Weapons: Practice shows three weapons, the fight clock shows the ones that spawned", () => {
  const drill = practiceDrill(M11S, "m-ultimate");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "K7Q2");
  const shown = (container: HTMLElement) => container.querySelectorAll(".spawn:not(.later)");
  const practice = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
  assert.lengthOf(shown(practice.container), 3, "Practice: three show before the first hit");
  cleanup();
  for (const spawned of [0, 1, 2, 6]) {
    const { container } = render(
      <LiveArena
        scene={scene}
        quarterTurns={quarterTurns}
        results={[]}
        showLast={false}
        hint={false}
        clock={{ boss: null, runner: null, spawned }}
      />,
    );
    const weapons = [...shown(container)];
    assert.lengthOf(weapons, spawned, `${spawned} spawned`);
    // Each one comes in as it spawns, with no wait of its own.
    for (const w of weapons) assert.equal((w as SVGElement).style.animationDelay, "", "no animation delay");
    cleanup();
  }
});

test("Ecliptic Stampede: your tether shows from the tether step, follows you to the corner, and never reads as stretched", () => {
  const drill = practiceDrill(M11S, "m-ecl-towers");
  const { scene } = buildPattern(drill, "H1", "K7Q2");
  const results: StepResult[] = [];
  const answer = () => {
    const st = scene.steps[results.length];
    const z = stepZone(st, results);
    if (!z) throw new Error("no zone");
    const p = st.stand ?? zoneCenter(z);
    results.push({ spot: p, correct: true, zone: z, drop: null });
    return p;
  };
  const { container, rerender } = render(<LiveArena scene={scene} quarterTurns={0} results={results} showLast={false} hint={false} />);
  // The start, under the boss, the tower: no tether yet.
  for (let i = 0; i < 3; i++) {
    assert.isNull(screen.queryByLabelText(/^Tether/), `no tether before step ${i + 1}`);
    answer();
    rerender(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast={false} hint={false} />);
  }
  // The tether step is asked: the tether runs from its portal to you in your tower.
  assert.ok(screen.getByLabelText("Tether"));
  const corner = answer();
  rerender(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
  assert.ok(screen.getByLabelText("Tether"));
  assert.isNull(screen.queryByLabelText(/^Tether, /), "never stretched or not stretched");
  const cord = container.querySelector(".tether line");
  assert.deepEqual(
    [cord?.getAttribute("x2"), cord?.getAttribute("y2")],
    corner.map((v) => String(round2(v))),
    "it follows you to the corner",
  );
});

test("Arena Split: Lineup: the arena splits only once you answer where you stand for Flatliner", () => {
  const drill = practiceDrill(M11S, "m-split-line");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "K7Q2");
  const z = stepZone(scene.steps[0], []);
  if (!z) throw new Error("no zone");
  const { container, rerender } = render(
    <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />,
  );
  assert.isNull(container.querySelector(".voidr"), "whole before Flatliner");
  rerender(
    <LiveArena
      scene={scene}
      quarterTurns={quarterTurns}
      results={[{ spot: zoneCenter(z), correct: true, zone: z, drop: null }]}
      showLast
      hint={false}
    />,
  );
  assert.isNotNull(container.querySelector(".voidr"), "split once Flatliner went off");
});

test("Arcadion Avalanche: the towers go once they go off, and the platform he throws once he slams", () => {
  const scene = avalancheScene("H1", "west", "north", "east", "north");
  const results: StepResult[] = [];
  const view = (n: number) => {
    while (results.length < n) {
      const z = stepZone(scene.steps[results.length], results);
      if (!z) throw new Error("no zone");
      results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: null });
    }
    const { container, unmount } = render(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
    const seen = { towers: container.querySelectorAll(".tower").length, floors: container.querySelectorAll("rect.floor").length };
    unmount();
    return seen;
  };
  assert.deepEqual(view(0), { towers: 4, floors: 2 });
  assert.deepEqual(view(1), { towers: 0, floors: 2 }, "the towers went off");
  assert.deepEqual(view(2), { towers: 0, floors: 1 }, "the east platform is gone");
});

test("an attack the fight draws on the floor is clipped to the arena, as the ground is", () => {
  const { scene, quarterTurns } = afterFirstJump();
  const { container } = render(
    <LiveArena
      scene={scene}
      quarterTurns={quarterTurns}
      results={[]}
      showLast={false}
      hint={false}
      clock={{ boss: null, runner: null, floor: <g data-testid="trail" /> }}
    />,
  );
  const ground = container.querySelector('[data-layer="ground"]');
  assert.ok(ground?.querySelector('[data-testid="trail"]'), "in the ground layer");
  assert.match(ground?.getAttribute("clip-path") ?? "", /^url\(#/);
});

test("Comet: a spread marker shows on every player once the puddles are done, and goes once you spread", () => {
  const scene = voidAgain("H1", true, { x: 50, y: 50, f: 0 });
  const results: StepResult[] = [];
  const markersAfter = (n: number) => {
    while (results.length < n) {
      const z = stepZone(scene.steps[results.length], results);
      if (!z) throw new Error("no zone");
      const p = zoneCenter(z);
      results.push({ spot: p, correct: true, zone: z, drop: p });
    }
    const view = render(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
    const spots = [...view.container.querySelectorAll("circle.target")].map((c) => [c.getAttribute("cx"), c.getAttribute("cy")]);
    view.unmount();
    return spots;
  };
  assert.lengthOf(markersAfter(2), 0, "no markers during the puddles");
  const spots = markersAfter(3);
  const third = results[2].spot;
  assert.lengthOf(spots, 8, "on every player");
  assert.deepInclude(spots, [String(round2(third[0])), String(round2(third[1]))], "yours on your last spot");
  assert.lengthOf(markersAfter(4), 0, "they go once you spread");
});

/** Where each player's mark stands on the arena, by its name. */
function marksOn(container: HTMLElement): Map<string, [number, number]> {
  return new Map(
    [...container.querySelectorAll(".mk text")].map((t) => [
      t.textContent ?? "",
      [Number(t.getAttribute("x")), Number(t.getAttribute("y"))],
    ]),
  );
}

test("Void Stardust into the weapons: after Comet, no tank or melee mark stays on its spread spot", () => {
  const scene = voidIntoWeapons("H1", true, buildAssault2("H1"));
  const results: StepResult[] = [];
  const marksAfter = (n: number) => {
    while (results.length < n) {
      const z = stepZone(scene.steps[results.length], results);
      if (!z) throw new Error("no zone");
      const p = zoneCenter(z);
      results.push({ spot: p, correct: true, zone: z, drop: scene.steps[results.length].drop ? p : null });
    }
    const view = render(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
    const marks = marksOn(view.container);
    view.unmount();
    return marks;
  };
  const fixed = spreadMarks().flatMap((o) => (o.t === "mark" ? [[o.label, [round2(o.x), round2(o.y)]] as const] : []));
  // Comet is asked (step 4): the tanks and melee are already on their spots.
  const asked = marksAfter(4);
  for (const [l, p] of fixed) assert.deepEqual(asked.get(l), p, `${l} on its spread spot while Comet is asked`);
  // Comet and the first weapon are answered: they have moved on to the weapon.
  const later = marksAfter(6);
  for (const [l, p] of fixed) assert.notDeepEqual(later.get(l), p, `${l} left its spread spot`);
  assert.lengthOf(
    [...later.keys()].filter((l) => l !== "H1"),
    7,
    "every other player shows",
  );
});

test("Meteorain: Second Set: both healers carry a meteor marker from the markers until the drop", () => {
  const drill = practiceDrill(M11S, "m-meteor-2");
  const scene = drill.build("H1", null);
  const results: StepResult[] = [];
  const markersAfter = (n: number) => {
    while (results.length < n) {
      const z = stepZone(scene.steps[results.length], results);
      if (!z) throw new Error("no zone");
      results.push({ spot: zoneCenter(z), correct: true, zone: z, drop: null });
    }
    const view = render(<LiveArena scene={scene} quarterTurns={0} results={[...results]} showLast hint={false} />);
    const at = screen.queryAllByLabelText("Meteor marker").map((m) => m.getAttribute("transform"));
    view.unmount();
    return at;
  };
  assert.deepEqual(markersAfter(0), [], "no marker before the healers go under the boss");
  const held = markersAfter(1);
  const you = results[0].spot;
  assert.equal(held.length, 2, "yours and the other healer's");
  assert.include(held, `translate(${round2(you[0])} ${round2(you[1])})`, "yours is on you");
  assert.deepEqual(markersAfter(2), [], "gone once the meteors drop");
});

test("Practice: before your first click your own mark stands at your rest spot, like the others", () => {
  const drill = practiceDrill(M11S, "m-hb");
  const { scene, quarterTurns } = buildPattern(drill, "H1", "K7Q2");
  const { rerender } = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
  const mine = screen.getByText("H1").closest("g.start");
  const [x, y] = restSpot("H1", scene.boss ?? { x: 50, y: 50, f: 0 }, M11S.arena);
  assert.equal(mine?.getAttribute("transform"), `translate(${round2(x)} ${round2(y)})`, "on your rest spot");
  assert.ok(screen.getByText("H2"), "with the others");
  const z = stepZone(scene.steps[0], []);
  if (!z) throw new Error("no zone");
  rerender(
    <LiveArena
      scene={scene}
      quarterTurns={quarterTurns}
      results={[{ spot: zoneCenter(z), correct: true, zone: z, drop: null }]}
      showLast
      hint={false}
    />,
  );
  assert.isNull(screen.queryByText("H1"), "after your click, your answer shows instead");
});

test("Practice: before your first click every mechanic shows your own mark once", () => {
  for (const drill of DRILLS)
    for (const role of (["H1", "H2", "MT", "OT"] as const).filter((x) => drillFor(drill, x)))
      for (const code of ["K7Q2", "5MPA", "ZZ99"]) {
        const { scene, quarterTurns } = buildPattern(drill, role, code);
        if (!scene.party) continue;
        render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
        assert.lengthOf(screen.queryAllByText(role), 1, `${drill.id} ${role} ${code}`);
        cleanup();
      }
});

test("Meteorain: Last Line Stack: the tethers and their portals are gone once they hit", () => {
  // The last tethers hit at the third Foregone Fatality, before the fourth Line Stack's answer is
  // due. From then on, through Triple Tyrannhilation, no tether or portal is on the arena.
  const drill = practiceDrill(M11S, "m-meteor-4");
  for (const role of rolesOf(M11S, drill.id))
    eachOf(CODES.slice(0, 8), (code) => {
      const { scene, quarterTurns } = buildPattern(drill, role, code);
      const results: StepResult[] = [];
      scene.steps.forEach((st, i) => {
        // While the first step is asked, the tethers are there to take or to see.
        const name = `${role} step ${i + 1}`;
        for (const showLast of i === 0 ? [false] : [true, false]) {
          const { container, unmount } = render(
            <LiveArena scene={scene} quarterTurns={quarterTurns} results={[...results]} showLast={showLast} hint={false} />,
          );
          // A portal has no name of its own, so it is found by its class.
          const tethers = screen.queryAllByLabelText(/^Tether/).length,
            portals = container.querySelectorAll(".portal").length;
          if (i === 0) assert.isAbove(tethers, 0, `${name}: the tethers show`);
          else {
            assert.equal(tethers, 0, `${name}: no tether`);
            assert.equal(portals, 0, `${name}: no portal`);
          }
          unmount();
        }
        const z = stepZone(st, results);
        if (!z) throw new Error(`${name}: no zone`);
        results.push({ spot: st.stand ?? zoneCenter(z), correct: true, zone: z, drop: null });
      });
    });
});

type Rocks = Map<string, "whole" | "broken">;

/** The rocks LiveArena draws with these props, each by its spot in METEOR_ROCKS, whole or broken
    (cracked or burning). */
function drawnRocks(props: LiveArenaProps): Rocks {
  const { container, unmount } = render(<LiveArena {...props} />);
  const spots = Object.entries(METEOR_ROCKS);
  const nameOf = (ps: Element[]): string => {
    const pts = ps.flatMap((p) => (p.getAttribute("points") ?? "").split(" ").map((xy) => xy.split(",").map(Number)));
    const c = [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
    const near = spots.find(([, [x, y]]) => Math.hypot(x - c[0], y - c[1]) < 1);
    return near ? near[0] : `${round2(c[0])},${round2(c[1])}`;
  };
  const out = new Map<string, "whole" | "broken">();
  for (const p of container.querySelectorAll("polygon.rock")) out.set(nameOf([p]), "whole");
  for (const g of container.querySelectorAll("g.rock.broken")) out.set(nameOf([...g.querySelectorAll("polygon")]), "broken");
  // A burning rock (a Line Stack broke it) counts as broken too: it must never be whole again.
  for (const g of container.querySelectorAll("g.rock.burning")) out.set(nameOf([...g.querySelectorAll("polygon")]), "broken");
  unmount();
  return out;
}

/** Follows the rocks over the pictures of one fight or drill: a rock drawn broken is never drawn
    whole again, and once it has left the arena it never comes back. */
function rockWatch(name: string): (now: Rocks, when: string) => void {
  const seen = new Map<string, "whole" | "broken" | "left">();
  return (now, when) => {
    for (const [rock, st] of now) {
      const before = seen.get(rock);
      assert.notEqual(before, "left", `${name}, ${when}: the ${rock} rock came back after it left`);
      if (before === "broken") assert.equal(st, "broken", `${name}, ${when}: the broken ${rock} rock is whole again`);
      seen.set(rock, st);
    }
    for (const [rock, st] of seen) if (st === "broken" && !now.has(rock)) seen.set(rock, "left");
  };
}

/** How long the last rock of the SW row stays after the third Shockwave cracks it: the app's
    choice (no source says), as long as that segment runs on after its last hit. */
const ROW_END_STAYS = 3;
/** When each Meteorain rock is on the floor, from cactbot: it lands with its set's Cosmic Kiss and
    leaves when it explodes (Explosion) or when the next Shockwave clears it. */
const ON_FLOOR: readonly (readonly [keyof typeof METEOR_ROCKS, number, number])[] = [
  ["ne", cactbot("Cosmic Kiss"), cactbot("Explosion", 3)],
  ["sw", cactbot("Cosmic Kiss"), cactbot("Shockwave", 2)],
  ["nw", cactbot("Cosmic Kiss", 2), cactbot("Explosion", 4)],
  ["sw2", cactbot("Cosmic Kiss", 2), cactbot("Shockwave", 3)],
  ["sw3", cactbot("Cosmic Kiss", 3), cactbot("Shockwave", 3) + ROW_END_STAYS],
  ["ne2", cactbot("Cosmic Kiss", 3), cactbot("Explosion", 5)],
];

test(
  "the full fight: every Meteorain rock shows from when it lands until it leaves, and a broken one never shows whole again, for every pick and role",
  () => {
    // The player's frames through Meteorain and Triple Tyrannhilation, drawn each time the view
    // changes. Most picks leave Meteorain as it is, so a frame drawn before is not drawn again,
    // and a fight whose stretch is the same as one played before for its role is not played again.
    const drawn = new Map<string, Rocks>(),
      played = new Set<string>();
    const start = cactbot("Cosmic Kiss") - 1,
      end = cactbot("Shockwave", 3) + ROW_END_STAYS + 2;
    for (const role of READY_ROLES)
      for (const row of CHOICE_ROWS)
        for (const [value] of row.options) {
          const fight = M11S.fullFight.build(role, CODES[0], { ...RANDOM, [row.key]: value });
          // The stretch: every mechanic on the arena in it, and every rock.
          const stretch = JSON.stringify([
            role,
            fight.segs.filter((seg) => seg.from < end && seg.due[seg.due.length - 1] + RESULT_HOLD > start),
            fight.rocks,
          ]);
          if (played.has(stretch)) continue;
          played.add(stretch);
          const name = `${role}, ${row.key} ${value}`;
          const check = rockWatch(name);
          const s = newFightState("watch", fight);
          seek(s, start);
          let key = "",
            now: Rocks = new Map();
          // Each frame: every rock on the floor is drawn, in the picture of the last view change.
          const onFloor = (when: string): void => {
            for (const [rock, from, to] of ON_FLOOR)
              if (s.t > from + 0.01 && s.t < to - 0.01) assert.isTrue(now.has(rock), `${name}, ${when}: the ${rock} rock is missing`);
          };
          while (s.t < end) {
            tickFight(s, 0.05, 1);
            const v = viewOf(s);
            if (v.key === key) {
              onFloor(`t=${s.t.toFixed(2)}`);
              continue;
            }
            key = v.key;
            const props = { scene: v.scene, quarterTurns: v.quarterTurns, results: v.results, showLast: v.showLast, hint: false };
            const same = JSON.stringify([v.scene.overlays, v.scene.steps.map((st) => st.reveal), v.results, v.showLast, v.quarterTurns]);
            const rocks = drawn.get(same) ?? drawnRocks(props);
            drawn.set(same, rocks);
            check(rocks, `t=${s.t.toFixed(2)}`);
            now = rocks;
            onFloor(`t=${s.t.toFixed(2)}`);
          }
        }
  },
  MANY_FIGHTS_TIMEOUT,
);

test("Practice: Meteorain: Last Line Stack: a rock a Shockwave broke never shows whole again, while asked or reviewed", () => {
  const drill = practiceDrill(M11S, "m-meteor-4");
  for (const role of rolesOf(M11S, drill.id)) {
    const { scene, quarterTurns } = buildPattern(drill, role, CODES[0]);
    const results: StepResult[] = [];
    // Each step asked, then answered: the way a try goes, and the way the review chips step through it.
    const check = rockWatch(role);
    scene.steps.forEach((st, i) => {
      for (const showLast of i === 0 ? [false] : [true, false]) {
        check(
          drawnRocks({ scene, quarterTurns, results: [...results], showLast, hint: false }),
          `step ${i + 1}${showLast ? ", answer shown" : ""}`,
        );
      }
      const z = stepZone(st, results);
      if (!z) throw new Error(`${role} step ${i + 1}: no zone`);
      results.push({ spot: st.stand ?? zoneCenter(z), correct: true, zone: z, drop: null });
    });
    for (const showLast of [true, false]) {
      check(drawnRocks({ scene, quarterTurns, results, showLast, hint: false }), `done${showLast ? ", answer shown" : ""}`);
    }
  }
});

test("Practice: Meteorain: Last Line Stack: the Line Stack cracks the NE rock, which explodes with the next step", () => {
  const drill = practiceDrill(M11S, "m-meteor-4");
  for (const role of rolesOf(M11S, drill.id)) {
    const { scene, quarterTurns } = buildPattern(drill, role, CODES[0]);
    const st = scene.steps[0];
    const z = stepZone(st, []);
    if (!z) throw new Error(`${role}: no zone`);
    const results: StepResult[] = [{ spot: st.stand ?? zoneCenter(z), correct: true, zone: z, drop: null }];
    // The answer: cracked. The next step asked: its explosion, with the rock's pieces in it.
    assert.equal(drawnRocks({ scene, quarterTurns, results, showLast: true, hint: false }).get("ne2"), "broken", role);
    const { container, unmount } = render(
      <LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast={false} hint={false} />,
    );
    assert.equal(container.querySelectorAll("g.burst").length, 1, role);
    unmount();
    // The Line Stack's answer says how long until it explodes: from cactbot.
    if (partyOf(role).jobType !== "Tank")
      assert.include(
        st.answer,
        `It explodes ${(cactbot("Explosion", 5) - cactbot("Fearsome Fireball", 4)).toFixed(1)} seconds later: walk out.`,
        role,
      );
  }
});

test("Meteorain: in Practice, a tank's tether runs to its rock until the tank takes it, then to the tank", () => {
  // Each tether by its portal: where its cord ends.
  const endsOf = (props: LiveArenaProps): Map<string, number[]> => {
    const { container, unmount } = render(<LiveArena {...props} />);
    const cords = new Map(
      [...container.querySelectorAll("g.tether line.cord")].map((c) => {
        const n = (a: string): number => Number(c.getAttribute(a));
        return [`${n("x1")},${n("y1")}`, [n("x2"), n("y2")]];
      }),
    );
    unmount();
    return cords;
  };
  let takenAtStart = 0;
  const near = (a: readonly number[] | undefined, b: readonly number[]): boolean =>
    a !== undefined && Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.02;
  for (const id of ["m-meteor-2", "m-meteor-3"]) {
    const drill = practiceDrill(M11S, id);
    for (const role of ["MT", "OT"] as const)
      eachOf(CODES.slice(0, 8), (code) => {
        const { scene, quarterTurns } = buildPattern(drill, role, code);
        const lines = scene.tethers?.take?.lines ?? [];
        assert.lengthOf(lines, 2, `${id} ${role}: both tethers`);
        const props = { scene, quarterTurns, hint: false };
        // While you are asked, each runs to its rock, unless its tank starts in its path: a tether
        // takes whoever stands in it, so it is theirs from the start.
        const asked = endsOf({ ...props, results: [], showLast: false });
        const others = partyStart(scene, quarterTurns, M11S.arena);
        for (const l of lines) {
          const start = l.by === role ? youStart(scene, quarterTurns, M11S.arena) : others.get(l.by);
          const end = takeTetherEnd(l, start ?? undefined);
          if (end !== l.rock) takenAtStart++;
          assert.ok(near(asked.get(`${round2(l.portal.x)},${round2(l.portal.y)}`), end), `${id} ${role}: ${l.by}'s runs to ${end}`);
        }
        // Once you answer on your tether, it runs to you, and the other tank's to them.
        const st = scene.steps[0],
          z = stepZone(st, []);
        if (!z) throw new Error(`${id}: no zone`);
        const p = st.stand ?? zoneCenter(z);
        const answered = endsOf({ ...props, results: [{ spot: p, correct: true, zone: z, drop: null }], showLast: true });
        for (const l of lines) {
          const spot = l.by === role ? p : st.party?.[l.by];
          if (!Array.isArray(spot)) throw new Error(`${id} ${role}: ${l.by} has no spot of their own`);
          assert.ok(
            near(answered.get(`${round2(l.portal.x)},${round2(l.portal.y)}`), spot),
            `${id} ${role}: ${l.by}'s tether ends at ${l.by}`,
          );
        }
      });
  }
  // These codes include a second set where the OT starts in their tether's path.
  assert.isAbove(takenAtStart, 0, "no tether is taken from the start");
});
