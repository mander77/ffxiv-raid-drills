// The arena of the full fight (FightArena) on Pressure: the run and the player.
import { cleanup, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightArena } from "../../../src/components/pressure/FightArena";
import { TOWER_R } from "../../../src/data/fights/m11s/attacks";
import { cactbot } from "../../../src/data/fights/m11s/sources";
import { type FightMode, newFightState, seek, tickFight, viewOf } from "../../../src/lib/fight";
import { SLOT_NAMES } from "../../../src/lib/party";
import { newCode } from "../../../src/lib/random";
import type { TakeTether } from "../../../src/types";
import { CODES } from "../../codes";
import { buildFight } from "../../m11s";
import { render, renderOnClock } from "../../render";

/** The full fight a moment into its first mechanic. */
function firstMechanic(mode: FightMode) {
  const s = newFightState(mode, buildFight("H1", "K7Q2"), { paused: true });
  seek(s, s.fight.segs[0].from + 0.1);
  return viewOf(s);
}

test("in the run, the arena's name says that a click picks where you stand", () => {
  render(<FightArena view={firstMechanic("run")} slot="H1" correctLabel pickSpot hit={null} replay={0} onPointClick={() => {}} />);
  assert.ok(screen.getByRole("img", { name: "Arena map. Click where you stand." }));
});

test("on the player, a click pauses, so the arena's name does not ask for one", () => {
  render(
    <FightArena
      view={firstMechanic("watch")}
      slot="H1"
      correctLabel={false}
      pickSpot={false}
      hit={null}
      replay={0}
      onPointClick={() => {}}
    />,
  );
  assert.ok(screen.getByRole("img", { name: "Arena map." }));
});

test("Massive Meteor: the stack marker is on its player until the stack, on your marker when it is yours", () => {
  const seen = new Set<boolean>();
  for (let i = 0; i < 200 && seen.size < 2; i++) {
    const s = newFightState("watch", buildFight("H1", newCode()), { paused: true });
    const seg = s.fight.segs.find((x) => x.title === "Massive Meteor");
    const head = seg?.scene.headMark;
    if (!seg || !head) throw new Error("Massive Meteor has no stack marker");
    seek(s, seg.from + 0.1);
    const { container, unmount } = render(
      <FightArena view={viewOf(s)} slot="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
    );
    const marks = [...container.querySelectorAll(".stackmk")];
    assert.equal(marks.length, 1, "one stack marker");
    assert.equal(Boolean(marks[0].closest(".runner")), head.you, head.you ? "on your marker" : "on the other player");
    if (!head.you)
      assert.ok(
        [...container.querySelectorAll(".mk text")].some((t) => t.textContent === head.on.label),
        `${head.on.label} is drawn`,
      );
    seen.add(head.you);
    unmount();
  }
  assert.equal(seen.size, 2, "the marker goes on you in some fights and on someone else in others");
});

test("Meteorain: Second Set: your meteor marker rides on your marker, the other healer's beside you, until the drop", () => {
  const s = newFightState("watch", buildFight("H1", "K7Q2"), { paused: true });
  const seg = s.fight.segs.find((x) => x.title === "Meteorain: Second Set");
  if (!seg) throw new Error("no Your Meteor");
  const markersAt = (t: number) => {
    seek(s, t);
    // The next frame fills in the correct moves the seek jumped over.
    tickFight(s, 0, 1);
    const { container, unmount } = render(
      <FightArena view={viewOf(s)} slot="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
    );
    const marks = screen.queryAllByLabelText("Meteor marker").map((m) => (m.closest(".runner") ? "you" : "other"));
    const h2 = [...container.querySelectorAll(".mk text")].some((t) => t.textContent === "H2");
    unmount();
    return { marks, h2 };
  };
  assert.deepEqual(markersAt(seg.due[0] - 0.5).marks, [], "none before the markers");
  const held = markersAt(seg.due[0] + 0.5);
  assert.sameMembers(held.marks, ["you", "other"], "yours on your marker, and the other healer's");
  assert.ok(held.h2, "H2 is drawn");
  assert.deepEqual(markersAt(seg.due[1] + 0.5).marks, [], "gone once the meteors drop");
});

test("a Heartbreak Kick hit flashes only its tower, not the whole floor", () => {
  const fight = buildFight("H1", "K7Q2");
  const kick = fight.hits.find((h) => h.name === "Heartbreak Kick 1");
  assert.ok(kick);
  const { container } = render(
    <FightArena
      view={firstMechanic("run")}
      slot="H1"
      correctLabel
      pickSpot
      hit={{ n: 1, hit: kick, at: [50, 50], tanks: { MT: [50, 30], OT: [50, 20] } }}
      replay={0}
      onPointClick={() => {}}
    />,
  );
  const flash = container.querySelector(".hitfx");
  assert.equal(flash?.tagName.toLowerCase(), "circle");
  assert.deepEqual([flash?.getAttribute("cx"), flash?.getAttribute("cy"), flash?.getAttribute("r")], ["50", "50", String(TOWER_R)]);
});

test("Void Stardust: a puddle-sized bait circle is on your marker until the first puddle drops", () => {
  const s = newFightState("watch", buildFight("H1", "K7Q2"), { paused: true });
  const voids = s.fight.segs.filter((seg) => seg.scene.steps.some((st) => st.bait != null));
  assert.equal(voids.length, 2, "both Void Stardusts");
  for (const seg of voids) {
    const i = seg.scene.steps.findIndex((st) => st.bait != null);
    const baitAt = (t: number) => {
      seek(s, t);
      tickFight(s, 0, 1); // gives the answers due by then
      const { container, unmount } = render(
        <FightArena view={viewOf(s)} slot="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
      );
      const circles = [...container.querySelectorAll(".runner .bait")];
      unmount();
      return circles;
    };
    const before = baitAt(seg.due[i] - 0.1);
    assert.equal(before.length, 1, `${seg.title}: the circle is on you before the first puddle`);
    assert.equal(Number(before[0].getAttribute("r")), seg.scene.steps[i].bait);
    assert.equal(baitAt(seg.due[i] + 0.1).length, 0, `${seg.title}: it goes when the first puddle drops`);
  }
});

test("the other players show in every mechanic of the fight", () => {
  const s = newFightState("watch", buildFight("H1", "K7Q2"), { paused: true });
  for (const seg of s.fight.segs) {
    seek(s, seg.from + 0.1);
    const { container, unmount } = render(
      <FightArena view={viewOf(s)} slot="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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
const near = (a: readonly number[], b: readonly number[]): boolean => Math.abs(a[0] - b[0]) < 0.02 && Math.abs(a[1] - b[1]) < 0.02;

test("Arena Split: every tethered player's tether follows their marker, and all go when they resolve", () => {
  for (const mode of ["watch", "run"] as const) {
    const s = newFightState(mode, buildFight("H1", "K7Q2"), { paused: true });
    const tethered = s.fight.segs.filter((x) => x.scene.partyTethers);
    assert.equal(tethered.length, 4, "both towers and both rounds");
    for (const seg of tethered) {
      const others = Object.entries(seg.scene.partyTethers ?? {});
      const tethersAt = (t: number) => {
        seek(s, t);
        tickFight(s, 0, 1);
        const frame = renderOnClock(
          <FightArena view={viewOf(s)} slot="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
        );
        frame(s);
        const container = document.body as HTMLElement;
        const out = { party: shownTethers(container, ".party"), mine: shownTethers(container, ".runner"), marks: partyMarks(container) };
        cleanup();
        return out;
      };
      // Over the mechanic, each other tethered player's tether runs from their portal to their marker.
      for (const t of [seg.from + 0.5, (seg.from + seg.due[0]) / 2, seg.due[0] - 0.1]) {
        const { party, mine, marks } = tethersAt(t);
        assert.equal(party.length, others.length, `${mode} ${seg.title} at ${t}: the others' tethers`);
        for (const [who, portal] of others) {
          const at = marks.get(who);
          assert.ok(at, `${who} is drawn`);
          assert.ok(
            party.some((c) => near(c.from, portal) && near(c.to, at)),
            `${mode} ${seg.title} at ${t}: ${who}'s tether runs from their portal to their marker`,
          );
        }
        assert.equal(mine.length, seg.scene.tether ? 1 : 0, `${mode} ${seg.title}: yours`);
      }
      // A round's tethers resolve as their lines go off: none is left after that hit.
      const resolve = seg.scene.tethersResolve;
      if (resolve != null) {
        const { party, mine } = tethersAt(seg.due[resolve] + 0.5);
        assert.equal(party.length + mine.length, 0, `${mode} ${seg.title}: the tethers are gone once they resolve`);
      }
    }
  }
});

/** Whether a player at p stands on a tether they take: within its reach of its line, between its
    portal and its rock. */
function onLine(l: TakeTether, p: readonly number[]): boolean {
  const a = [l.portal.x, l.portal.y],
    d = [l.rock[0] - a[0], l.rock[1] - a[1]],
    len = Math.hypot(d[0], d[1]),
    v = [p[0] - a[0], p[1] - a[1]];
  const along = (v[0] * d[0] + v[1] * d[1]) / len;
  return along >= 0 && along <= len && Math.abs(v[0] * d[1] - v[1] * d[0]) / len <= l.reach;
}
/** The tanks who are not on their tether yet as it hits, so it still runs to its rock. With this
    code the OT holds its third tether in the north until the NW rock explodes, and its last tether
    runs to the SW row's end: the OT gets there just after the tether hits, played as the OT or seen
    from the MT. A question for the owner. */
const KNOWN_LATE = ["MT 2222 Meteorain: Last Line Stack OT", "OT 2222 Meteorain: Last Line Stack OT"];
/** Which Foregone Fatality, and which cactbot tethers line, each Meteorain set's tethers are. */
const SET_OF: Record<string, number | undefined> = { "Meteorain: Second Set": 1, "Meteorain: Third Set": 2 };
/** Where your moving marker is, from its transform. */
const youMark = (container: HTMLElement): number[] =>
  (container.querySelector(".runner > g[transform]")?.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];

test("Meteorain: a tether a tank takes ends at that tank, not at the rock, until it hits", () => {
  const late: string[] = [];
  let held = 0;
  for (const slot of SLOT_NAMES)
    for (const code of CODES.slice(0, 3)) {
      const s = newFightState("watch", buildFight(slot, code), { paused: true });
      const segs = s.fight.segs.filter((x) => x.scene.takeTethers);
      assert.lengthOf(segs, 3, "the second, third and last sets");
      for (const seg of segs) {
        const lines = seg.scene.takeTethers?.lines ?? [];
        const resolve = seg.scene.tethersResolve;
        const tethersAt = (t: number) => {
          seek(s, t);
          tickFight(s, 0, 1);
          const frame = renderOnClock(
            <FightArena view={viewOf(s)} slot={slot} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
          );
          frame(s);
          const container = document.body as HTMLElement;
          const out = { cords: shownTethers(container, ""), marks: partyMarks(container), me: youMark(container) };
          cleanup();
          return out;
        };
        const name = `${slot} ${code} ${seg.title}`;
        // The second and third sets' tethers come at cactbot's tethers line and hit at Foregone
        // Fatality, for every role. The last set's have no tethers line: they go with its step.
        const n = SET_OF[seg.title];
        const hit = n ? cactbot("Foregone Fatality", n) : resolve != null ? seg.due[resolve] : undefined;
        // Just before the hit, each tank stands on its tether, which runs from its portal to them.
        const { cords, marks, me } = tethersAt((hit ?? seg.due[seg.due.length - 1]) - 0.1);
        for (const l of lines) {
          const cord = cords.find((c) => near(c.from, [l.portal.x, l.portal.y]));
          assert.ok(cord, `${name}: ${l.by}'s tether shows`);
          const holder = l.by === slot ? me : marks.get(l.by);
          assert.ok(holder, `${name}: ${l.by} is drawn`);
          if (!cord || !holder) continue;
          if (onLine(l, holder)) {
            held++;
            assert.ok(near(cord.to, holder), `${name}: ${l.by}'s tether ends at ${l.by}, not at the rock`);
          } else {
            late.push(`${name} ${l.by}`);
            assert.ok(near(cord.to, l.rock), `${name}: ${l.by} is not on it yet, so it runs on to the rock`);
          }
        }
        const shownAt = (t: number) => tethersAt(t).cords.some((c) => lines.some((l) => near(c.from, [l.portal.x, l.portal.y])));
        if (n) {
          const from = cactbot("--tethers--", n);
          if (from - 0.1 >= seg.from) assert.isFalse(shownAt(from - 0.1), `${name}: no tethers before cactbot's tethers line`);
          assert.isTrue(shownAt(from + 0.1), `${name}: the tethers show from cactbot's tethers line`);
        }
        // They go when they hit.
        if (hit != null) assert.isFalse(shownAt(hit + 0.1), `${name}: the tethers are gone once they hit`);
      }
    }
  assert.isAbove(held, 100, "the tanks hold their tethers");
  assert.deepEqual(late, KNOWN_LATE, "a tank who is not on its tether as it hits");
});

test("Meteorain: in the run, the other tank's tether runs to its rock until you answer", () => {
  for (const slot of ["MT", "OT"] as const) {
    const s = newFightState("run", buildFight(slot, "K7Q2"), { paused: true });
    for (const seg of s.fight.segs.filter((x) => x.scene.takeTethers && x.scene.tethersResolve === 0)) {
      seek(s, seg.due[0] - 0.5);
      tickFight(s, 0, 1);
      const frame = renderOnClock(
        <FightArena view={viewOf(s)} slot={slot} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
      );
      frame(s);
      const cords = shownTethers(document.body as HTMLElement, "");
      cleanup();
      for (const l of seg.scene.takeTethers?.lines ?? []) {
        const cord = cords.find((c) => near(c.from, [l.portal.x, l.portal.y]));
        assert.ok(cord && near(cord.to, l.rock), `${slot} ${seg.title}: ${l.by}'s tether still runs to its rock`);
      }
    }
  }
});
