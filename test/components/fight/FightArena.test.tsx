// The arena of the full fight (FightArena): the run and the player, on the made-up
// test fight. M11S's own moments are in test/data/fights/m11s/fightArena.test.tsx.
import { act, cleanup, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightArena } from "../../../src/components/fight/FightArena";
import { FightFrameContext, FightFrames } from "../../../src/hooks/useFightFrame";
import { type FightMode, type FightState, newFightState, partyRoutesOf, playerAt, seek, tickFight, viewOf } from "../../../src/lib/fight";
import { ROLE_NAMES } from "../../../src/lib/party";
import type { FightSeg, Hit, Role, TakeTether } from "../../../src/types";
import { ENGINE_FIGHTS } from "../../fights";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { nearDrawn } from "../../points";
import { render, renderOnClock } from "../../render";

/** The test fight on the clock for a role, paused. */
const clockOf = (mode: FightMode, role: Role = "H1"): FightState =>
  newFightState(mode, TEST_FIGHT.fullFight.build(role, "K7Q2", {}), { paused: true });

/** The full fight a moment into its first mechanic. */
function firstMechanic(mode: FightMode) {
  const s = clockOf(mode);
  seek(s, s.fight.segs[0].from + 0.1);
  return viewOf(s);
}

/** The first mechanic of the fight that has `has`. */
function segWith(s: FightState, has: (seg: FightSeg) => unknown): FightSeg {
  const seg = s.fight.segs.find(has);
  if (!seg) throw new Error("the test fight has no such mechanic");
  return seg;
}

/** The arena of the player at fight time t, after the frame that fills in the correct moves the
    seek jumped over. Returns the page's body; the next call cleans it up. */
function arenaAt(s: FightState, t: number, role: Role = "H1"): HTMLElement {
  cleanup();
  seek(s, t);
  tickFight(s, 0, 1);
  const frame = renderOnClock(
    <FightArena view={viewOf(s)} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
  );
  frame(s);
  return document.body;
}

test("in the run, the arena's name says that a click picks where you stand", () => {
  render(<FightArena view={firstMechanic("run")} you="H1" correctLabel pickSpot hit={null} replay={0} onPointClick={() => {}} />);
  assert.ok(screen.getByRole("img", { name: "Arena map. Click where you stand." }));
});

test("on the player, a click pauses, so the arena's name does not ask for one", () => {
  render(
    <FightArena
      view={firstMechanic("watch")}
      you="H1"
      correctLabel={false}
      pickSpot={false}
      hit={null}
      replay={0}
      onPointClick={() => {}}
    />,
  );
  assert.ok(screen.getByRole("img", { name: "Arena map." }));
});

test("your head marker rides on your marker while its step is asked", () => {
  const s = clockOf("watch");
  const seg = segWith(s, (x) => x.scene.headMark?.you);
  const stepIndex = seg.scene.headMark?.stepIndex ?? 0;
  const onYou = (t: number): number => arenaAt(s, t).querySelectorAll(".runner .target").length;
  if (stepIndex > 0) assert.equal(onYou(seg.from + 0.1), 0, "none before its step");
  assert.equal(onYou(seg.due[stepIndex] - 0.1), 1, "on your marker while its step is asked");
  assert.equal(onYou(seg.due[stepIndex] + 0.1), 0, "gone once its step hits");
});

test("a hit with an area flashes only its area; one without flashes the whole floor", () => {
  const draw = (hit: Hit) =>
    render(
      <FightArena
        view={firstMechanic("run")}
        you="H1"
        correctLabel
        pickSpot
        hit={{ n: 1, hit, at: [50, 50], tanks: { MT: [50, 30], OT: [50, 20] } }}
        replay={0}
        onPointClick={() => {}}
      />,
    ).container.querySelector(".hitfx");
  const tower = draw({ time: 10, name: "Test Tower", kind: "shared", cat: "spot", area: { c: [30, 40], r: 8 } });
  assert.equal(tower?.tagName.toLowerCase(), "circle");
  assert.deepEqual([tower?.getAttribute("cx"), tower?.getAttribute("cy"), tower?.getAttribute("r")], ["30", "40", "8"]);
  cleanup();
  const floor = draw({ time: 10, name: "Test Raidwide", kind: "raid", cat: "raid" });
  assert.equal(floor?.tagName.toLowerCase(), "rect");
  assert.deepEqual([floor?.getAttribute("width"), floor?.getAttribute("height")], ["100", "100"]);
});

test("a bait circle the size of the attack is on your marker until the bait hits", () => {
  const s = clockOf("watch");
  const seg = segWith(s, (x) => x.scene.steps.some((st) => st.bait != null));
  const i = seg.scene.steps.findIndex((st) => st.bait != null);
  const baitAt = (t: number) => [...arenaAt(s, t).querySelectorAll(".runner .bait")];
  const before = baitAt(seg.due[i] - 0.1);
  assert.equal(before.length, 1, "the circle is on you before the bait");
  assert.equal(Number(before[0].getAttribute("r")), seg.scene.steps[i].bait);
  assert.equal(baitAt(seg.due[i] + 0.1).length, 0, "it goes when the bait hits");
});

test.each(ENGINE_FIGHTS)("$id: the other players show in every mechanic of the fight", (fight) => {
  const s = newFightState("watch", fight.fullFight.build("H1", "K7Q2", fight.fullFight.random), { paused: true });
  for (const seg of s.fight.segs) {
    seek(s, seg.from + 0.1);
    const { container, unmount } = render(
      <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
      { fight },
    );
    const names = [...container.querySelectorAll(".party .mk text")].map((t) => t.textContent ?? "");
    unmount();
    assert.sameMembers(names, ["MT", "OT", "H2", "M1", "M2", "R1", "R2"], seg.title);
  }
});

/** The tethers the fight clock shows, each from its portal to its player end. */
function shownTethers(container: HTMLElement, where: string): { from: number[]; to: number[] }[] {
  return [...container.querySelectorAll(`${where} g.tether`)]
    .filter((g) => g.parentElement?.style.display !== "none")
    .map((g) => {
      const cord = g.querySelector("line.cord"),
        n = (a: string): number => Number(cord?.getAttribute(a));
      return { from: [n("x1"), n("y1")], to: [n("x2"), n("y2")] };
    });
}
/** Where each other player's marker is, from its transform. */
function partyMarks(container: HTMLElement): Map<string, number[]> {
  return new Map(
    [...container.querySelectorAll(".party > g[transform]")].map((g) => [
      g.querySelector(".mk text")?.textContent ?? "",
      (g.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [],
    ]),
  );
}

/** Whether a player at p stands on a tether they take: within onLineWithin of its line, between its
    portal and its rock. */
function onLine(l: TakeTether, p: readonly number[]): boolean {
  const a = [l.portal.x, l.portal.y],
    d = [l.rock[0] - a[0], l.rock[1] - a[1]],
    len = Math.hypot(d[0], d[1]),
    v = [p[0] - a[0], p[1] - a[1]];
  const along = (v[0] * d[0] + v[1] * d[1]) / len;
  return along >= 0 && along <= len && Math.abs(v[0] * d[1] - v[1] * d[0]) / len <= l.onLineWithin;
}

test("every tethered player's tether follows their marker, and all go when they resolve", () => {
  for (const mode of ["watch", "run"] as const) {
    const s = clockOf(mode);
    const tethered = s.fight.segs.filter((x) => x.scene.tethers?.party);
    assert.isNotEmpty(tethered, "the test fight has the others' tethers");
    for (const seg of tethered) {
      const others = Object.entries(seg.scene.tethers?.party ?? {});
      const tethersAt = (t: number) => {
        const container = arenaAt(s, t);
        return { party: shownTethers(container, ".party"), mine: shownTethers(container, ".runner"), marks: partyMarks(container) };
      };
      // Over the mechanic, each other tethered player's tether runs from their portal to their marker.
      for (const t of [seg.from + 0.5, (seg.from + seg.due[0]) / 2, seg.due[0] - 0.1]) {
        const { party, mine, marks } = tethersAt(t);
        assert.equal(party.length, others.length, `${mode} ${seg.title} at ${t}: the others' tethers`);
        for (const [who, portal] of others) {
          const at = marks.get(who);
          assert.ok(at, `${who} is drawn`);
          assert.ok(
            party.some((c) => nearDrawn(c.from, portal) && nearDrawn(c.to, at)),
            `${mode} ${seg.title} at ${t}: ${who}'s tether runs from their portal to their marker`,
          );
        }
        assert.equal(mine.length, seg.scene.tethers?.you ? 1 : 0, `${mode} ${seg.title}: yours`);
      }
      // The tethers resolve as their step hits: none is left after that hit.
      const resolve = seg.scene.tethers?.resolveStep;
      if (resolve != null) {
        const { party, mine } = tethersAt(seg.due[resolve] + 0.5);
        assert.equal(party.length + mine.length, 0, `${mode} ${seg.title}: the tethers are gone once they resolve`);
      }
    }
  }
});

/** Where your moving marker is, from its transform. */
const youMark = (container: HTMLElement): number[] =>
  (container.querySelector(".runner > g[transform]")?.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];

test("a taken tether ends at its player while they stand on it, and at its rock before", () => {
  let held = 0,
    toRock = 0;
  for (const role of ROLE_NAMES) {
    const s = clockOf("watch", role);
    const segs = s.fight.segs.filter((x) => x.scene.tethers?.take && x.tethers);
    assert.isNotEmpty(segs, `${role}: the test fight has a taken tether`);
    for (const seg of segs) {
      const lines = seg.scene.tethers?.take?.lines ?? [];
      const { from, until } = seg.tethers ?? { from: 0, until: 0 };
      const tethersAt = (t: number) => {
        const container = arenaAt(s, t, role);
        return { cords: shownTethers(container, ""), marks: partyMarks(container), me: youMark(container) };
      };
      const name = `${role} ${seg.title}`;
      // Over the mechanic, each tether runs from its portal to its player once they stand on its
      // line, and to its rock until then.
      for (let t = from + 0.5; t < until; t += 1) {
        const { cords, marks, me } = tethersAt(t);
        for (const l of lines) {
          const cord = cords.find((c) => nearDrawn(c.from, [l.portal.x, l.portal.y]));
          assert.ok(cord, `${name} at ${t}: ${l.by}'s tether shows`);
          const holder = l.by === role ? me : marks.get(l.by);
          assert.ok(holder, `${name} at ${t}: ${l.by} is drawn`);
          if (!cord || !holder) continue;
          if (onLine(l, holder)) {
            held++;
            assert.ok(nearDrawn(cord.to, holder), `${name} at ${t}: ${l.by}'s tether ends at ${l.by}, not at the rock`);
          } else {
            toRock++;
            assert.ok(nearDrawn(cord.to, l.rock), `${name} at ${t}: ${l.by} is not on it yet, so it runs on to the rock`);
          }
        }
      }
      const shownAt = (t: number) => tethersAt(t).cords.some((c) => lines.some((l) => nearDrawn(c.from, [l.portal.x, l.portal.y])));
      if (from - 0.1 >= seg.from) assert.isFalse(shownAt(from - 0.1), `${name}: no tethers before they show`);
      assert.isTrue(shownAt(from + 0.1), `${name}: the tethers show from their time`);
      assert.isFalse(shownAt(until + 0.1), `${name}: the tethers are gone once they hit`);
    }
  }
  assert.isAbove(held, 0, "a player holds their tether");
  assert.isAbove(toRock, 0, "a tether runs to its rock before its player takes it");
});

test("in the run, another player's taken tether runs to its rock until you answer", () => {
  for (const role of ROLE_NAMES) {
    const s = clockOf("run", role);
    const segs = s.fight.segs.filter((x) => x.scene.tethers?.take && x.tethers);
    assert.isNotEmpty(segs, `${role}: the test fight has a taken tether`);
    for (const seg of segs) {
      // No answer yet: the others stay where they were, off the tether's line.
      const cords = shownTethers(arenaAt(s, (seg.tethers?.until ?? 0) - 0.5, role), "");
      for (const l of seg.scene.tethers?.take?.lines ?? []) {
        const cord = cords.find((c) => nearDrawn(c.from, [l.portal.x, l.portal.y]));
        assert.ok(cord && nearDrawn(cord.to, l.rock), `${role} ${seg.title}: ${l.by}'s tether still runs to its rock`);
      }
    }
  }
});

test("each other player's mark is drawn where they stand, so a player who stands still never moves", () => {
  for (const role of ROLE_NAMES) {
    // One arena for the whole fight, as on Watch: the clock moves, and the arena draws each frame.
    cleanup();
    const s = clockOf("watch", role),
      routes = partyRoutesOf(s),
      frames = new FightFrames(),
      arena = () => (
        <FightFrameContext value={frames}>
          <FightArena view={viewOf(s)} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />
        </FightFrameContext>
      ),
      { rerender } = render(arena());
    for (let t = 0; t < s.fight.end; t += 0.5) {
      seek(s, t);
      tickFight(s, 0, 1);
      rerender(arena());
      act(() => {
        frames.run(s);
      });
      const marks = partyMarks(document.body);
      assert.equal(marks.size, 7, `${role} at ${t}: the other seven players`);
      for (const [who, p] of marks) assert.isTrue(nearDrawn(p, playerAt(s, who as Role, routes)), `${role} at ${t}: ${who}`);
    }
  }
}, 60_000);
