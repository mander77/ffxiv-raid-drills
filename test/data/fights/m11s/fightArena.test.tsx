// M11S's own moments on the full fight's arena (FightArena): Assault Evolved's facing arrow,
// Massive Meteor's stack marker, the meteor markers, Heartbreak Kick's tower flash, Void Stardust's bait circle, the Arena Split's
// tethers and Meteorain's Fatality tethers. The arena's rules for every fight are in
// test/components/fight/FightArena.test.tsx.
import { cleanup, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { assert, test } from "vitest";
import { FightArena } from "../../../../src/components/fight/FightArena";
import { M11S } from "../../../../src/data/fights/m11s";
import { TOWER_R } from "../../../../src/data/fights/m11s/attacks";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
import { YOU_HALF } from "../../../../src/lib/drawSizes";
import { coversFacing, facingAsked } from "../../../../src/lib/facing";
import { FAN_MAX } from "../../../../src/lib/fanMarks";
import { type FightMode, newFightState, partyRoutesOf, playerAt, seek, tickFight, viewOf, youAt } from "../../../../src/lib/fight";
import { dist } from "../../../../src/lib/geometry";
import { ROLE_NAMES } from "../../../../src/lib/party";
import { stackSpot } from "../../../../src/lib/partyRoute";
import type { Point, TakeTether } from "../../../../src/types";
import { CODES, everyPattern } from "../../../codes";
import { buildFight } from "../../../m11s";
import { closestApart, HALF_MARK, nearDrawn } from "../../../points";
import { render as renderIn, renderOnClock as renderOnClockIn } from "../../../render";

/** Draws ui in M11S. */
const render = (ui: ReactNode) => renderIn(ui, { fight: M11S });

/** Draws ui in M11S inside a fight clock; the test runs a frame with the function it returns. */
const renderOnClock = (ui: ReactNode) => renderOnClockIn(ui, M11S);

/** The full fight a moment into its first mechanic. */
function firstMechanic(mode: FightMode) {
  const s = newFightState(mode, buildFight("H1", "K7Q2"), { paused: true });
  seek(s, s.fight.segs[0].from + 0.1);
  return viewOf(s);
}

test("Assault Evolved: from his turn until you answer, the marks over his arrow fade, on the player and in the run", () => {
  const ring = M11S.arena.hitbox;
  const fadedSeen: Record<FightMode, number> = { watch: 0, run: 0 };
  for (const mode of ["watch", "run"] as const)
    for (const role of ROLE_NAMES)
      for (const code of CODES.slice(0, 2)) {
        const s = newFightState(mode, buildFight(role, code), { paused: true });
        const si = s.fight.segs.findIndex((x) => x.title === "Assault Evolved");
        const seg = s.fight.segs[si];
        if (!seg?.turn) throw new Error("Assault Evolved has no turn");
        let drawn = "";
        let frame = (_: typeof s): void => {};
        for (let t = seg.turn.at; t < seg.due[0]; t += 0.5) {
          seek(s, t);
          // The next frame fills in the correct moves the seek jumped over.
          tickFight(s, 0, 1);
          const view = viewOf(s);
          if (view.key !== drawn) {
            cleanup();
            frame = renderOnClock(
              <FightArena view={view} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
            );
            drawn = view.key;
          }
          frame(s);
          const boss = facingAsked(seg.scene.steps[s.results[si].length], view.boss);
          for (const who of ROLE_NAMES) {
            // The mark's wrapper moves with the clock, and fades: your own wraps your mark on its disc.
            const mark = [...document.querySelectorAll(who === role ? ".runner .you" : ".party .mk")].find((m) => m.textContent === who);
            // Where the mark is drawn: a mark drawn over the arrow fades (yours never slides).
            const drawnAt =
              who === role
                ? youAt(s).at
                : (mark?.parentElement
                    ?.getAttribute("transform")
                    ?.match(/-?[\d.]+/g)
                    ?.map(Number) as Point);
            const hides = boss !== null && coversFacing(drawnAt, boss, ring, who === role ? YOU_HALF : undefined);
            assert.equal(mark?.parentElement?.hasAttribute("data-faded"), hides, `${mode}, ${role}, code ${code}, at ${t}: ${who}`);
            if (hides) fadedSeen[mode]++;
          }
        }
        cleanup();
      }
  assert.isAbove(fadedSeen.watch, 0, "on the player, some mark stands over the arrow");
  assert.isAbove(fadedSeen.run, 0, "in the run, some mark stands over the arrow");
});

test("Massive Meteor: the stack marker is on its player until the stack, on your marker when it is yours", () => {
  const seen = new Set<boolean>();
  const massive = (code: string) => buildFight("H1", code).segs.find((x) => x.title === "Massive Meteor");
  // One fight with the marker on you, and one with it on another player.
  for (const code of everyPattern(2, (c) => massive(c)?.scene.headMark?.you)) {
    const s = newFightState("watch", buildFight("H1", code), { paused: true });
    const seg = s.fight.segs.find((x) => x.title === "Massive Meteor");
    const head = seg?.scene.headMark;
    if (!seg || !head) throw new Error("Massive Meteor has no stack marker");
    seek(s, seg.from + 0.1);
    const { container, unmount } = render(
      <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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
      <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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
      you="H1"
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
        <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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
      <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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

test("Arena Split: every tethered player's tether follows their marker, and all go when they resolve", () => {
  for (const mode of ["watch", "run"] as const) {
    const s = newFightState(mode, buildFight("H1", "K7Q2"), { paused: true });
    const tethered = s.fight.segs.filter((x) => x.scene.tethers?.party);
    assert.equal(tethered.length, 4, "both towers and both rounds");
    for (const seg of tethered) {
      const others = Object.entries(seg.scene.tethers?.party ?? {});
      const tethersAt = (t: number) => {
        seek(s, t);
        tickFight(s, 0, 1);
        const frame = renderOnClock(
          <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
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
            party.some((c) => nearDrawn(c.from, portal) && nearDrawn(c.to, at)),
            `${mode} ${seg.title} at ${t}: ${who}'s tether runs from their portal to their marker`,
          );
        }
        assert.equal(mine.length, seg.scene.tethers?.you ? 1 : 0, `${mode} ${seg.title}: yours`);
      }
      // A round's tethers resolve as their lines go off: none is left after that hit.
      const resolve = seg.scene.tethers?.resolve;
      if (resolve != null) {
        const { party, mine } = tethersAt(seg.due[resolve] + 0.5);
        assert.equal(party.length + mine.length, 0, `${mode} ${seg.title}: the tethers are gone once they resolve`);
      }
    }
  }
});

test("Arena Split: in your tether round, a portal at the picture's edge says your portal's half, until the tethers resolve", () => {
  // Watch the Correct Moves: your marker stands on your platform, as in the run once you answer.
  // The run draws the same marker (Runner).
  const s = newFightState("watch", buildFight("H1", "K7Q2"), { paused: true });
  // Your round with a tether: your portal is on the other platform's side, off the picture.
  const seg = s.fight.segs.find((x) => x.scene.tethers?.you && x.scene.steps.length > 1);
  const portal = seg?.scene.tethers?.you?.portal;
  const resolve = seg?.scene.tethers?.resolve;
  if (!seg || !portal || resolve == null) throw new Error("no tether round");
  const half = portal[1] < 50 ? "north" : "south";
  const edgeAt = (t: number) => {
    seek(s, t);
    tickFight(s, 0, 1);
    const frame = renderOnClock(
      <FightArena view={viewOf(s)} you="H1" correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
    );
    // The first frame picks the platform to frame, the next lands the arena on it, and the
    // next draws the mark at that frame's edge.
    for (let i = 0; i < 3; i++) frame(s);
    const edge = screen.getByLabelText(`Your portal, ${half} half`, { selector: "g" });
    const out = { shown: edge.style.display !== "none", at: edge.getAttribute("transform") };
    cleanup();
    return out;
  };
  for (const t of [seg.from + 0.5, seg.due[0] - 0.1, seg.due[resolve] - 0.1]) {
    const { shown, at } = edgeAt(t);
    assert.isTrue(shown, `at ${t}: the edge mark shows`);
    assert.match(at ?? "", /^translate\(/, `at ${t}: it stands on the arena`);
  }
  assert.isFalse(edgeAt(seg.due[resolve] + 0.5).shown, `it goes with the tethers`);
});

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
/** When each Meteorain set's tethers show and hit: cactbot's tethers line and Foregone Fatality.
    The last set has no tethers line: they show as the NW rock explodes (the owner, 2026-11-29). */
const SET_TIMES: Record<string, { from: number; hit: number }> = {
  "Meteorain: Second Set": { from: cactbot("--tethers--"), hit: cactbot("Foregone Fatality") },
  "Meteorain: Third Set": { from: cactbot("--tethers--", 2), hit: cactbot("Foregone Fatality", 2) },
  "Meteorain: Last Line Stack": { from: cactbot("Explosion", 4), hit: cactbot("Foregone Fatality", 3) },
};
/** Where your moving marker is, from its transform. */
const youMark = (container: HTMLElement): number[] =>
  (container.querySelector(".runner > g[transform]")?.getAttribute("transform") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];

test("Meteorain: a tether a tank takes ends at that tank, not at the rock, until it hits", () => {
  const late: string[] = [];
  let held = 0;
  for (const role of ROLE_NAMES)
    for (const code of CODES.slice(0, 3)) {
      const s = newFightState("watch", buildFight(role, code), { paused: true });
      const segs = s.fight.segs.filter((x) => x.scene.tethers?.take);
      assert.lengthOf(segs, 3, "the second, third and last sets");
      for (const seg of segs) {
        const lines = seg.scene.tethers?.take?.lines ?? [];
        const tethersAt = (t: number) => {
          seek(s, t);
          tickFight(s, 0, 1);
          const frame = renderOnClock(
            <FightArena view={viewOf(s)} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
          );
          frame(s);
          const container = document.body as HTMLElement;
          const out = { cords: shownTethers(container, ""), marks: partyMarks(container), me: youMark(container) };
          cleanup();
          return out;
        };
        const name = `${role} ${code} ${seg.title}`;
        // Each set's tethers come at their time and hit at Foregone Fatality, for every job type.
        const times = SET_TIMES[seg.title];
        assert.ok(times, `${name}: a set with tethers`);
        if (!times) continue;
        const { from, hit } = times;
        // Just before the hit, each tank stands on its tether, which runs from its portal to them.
        const { cords, marks, me } = tethersAt(hit - 0.1);
        for (const l of lines) {
          const cord = cords.find((c) => nearDrawn(c.from, [l.portal.x, l.portal.y]));
          assert.ok(cord, `${name}: ${l.by}'s tether shows`);
          const holder = l.by === role ? me : marks.get(l.by);
          assert.ok(holder, `${name}: ${l.by} is drawn`);
          if (!cord || !holder) continue;
          if (onLine(l, holder)) {
            held++;
            assert.ok(nearDrawn(cord.to, holder), `${name}: ${l.by}'s tether ends at ${l.by}, not at the rock`);
          } else {
            late.push(`${name} ${l.by}`);
            assert.ok(nearDrawn(cord.to, l.rock), `${name}: ${l.by} is not on it yet, so it runs on to the rock`);
          }
        }
        const shownAt = (t: number) => tethersAt(t).cords.some((c) => lines.some((l) => nearDrawn(c.from, [l.portal.x, l.portal.y])));
        if (from - 0.1 >= seg.from) assert.isFalse(shownAt(from - 0.1), `${name}: no tethers before they show`);
        assert.isTrue(shownAt(from + 0.1), `${name}: the tethers show from their time`);
        // They go when they hit.
        assert.isFalse(shownAt(hit + 0.1), `${name}: the tethers are gone once they hit`);
      }
    }
  assert.isAbove(held, 100, "the tanks hold their tethers");
  assert.deepEqual(late, [], "a tank who is not on its tether as it hits");
});

test("Meteorain: in the run, the other tank's tether runs to its rock until you answer", () => {
  for (const role of ["MT", "OT"] as const) {
    const s = newFightState("run", buildFight(role, "K7Q2"), { paused: true });
    for (const seg of s.fight.segs.filter((x) => x.scene.tethers?.take && x.scene.tethers?.resolve === 0)) {
      seek(s, seg.due[0] - 0.5);
      tickFight(s, 0, 1);
      const frame = renderOnClock(
        <FightArena view={viewOf(s)} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
      );
      frame(s);
      const cords = shownTethers(document.body as HTMLElement, "");
      cleanup();
      for (const l of seg.scene.tethers?.take?.lines ?? []) {
        const cord = cords.find((c) => nearDrawn(c.from, [l.portal.x, l.portal.y]));
        assert.ok(cord && nearDrawn(cord.to, l.rock), `${role} ${seg.title}: ${l.by}'s tether still runs to its rock`);
      }
    }
  }
});

test("before Void Stardust the whole party waits on the first puddle in a stack with you: every mark shows (EMKW, 1:11.7)", () => {
  for (const role of ROLE_NAMES) {
    const s = newFightState("watch", buildFight(role, "EMKW"), { paused: true });
    seek(s, 71.7);
    tickFight(s, 0, 1);
    const routes = partyRoutesOf(s);
    const spot = youAt(s).at;
    for (const who of ROLE_NAMES.filter((x) => x !== role))
      assert.ok(nearDrawn(playerAt(s, who, routes), stackSpot(who, spot)), `${role}: ${who} on their stack spot around you`);
    const frame = renderOnClock(
      <FightArena view={viewOf(s)} you={role} correctLabel={false} pickSpot={false} hit={null} replay={0} onPointClick={() => {}} />,
    );
    frame(s);
    const others = [...document.querySelectorAll(".party > g[transform]")].map(
      (g): Point =>
        (g
          .getAttribute("transform")
          ?.match(/-?[\d.]+/g)
          ?.map(Number) ?? []) as Point,
    );
    assert.lengthOf(others, 7, `${role}: the seven others`);
    const marks = [spot, ...others];
    assert.isAtLeast(closestApart(marks), HALF_MARK, `${role}: two marks hide each other`);
    for (const p of others) assert.isAtMost(dist(p, spot), FAN_MAX + 0.01, `${role}: near the spot they share`);
    cleanup();
  }
});
