// The arena of the full fight (FightArena) on Pressure: the run and the player.
import { cleanup, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FightArena } from "../../../src/components/pressure/FightArena";
import { TOWER_R } from "../../../src/data/fights/m11s/attacks";
import { type FightMode, newFightState, seek, tickFight, viewOf } from "../../../src/lib/fight";
import { newCode } from "../../../src/lib/random";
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
