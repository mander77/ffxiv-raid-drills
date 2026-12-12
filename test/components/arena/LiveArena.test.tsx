// The live arena's rules: its name, the labels, your own mark, the tethers, the head marker and
// the rocks on the fight clock, on the made-up test fight, and those every fight shares on each one
// (ENGINE_FIGHTS). M11S's own cases are in test/data/fights/m11s/liveArena.test.tsx.
import { cleanup, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, describe, test } from "vitest";
import { LiveArena, type LiveArenaProps } from "../../../src/components/arena/LiveArena";
import { newFightState, seek, tickFight, viewOf } from "../../../src/lib/fight";
import { isPoint, round2, takeTetherEnd, zoneCenter } from "../../../src/lib/geometry";
import { READY_ROLES } from "../../../src/lib/party";
import { partyStart, youStart } from "../../../src/lib/partyRoute";
import { buildPattern, drillFor, drillsFor } from "../../../src/lib/practice";
import { practiceDrill } from "../../../src/lib/reference";
import { restSpot } from "../../../src/lib/rest";
import { stepZone } from "../../../src/lib/scoring";
import type { Role, Scene, StepResult } from "../../../src/types";
import { CODES } from "../../codes";
import { ENGINE_FIGHTS } from "../../fights";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";
import { rolesOf } from "../../roles";

/** A test fight drill's pattern for a role. The test fight has no random parts: any code builds it. */
const patternOf = (id: string, role: Role = "H1") => buildPattern(practiceDrill(TEST_FIGHT, id), role, CODES[0]);

/** Each step of a scene answered correctly, up to step n: at the step's spot, or the middle of its zone. */
function answered(scene: Scene, n: number): StepResult[] {
  const results: StepResult[] = [];
  while (results.length < n) {
    const st = scene.steps[results.length],
      z = stepZone(st, results);
    if (!z) throw new Error(`step ${results.length + 1}: no zone`);
    const p = st.stand ?? zoneCenter(z);
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  }
  return results;
}

/** Where each player's mark stands on the arena, by its name. */
function marksOn(container: HTMLElement): Map<string, [number, number]> {
  return new Map(
    [...container.querySelectorAll(".mk text")].map((t) => [
      t.textContent ?? "",
      [Number(t.getAttribute("x")), Number(t.getAttribute("y"))],
    ]),
  );
}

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

// The rules every fight shares, on each one (ENGINE_FIGHTS): the first mechanic H1 plays.
describe.each(ENGINE_FIGHTS)("$id", (fight) => {
  /** Draws ui in the fight. */
  const draw = (ui: ReactNode) => render(ui, { fight });
  /** The pattern of the first mechanic H1 plays. */
  const first = () => buildPattern(drillsFor(fight.drills, "H1")[0], "H1", CODES[0]);

  test("the Correct spot label stays out of the boss's ring", () => {
    const { scene, quarterTurns } = first();
    const { container } = draw(<LiveArena scene={scene} quarterTurns={quarterTurns} results={answered(scene, 1)} showLast hint={false} />);
    const label = screen.getByText("Correct spot");
    const box = label.parentElement?.querySelector("rect");
    const ring = container.querySelector(".ring")?.closest("g[transform]");
    const [bx, by] = (ring?.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
    const x = Number(box?.getAttribute("x")),
      y = Number(box?.getAttribute("y")),
      w = Number(box?.getAttribute("width")),
      h = Number(box?.getAttribute("height"));
    // The label box's nearest point to the boss is outside his hitbox ring.
    const nx = Math.max(x, Math.min(bx, x + w)),
      ny = Math.max(y, Math.min(by, y + h));
    assert.isAbove(Math.hypot(nx - bx, ny - by), fight.arena.hitbox);
  });

  test("the arena's name says that a click picks where you stand, only when it does", () => {
    const { scene, quarterTurns } = first();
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

  test("Practice: before your first click your own mark stands at your rest spot, like the others", () => {
    const { scene, quarterTurns } = first();
    const { rerender } = draw(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
    const mine = screen.getByText("H1").closest("g.start");
    const [x, y] = restSpot("H1", scene.boss ?? { x: 50, y: 50, f: 0 }, fight.arena);
    assert.equal(mine?.getAttribute("transform"), `translate(${round2(x)} ${round2(y)})`, "on your rest spot");
    assert.ok(screen.getByText("H2"), "with the others");
    rerender(<LiveArena scene={scene} quarterTurns={quarterTurns} results={answered(scene, 1)} showLast hint={false} />);
    assert.isNull(screen.queryByText("H1"), "after your click, your answer shows instead");
  });

  test("Practice: before your first click every mechanic shows your own mark once", () => {
    for (const drill of fight.drills)
      for (const role of READY_ROLES.filter((x) => drillFor(drill, x)))
        for (const code of CODES.slice(0, 3)) {
          const { scene, quarterTurns } = buildPattern(drill, role, code);
          if (!scene.party) continue;
          draw(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />);
          assert.lengthOf(screen.queryAllByText(role), 1, `${drill.id} ${role} ${code}`);
          cleanup();
        }
  });
});

test("an attack the fight draws on the floor is clipped to the arena, as the ground is", () => {
  const { scene, quarterTurns } = patternOf("t-spread");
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

test("a tether of yours follows you, red until it is stretched, and the others' show lighter", () => {
  // H1 starts 20 units from their portal, the stretch distance, and their platform spot is closer.
  const { scene, quarterTurns } = patternOf("t-split");
  const portal = scene.tethers?.you?.portal;
  if (!portal) throw new Error("no tether");
  const { container, rerender } = render(
    <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />,
  );
  const mine = () => tethersOn(container).find((c) => samePoint(c.from, portal));
  assert.equal(mine()?.name, "Tether, stretched", "at the start");
  assert.isFalse(mine()?.other, "yours is drawn in full");
  const results = answered(scene, 1);
  rerender(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast hint={false} />);
  assert.equal(mine()?.name, "Tether, not stretched", "on your platform spot");
  assert.ok(samePoint(mine()?.to ?? [], results[0].spot), "it runs to you");
  assert.lengthOf(
    tethersOn(container).filter((c) => c.other),
    7,
    "each other player's",
  );
});

test("every tethered player has a tether from their portal to their mark, at every step", () => {
  const drill = practiceDrill(TEST_FIGHT, "t-split");
  for (const role of rolesOf(TEST_FIGHT, drill.id)) {
    const { scene, quarterTurns } = buildPattern(drill, role, CODES[0]),
      others = scene.tethers?.party ?? {};
    assert.isNotEmpty(Object.keys(others), `${role}: the others' tethers`);
    const results: StepResult[] = [];
    const { container, rerender, unmount } = render(
      <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />,
    );
    for (;;) {
      rerender(<LiveArena scene={scene} quarterTurns={quarterTurns} results={[...results]} showLast={results.length > 0} hint={false} />);
      const marks = marksOn(container),
        cords = tethersOn(container);
      for (const [who, portal] of Object.entries(others)) {
        const at = marks.get(who);
        assert.ok(at, `${role}: ${who} is drawn`);
        assert.ok(
          cords.some((c) => samePoint(c.from, portal) && samePoint(c.to, at) && c.other),
          `${role} after ${results.length} answers: ${who}'s lighter tether runs from their portal to their mark`,
        );
      }
      assert.equal(new Set(cords.map((c) => c.from.join())).size, cords.length, `${role}: one tether to each portal`);
      if (results.length === scene.steps.length) break;
      results.push(...answered(scene, results.length + 1).slice(results.length));
    }
    unmount();
  }
});

test("a fixed tether follows you and never reads as stretched, nor does a tether a player takes", () => {
  const { scene, quarterTurns } = patternOf("t-look");
  const { container, rerender } = render(
    <LiveArena scene={scene} quarterTurns={quarterTurns} results={[]} showLast={false} hint={false} />,
  );
  const portal = scene.tethers?.you?.portal;
  if (!portal) throw new Error("no tether");
  for (let n = 0; n <= scene.steps.length; n++) {
    const results = answered(scene, n);
    rerender(<LiveArena scene={scene} quarterTurns={quarterTurns} results={results} showLast={n > 0} hint={false} />);
    assert.lengthOf(screen.getAllByLabelText("Tether"), 2, `after ${n} answers: yours and the one a player takes`);
    assert.isNull(screen.queryByLabelText(/^Tether, /), `after ${n} answers: never stretched or not stretched`);
    const last = results.at(-1);
    if (last) {
      const mine = tethersOn(container).find((c) => samePoint(c.from, portal));
      assert.ok(samePoint(mine?.to ?? [], last.spot), `after ${n} answers: it follows you`);
    }
  }
});

test("a tether a player takes runs to its rock until they take it, then to them", () => {
  // Each tether by its portal: where its cord ends.
  const endsOf = (props: LiveArenaProps): Map<string, number[]> => {
    const { container, unmount } = render(<LiveArena {...props} />);
    const cords = new Map(tethersOn(container).map((c) => [`${c.from[0]},${c.from[1]}`, c.to]));
    unmount();
    return cords;
  };
  for (const role of READY_ROLES) {
    const { scene, quarterTurns } = patternOf("t-look", role);
    const lines = scene.tethers?.take?.lines ?? [];
    assert.isNotEmpty(lines, `${role}: a tether to take`);
    const props = { scene, quarterTurns, hint: false };
    // While the first step is asked, each runs to its rock, unless its player starts on its line.
    const asked = endsOf({ ...props, results: [], showLast: false });
    const others = partyStart(scene, quarterTurns, TEST_FIGHT.arena);
    for (const l of lines) {
      const start = l.by === role ? youStart(scene, quarterTurns, TEST_FIGHT.arena) : others.get(l.by);
      const end = takeTetherEnd(l, start ?? undefined);
      assert.ok(samePoint(asked.get(`${round2(l.portal.x)},${round2(l.portal.y)}`) ?? [], end), `${role}: ${l.by}'s runs to ${end}`);
    }
    // Once the step that puts its player on its line is answered, it runs to them.
    const taken = scene.steps.findIndex((st) => lines.every((l) => Array.isArray(st.party?.[l.by])));
    const results = answered(scene, taken + 1);
    const after = endsOf({ ...props, results, showLast: true });
    for (const l of lines) {
      const spot = scene.steps[taken].party?.[l.by];
      if (!isPoint(spot)) throw new Error(`${role}: ${l.by} has no spot of their own`);
      assert.notDeepEqual(spot, l.rock, `${role}: ${l.by} does not stand on the rock`);
      assert.ok(
        samePoint(after.get(`${round2(l.portal.x)},${round2(l.portal.y)}`) ?? [], spot),
        `${role}: ${l.by}'s tether ends at ${l.by}`,
      );
    }
  }
});

test("a spread marker on you shows while its step is asked, on your mark, and goes once you answer it", () => {
  const { scene, quarterTurns } = patternOf("t-look");
  const head = scene.headMark;
  if (!head) throw new Error("no head marker");
  const stepIndex = head.stepIndex ?? 0;
  const markersAfter = (n: number) => {
    const view = render(<LiveArena scene={scene} quarterTurns={quarterTurns} results={answered(scene, n)} showLast={n > 0} hint={false} />);
    const spots = [...view.container.querySelectorAll("circle.target")].map((c) => [c.getAttribute("cx"), c.getAttribute("cy")]);
    view.unmount();
    return spots;
  };
  for (let n = 0; n < stepIndex; n++) assert.lengthOf(markersAfter(n), 0, `none before its step, after ${n} answers`);
  assert.deepEqual(markersAfter(stepIndex), [[String(round2(head.on.x)), String(round2(head.on.y))]], "yours, on you");
  assert.lengthOf(markersAfter(stepIndex + 1), 0, "gone once you answer");
});

type Rocks = Map<string, "whole" | "broken">;

/** The rocks LiveArena draws with these props, each by its spot, whole or broken (cracked or
    burning). */
function drawnRocks(props: LiveArenaProps): Rocks {
  const { container, unmount } = render(<LiveArena {...props} />);
  const nameOf = (ps: Element[]): string => {
    const pts = ps.flatMap((p) => (p.getAttribute("points") ?? "").split(" ").map((xy) => xy.split(",").map(Number)));
    return `${Math.round(pts.reduce((a, p) => a + p[0], 0) / pts.length)},${Math.round(pts.reduce((a, p) => a + p[1], 0) / pts.length)}`;
  };
  const out: Rocks = new Map();
  for (const p of container.querySelectorAll("polygon.rock")) out.set(nameOf([p]), "whole");
  for (const g of container.querySelectorAll("g.rock.broken, g.rock.burning"))
    out.set(nameOf([...g.querySelectorAll("polygon")]), "broken");
  unmount();
  return out;
}

test("the full fight: every rock shows from when it lands until it leaves, and a broken one never shows whole again", () => {
  for (const role of READY_ROLES) {
    const fight = TEST_FIGHT.fullFight.build(role, CODES[0], {});
    const rocks = fight.rocks ?? [];
    assert.isNotEmpty(rocks, "the test fight has a rock on the clock");
    /** Each rock's spot, with when it lands and when it leaves. */
    const spans = new Map<string, [number, number]>();
    for (const r of rocks) {
      const name = `${Math.round(r.rock[0])},${Math.round(r.rock[1])}`;
      const [from, to] = spans.get(name) ?? [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
      spans.set(name, r.state === "gone" ? [from, r.at] : [Math.min(from, r.at), to]);
    }
    const first = Math.min(...rocks.map((r) => r.at)),
      last = Math.max(...rocks.map((r) => r.at));
    const s = newFightState("watch", fight);
    seek(s, first - 1);
    let key = "",
      now: Rocks = new Map();
    const seen = new Map<string, "whole" | "broken" | "left">();
    while (s.time < last + 2) {
      tickFight(s, 0.05, 1);
      const v = viewOf(s);
      const when = `${role}, t=${s.time.toFixed(2)}`;
      if (v.key !== key) {
        key = v.key;
        now = drawnRocks({ scene: v.scene, quarterTurns: v.quarterTurns, results: v.results, showLast: v.showLast, hint: false });
        for (const [rock, st] of now) {
          const before = seen.get(rock);
          assert.notEqual(before, "left", `${when}: the ${rock} rock came back after it left`);
          if (before === "broken") assert.equal(st, "broken", `${when}: the broken ${rock} rock is whole again`);
          seen.set(rock, st);
        }
        for (const [rock, st] of seen) if (st === "broken" && !now.has(rock)) seen.set(rock, "left");
      }
      for (const [rock, [from, to]] of spans)
        if (s.time > from + 0.01 && s.time < to - 0.01) assert.isTrue(now.has(rock), `${when}: the ${rock} rock is missing`);
    }
  }
});
