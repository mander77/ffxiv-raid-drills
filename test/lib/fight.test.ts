import { describe, expect, test } from "vitest";
import { CROWN_STRIPS } from "../../src/data/fights/m11s/attacks";
import { cactbot, castStart } from "../../src/data/fights/m11s/sources";
import type { FightData } from "../../src/data/fights/types";
import {
  activeSeg,
  answerFightStep,
  askAt,
  askFrom,
  CAST_GO_LEAD,
  CASTS_AHEAD,
  CASTS_PAST,
  castFade,
  castOf,
  castPositions,
  castsAhead,
  clickTarget,
  countdownOf,
  type FightState,
  hitsGoneOff,
  LEAD,
  newFightState,
  partyRoutesOf,
  playerAt,
  promptOf,
  RESULT_HOLD,
  rocksAt,
  seek,
  stepGoAt,
  TELL_HOLD,
  takeTethersShown,
  tethersResolved,
  tickFight,
  viewOf,
  watchAt,
  watchQuestion,
  youAt,
} from "../../src/lib/fight";
import { GREEN_FOR } from "../../src/lib/fight/times";
import { dist } from "../../src/lib/geometry";
import { READY_SLOTS, SLOT_NAMES } from "../../src/lib/party";
import { choicesText } from "../../src/lib/pressure";
import { restOf } from "../../src/lib/rest";
import { correctRoute, MOVEMENT_SPEED, REACT, runnerAt, SHOW_DELAY, type Stop, THROW_TIME } from "../../src/lib/route";
import type { Choices, Point, RockChange, SlotName } from "../../src/types";
import { ENGINE_FIGHTS } from "../fights";
import { buildFight, MANY_FIGHTS_TIMEOUT } from "../m11s";

/** M11S's fight, for its own moments further down. */
const fight = () => buildFight("H1", "K7Q2");

/** Each fight's knockbacks, by mechanic: the only moves that throw a player faster than they walk. */
const THROWS: Record<string, readonly string[]> = {
  // Flatliner, and the towers of the Arena Split (twice) and of Arcadion Avalanche.
  m11s: ["Arena Split: Lineup", "Arena Split: First Towers", "Arena Split: Second Towers", "Arcadion Avalanche"],
  test: [],
};

/** Every value of every pick, the others Random; Random alone for a fight with no picks. */
const everyPick = (data: FightData): Choices[] => {
  const { rows, random } = data.fullFight;
  const picks = rows.flatMap((row) => row.options.map(([value]) => ({ ...random, [row.key]: value })));
  return picks.length > 0 ? picks : [random];
};

test("the player asks without telling you to click", () => {
  expect(watchQuestion("Click where the party stacks.")).toBe("Where the party stacks.");
  expect(watchQuestion("Click your pair spot.")).toBe("Your pair spot.");
  expect(watchQuestion("Which line stack do you join? Click it.")).toBe("Which line stack do you join?");
  expect(watchQuestion("The stack went off. The boss goes to the first weapon. Click where you go.")).toBe(
    "The stack went off. The boss goes to the first weapon. Where you go.",
  );
  expect(watchQuestion("Second weapon: click where you go.")).toBe("Second weapon: where you go.");
  expect(watchQuestion("Where do you bait?")).toBe("Where do you bait?");
});

// The engine's rules, on every fight and on the made-up test fight, so they cannot lean on M11S.
describe.each(ENGINE_FIGHTS)("$id", (data) => {
  const fight = () => data.fullFight.build("H1", "K7Q2", data.fullFight.random);

  describe("where the fight is", () => {
    test("a mechanic is on the arena from its start until 3 seconds after its last hit", () => {
      const f = fight();
      const seg = f.segs[0];
      const last = seg.due[seg.due.length - 1];
      expect(activeSeg(f, seg.from - 0.1)).toBe(-1);
      expect(activeSeg(f, seg.from)).toBe(0);
      expect(activeSeg(f, last + 3)).toBe(0);
    });

    test("a step is asked before its hit", () => {
      const f = fight();
      for (const seg of f.segs)
        seg.due.forEach((d, j) => {
          expect(askAt(f, seg, j)).toBeLessThan(d);
          expect(askAt(f, seg, j)).toBeGreaterThanOrEqual(seg.from);
        });
    });
  });

  describe("the run", () => {
    test("starts LEAD seconds before the first mechanic, with a 3-2-1", () => {
      const s = newFightState("run", fight());
      expect(s.t).toBeCloseTo(s.fight.segs[0].from - LEAD);
      expect(countdownOf(s)).toEqual({ n: 3, name: s.fight.segs[0].title });
    });

    test("with nothing on the floor, skips to LEAD seconds before the next mechanic", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[1];
      s.t = s.fight.segs[0].due[s.fight.segs[0].due.length - 1] + 3.5;
      s.results[0] = s.fight.segs[0].due.map(() => ({ p: [0, 0], correct: true, z: { c: [0, 0], r: 1 }, drop: null }));
      tickFight(s, 0.016, 1);
      expect(s.t).toBeGreaterThanOrEqual(seg.from - LEAD - 0.001);
      expect(s.t).toBeLessThan(seg.from);
    });

    test("a step not answered by its hit is too slow, and a click answers only once it is asked", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      s.t = seg.from;
      if (askFrom(seg, 0) > seg.from) expect(clickTarget(s)).toBe(-1);
      s.t = askFrom(seg, 0);
      expect(clickTarget(s)).toBe(0);
      s.t = seg.due[0] - 0.01;
      const tick = tickFight(s, 0.02, 1);
      expect(tick.answers[0]?.kind).toBe("slow");
      expect(s.results[0][0].missed).toBe(true);
    });

    test("a correct click counts, and the last one scores its drill", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      let last = null;
      for (let j = 0; j < seg.due.length; j++) {
        s.t = askFrom(seg, j) + 2;
        last = answerFightStep(s, 0, null);
        expect(last?.kind).toBe("correct");
      }
      expect(last?.scored).toEqual({ drill: seg.drills[0], allCorrect: true });
      expect(s.clicks).toHaveLength(0);
    });

    test("after its last click, the mechanic's last hit lands at once and the result holds", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      s.t = askFrom(seg, 0);
      for (let j = 0; j < seg.due.length; j++) answerFightStep(s, 0, null);
      tickFight(s, 0.016, 1);
      expect(s.t).toBeCloseTo(seg.due[seg.due.length - 1] - 0.05);
      s.t = seg.due[seg.due.length - 1] + RESULT_HOLD - 0.1;
      tickFight(s, 0.016, 1);
      expect(activeSeg(s.fight, s.t)).toBe(0);
    });

    test("stops at each new mechanic when asked", () => {
      const s = newFightState("run", fight(), { stops: true });
      tickFight(s, LEAD + 0.01, 1);
      expect(s.paused).toBe(true);
      expect(s.waitingForGo).toBe(true);
      expect(viewOf(s).waitingForGo).toBe(true);
    });
  });

  describe("Watch the Correct Moves", () => {
    test("answers every step correct by itself, at the given speed", () => {
      const s = newFightState("watch", fight());
      let done = false;
      for (let i = 0; i < 100_000 && !done; i++) done = tickFight(s, 0.05, 2).done;
      expect(done).toBe(true);
      for (const res of s.results) expect(res.every((r) => r.correct)).toBe(true);
    });

    test("the prompt gives the correct move, and nothing turns red", () => {
      const s = newFightState("watch", fight());
      const seg = s.fight.segs[0];
      s.t = seg.due[0] - 1;
      const p = promptOf(s);
      expect(p.text).toBe(seg.scene.steps[0].a[0]);
      expect(p.tone).toBe("ask");
      expect(p.ring?.urgent).toBe(false);
    });
  });

  describe("the markers", () => {
    // Every marker, yours and the seven others, over a whole fight: a marker never moves faster
    // than a player walks (MOVEMENT_SPEED), or it would skip from spot to spot. Only a knockback
    // throws a player faster, over THROW_TIME from its hit, and the fight's knockbacks are named in
    // THROWS. No fight teleports a player.
    const FRAME = 0.1;
    const walk = MOVEMENT_SPEED * FRAME + 1e-6;
    /** The moments of the player where a marker's run can change: a frame before and after each
        time a stop of any route shows, leaves, hits or ends its throw, and each time a rest spot
        moves, with one every second between them. Between two moments every marker stands or
        runs straight at one speed (runnerAt), so a skip shows at these moments as it would on
        every frame, at a fraction of the frames. */
    const momentsOf = (s: FightState): number[] => {
      const routes = partyRoutesOf(s),
        times = new Set<number>();
      for (let t = 0; t < s.fight.end; t++) times.add(t);
      for (const who of SLOT_NAMES)
        for (const st of (who === s.fight.slot ? s.route : routes.get(who)) ?? [])
          for (const t of [st.showAt, st.showAt + SHOW_DELAY, st.clickAt ?? st.showAt, st.hitAt, st.hitAt + REACT, st.hitAt + THROW_TIME])
            times.add(t);
      // A rest spot moves when the boss does: `since`, and REACT later the runner leaves for it.
      for (const who of SLOT_NAMES) {
        const rest = restOf(s.fight, who);
        for (const t of [...times]) {
          const { since } = rest(t);
          if (Number.isFinite(since)) for (const x of [since, since + REACT, since + THROW_TIME + REACT]) times.add(x);
        }
      }
      return [...times]
        .flatMap((t) => [t - FRAME / 2, t + FRAME / 2])
        .filter((t) => t > 0 && t < s.fight.end)
        .sort((a, b) => a - b);
    };
    /** Where each marker skips, as `step` moves the clock: who, when, how far and in which mechanic. */
    const skipsOf = (s: FightState, step: (s: FightState) => void): string[] => {
      const out: string[] = [];
      let routes = partyRoutesOf(s),
        key = "",
        throws = new Map<SlotName, Stop[]>();
      const was = new Map<SlotName, Point>();
      let then = s.t;
      while (s.t < s.fight.end) {
        // The routes change only with an answer, as on the fight screen.
        if (key !== s.results.map((r) => r.length).join() + s.route.length) {
          key = s.results.map((r) => r.length).join() + s.route.length;
          routes = partyRoutesOf(s);
          throws = new Map(
            SLOT_NAMES.map((who) => [who, ((who === s.fight.slot ? s.route : routes.get(who)) ?? []).filter((x) => x.knock)]),
          );
          for (const x of [...throws.values()].flat()) expect(THROWS[data.id]).toContain(s.fight.segs[x.si]?.title);
        }
        for (const who of SLOT_NAMES) {
          const at = playerAt(s, who, routes),
            from = was.get(who);
          const thrown = throws.get(who)?.some((x) => x.hitAt < s.t && then < x.hitAt + THROW_TIME);
          if (from && !thrown && dist(from, at) > walk * Math.max(1, (s.t - then) / FRAME))
            out.push(`${who} skips ${dist(from, at).toFixed(1)} at ${s.t.toFixed(1)} s (${s.fight.segs[activeSeg(s.fight, s.t)]?.title})`);
          was.set(who, at);
        }
        then = s.t;
        step(s);
      }
      return out;
    };

    test("on the player, every marker walks from spot to spot, for each slot and every pick", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
      // Each slot with Random picks, and each value of every pick once, played by the slots in
      // turn: every route of every slot and every pick, in a time the test run can afford.
      const cases = [
        ...READY_SLOTS.map((slot) => ({ slot, choices: data.fullFight.random })),
        ...everyPick(data).map((choices, i) => ({ slot: READY_SLOTS[i % READY_SLOTS.length], choices })),
      ];
      const skips = new Set<string>();
      for (const { slot, choices } of cases) {
        const s = newFightState("watch", data.fullFight.build(slot, "K7Q2", choices)),
          moments = momentsOf(s);
        let k = 0;
        for (const x of skipsOf(s, (st) => {
          st.t = moments[k++] ?? st.fight.end;
        }))
          skips.add(`${slot} ${choicesText(data.fullFight.rows, choices) || "random"}: ${x}`);
      }
      expect([...skips]).toEqual([]);
    });

    test("in the run, every marker walks to the spots you click, for each slot", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
      const skips = new Set<string>();
      for (const slot of READY_SLOTS) {
        const s = newFightState("run", data.fullFight.build(slot, "K7Q2", data.fullFight.random));
        const correct = new Map(correctRoute(s.fight).map((x) => [`${x.si}/${x.j}`, x.p]));
        for (const x of skipsOf(s, (st) => {
          tickFight(st, FRAME, 1);
          // You click each step's correct spot as soon as it is asked.
          const si = clickTarget(st);
          if (si >= 0) answerFightStep(st, si, correct.get(`${si}/${st.results[si].length}`) ?? null);
        }))
          skips.add(`${slot}: ${x}`);
      }
      expect([...skips]).toEqual([]);
    });
  });

  describe("the HUD", () => {
    test("the cast bar fills toward the next line", () => {
      const s = newFightState("watch", fight());
      const e = s.lines[0];
      s.t = e.t - 0.5;
      const c = castOf(s);
      expect(c.casting).toBe(true);
      expect(c.name).toBe(e.name);
      expect(c.fill).toBeGreaterThan(0);
    });

    test("the casts in view: up to 30 seconds ahead and 2 behind, in time order", () => {
      const s = newFightState("watch", fight());
      for (const t of [0, 60, 200, 400]) {
        s.t = t;
        const marks = castsAhead(s);
        for (const m of marks) {
          expect(m.left).toBeLessThanOrEqual(CASTS_AHEAD);
          expect(m.left).toBeGreaterThanOrEqual(-2);
        }
        for (let k = 1; k < marks.length; k++) expect(marks[k].left).toBeGreaterThanOrEqual(marks[k - 1].left);
      }
    });

    test("the casts in view are every line in the window, for every pick, though it looks only at those", () => {
      for (const choices of everyPick(data)) {
        const s = newFightState("watch", data.fullFight.build("H1", "K7Q2", choices));
        // castsAhead skips to the first line in view, so the lines must be in time order.
        for (let k = 1; k < s.lines.length; k++) expect(s.lines[k].t).toBeGreaterThanOrEqual(s.lines[k - 1].t);
        for (let t = -5; t < s.fight.end + 5; t += 0.7) {
          s.t = t;
          for (const past of [CASTS_PAST, 10]) {
            const every = s.lines.flatMap((e, i) => (e.t - t >= -past && e.t - t <= CASTS_AHEAD ? [i] : []));
            expect(castsAhead(s, past).map((m) => m.i)).toEqual(every);
          }
        }
      }
    });

    test("on a phone, no cast jumps onto one that went off, for every pick", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
      // The sideways strip at 375 px: CastList's "x" sizes in a 304-pixel box, and a cast's name
      // 72 pixels wide (w-18). A gone cast hides its name there, so only the names to come can meet.
      const box = 304;
      const { now, end, gap } = { now: 56, end: 12, gap: 76 };
      const nameWidth = 72;
      const step = 0.05;
      // A cast slides as the room of gone casts runs out, faster when several fade at once, but
      // well under this in one step. A jump onto a gone cast was 27 pixels or more.
      const maxMove = 12;
      for (const choices of everyPick(data)) {
        const s = newFightState("watch", data.fullFight.build("H1", "K7Q2", choices));
        let was = new Map<number, number>();
        for (let t = 0; t < s.lines[s.lines.length - 1].t + CASTS_PAST; t += step) {
          s.t = t;
          const marks = castsAhead(s);
          const places = castPositions(marks, box - end, now, gap);
          const at = new Map(marks.map((m, k) => [m.i, places[k]]));
          marks.forEach((m, k) => {
            const moved = Math.abs((was.get(m.i) ?? places[k]) - places[k]);
            if (moved > maxMove) expect.fail(`${m.name} jumps ${moved.toFixed(0)} px at ${t.toFixed(1)} s (${JSON.stringify(choices)})`);
            const next = marks[k + 1];
            if (next && m.left >= 0 && places[k + 1] - places[k] < nameWidth)
              expect.fail(`${m.name} and ${next.name} overlap at ${t.toFixed(1)} s (${JSON.stringify(choices)})`);
          });
          was = at;
        }
      }
    });
  });
});

// M11S's own moments, read from its cactbot timeline and BossMod casts.
describe("where the fight is", () => {
  test("Heartbreak Kick asks at each set's first and last hit, and its tower stays until hit 7", () => {
    const f = fight();
    const si = f.segs.findIndex((seg) => seg.title === "Heartbreak Kick");
    expect(f.segs[si].due).toEqual([
      cactbot("Heartbreak Kick 1"),
      cactbot("Heartbreak Kick 5"),
      cactbot("Heartbreak Kick 1", 2),
      cactbot("Heartbreak Kick 6"),
      cactbot("Heartbreak Kick 1", 3),
      cactbot("Heartbreak Kick 7"),
    ]);
    expect(activeSeg(f, cactbot("Heartbreak Kick 3", 3) + 0.3)).toBe(si);
    expect(activeSeg(f, cactbot("Heartbreak Kick 7") + 3)).toBe(si);
  });

  test("a weapon waits for the boss's turn", () => {
    const f = fight();
    const weapons = f.segs.find((seg) => seg.turn);
    if (!weapons?.turn) throw new Error("the fight needs a mechanic where the boss turns");
    const j = weapons.scene.steps.length - weapons.turn.hidden;
    expect(askFrom(weapons, j)).toBeCloseTo(weapons.turn.at + TELL_HOLD);
  });
});

describe("Watch the Correct Moves", () => {
  test("a step chip goes to its step, a few seconds before its correct move, back or on", () => {
    for (const from of ["start", "end"] as const) {
      const s = newFightState("watch", fight(), { paused: true });
      s.fight.segs.forEach((seg, si) => {
        if (seg.due.length < 2) return;
        seg.due.forEach((_d, j) => {
          if (from === "end") seek(s, s.fight.end);
          seek(s, stepGoAt(s.fight, seg, j));
          tickFight(s, 0, 1);
          expect(watchAt(seg, j) - s.t).toBeLessThanOrEqual(CAST_GO_LEAD);
          expect(activeSeg(s.fight, s.t)).toBe(si);
          expect(s.results[si].length, `${from}: ${seg.title}, step ${j + 1}`).toBe(j);
        });
      });
    }
  });

  test("going back forgets the answers to the hits after that moment", () => {
    const s = newFightState("watch", fight());
    seek(s, s.fight.end);
    tickFight(s, 0, 1);
    seek(s, s.fight.segs[2].from);
    s.fight.segs.forEach((seg, si) => {
      for (let j = 0; j < s.results[si].length; j++) expect(seg.due[j]).toBeLessThanOrEqual(s.fight.segs[2].from);
    });
  });
});

describe("the HUD", () => {
  test("a cast in view is the boss's own cast (BossMod: Boss->self, single-target) or a hit", () => {
    const s = newFightState("watch", fight());
    s.t = 44;
    const kind = (name: string) => castsAhead(s).find((m) => m.name === name)?.cast;
    expect(kind("Assault Evolved")).toBe(true);
    expect(kind("Assault Evolved 1")).toBe(false);
    s.t = 80;
    expect(kind("Cometite 1 drops")).toBe(true);
    expect(kind("Cometite 1")).toBe(false);
  });

  test("a hit goes off when a playing clock passes its time; a cast, a jump or a seek back does not", () => {
    const s = newFightState("watch", fight());
    s.t = 50.45;
    // Assault Evolved 1 hits at 50.4; the frame before was at 50.38.
    expect(hitsGoneOff(castsAhead(s), 50.38, 50.45).map((m) => m.name)).toEqual(["Assault Evolved 1"]);
    // The boss's cast, Assault Evolved, ends at 48.2: no flash.
    s.t = 48.25;
    expect(hitsGoneOff(castsAhead(s), 48.18, 48.25)).toEqual([]);
    // A jump of more than a second, or back in time, shows nothing go off.
    s.t = 50.45;
    expect(hitsGoneOff(castsAhead(s), 45, 50.45)).toEqual([]);
    expect(hitsGoneOff(castsAhead(s), 52, 50.45)).toEqual([]);
  });

  test("a cast sits by its time, and close casts are pushed apart", () => {
    const mark = (left: number) => ({ i: 0, name: "", t: 0, cats: [], raidwide: false, cast: false, left });
    // 330 pixels for 30 seconds after the now line at 30: 10 pixels a second.
    expect(castPositions([mark(0), mark(15), mark(30)], 330, 30, 20)).toEqual([30, 180, 330]);
    expect(castPositions([mark(5), mark(5.5)], 330, 30, 20)).toEqual([80, 100]);
  });

  test("a cast that went off keeps its room and gives it up as it fades", () => {
    const mark = (left: number) => ({ i: 0, name: "", t: 0, cats: [], raidwide: false, cast: false, left });
    // Just gone off: all its room, so the next one stays where it was pushed.
    expect(castPositions([mark(-0.001), mark(0.5)], 330, 30, 20)[1]).toBeCloseTo(50, 1);
    // Half a second into its 2-second fade: three quarters of its room.
    expect(castPositions([mark(-0.5), mark(0.5)], 330, 30, 20)).toEqual([25, 40]);
    // Gone: the next one is at its own time.
    expect(castPositions([mark(-2), mark(0.5)], 330, 30, 20)).toEqual([10, 35]);
    expect(castFade(1)).toBe(1);
    expect(castFade(-0.5)).toBe(0.75);
    expect(castFade(-3)).toBe(0);
  });
});

test("Watch the Correct Moves shows Massive Meteor's stack from its first hit until its fifth", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const si = s.fight.segs.findIndex((seg) => seg.title === "Massive Meteor");
  const seg = s.fight.segs[si];
  if (seg.firstHit == null) throw new Error("Massive Meteor has no first hit");
  expect(seg.firstHit).toBeLessThan(seg.due[0]);
  // A paused frame fills in the correct moves up to now.
  seek(s, seg.firstHit - 0.2);
  tickFight(s, 0, 1);
  expect(viewOf(s).showAnswer).toBe(false);
  for (const t of [seg.firstHit + 0.1, seg.due[0] - 0.1]) {
    seek(s, t);
    tickFight(s, 0, 1);
    const v = viewOf(s);
    expect(v.si).toBe(si);
    expect(v.showAnswer).toBe(true);
  }
});

test("Ultimate Trophy Weapons: each weapon shows on the arena from its spawn, one at a time", () => {
  for (const mode of ["run", "watch"] as const) {
    const s = newFightState(mode, fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === "Ultimate Trophy Weapons");
    const spawns = s.fight.segs[si].spawns;
    if (!spawns) throw new Error("Ultimate Trophy Weapons has no spawn times");
    const at = (t: number) => {
      seek(s, t);
      tickFight(s, 0, 1);
      return viewOf(s);
    };
    expect(at(s.fight.segs[si].from + 0.05).spawned).toBe(0);
    spawns.forEach((t, i) => {
      expect(at(t - 0.05).spawned, `just before weapon ${i + 1}`).toBe(i);
      const v = at(t + 0.05);
      expect(v.si).toBe(si);
      expect(v.spawned, `weapon ${i + 1}`).toBe(i + 1);
    });
  }
  // Other mechanics show their weapons by their own rule.
  const s = newFightState("run", fight(), { paused: true });
  expect(viewOf(s).spawned).toBeUndefined();
});

test("the lineup's arena splits when Flatliner goes off, in the run too", () => {
  for (const mode of ["watch", "run"] as const) {
    const s = newFightState(mode, fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === "Arena Split: Lineup");
    const flatliner = cactbot("Flatliner (split)");
    expect(s.fight.segs[si].due[0]).toBe(flatliner);
    for (const [t, split] of [
      [flatliner - 0.1, false],
      [flatliner + 0.1, true],
    ] as const) {
      seek(s, t);
      tickFight(s, 0, 1);
      const v = viewOf(s);
      expect(v.si).toBe(si);
      expect(v.scene.platforms !== undefined).toBe(split);
    }
  }
});

test("between mechanics, the boss stays on his last weapon until cactbot's --middle--", () => {
  for (const [title, n] of [
    ["Assault Evolved", 2],
    ["Void Stardust (Second Time)", 3],
  ] as const) {
    const s = newFightState("watch", fight(), { paused: true });
    const si = s.fight.segs.findIndex((seg) => seg.title === title);
    const seg = s.fight.segs[si];
    const middle = cactbot("--middle--", n);
    // Each frame fills in one correct move that the seek jumped over.
    const at = (t: number) => {
      seek(s, t);
      for (let i = 0; i < 5; i++) tickFight(s, 0, 1);
      return viewOf(s);
    };
    const last = at(seg.due[seg.due.length - 1] + 2.9).boss;
    if (!last) throw new Error(`${title}: no boss`);
    expect(last.x !== 50 || last.y !== 50, `${title} ends away from the middle`).toBe(true);
    const between = at(middle - 0.1);
    expect(between.si, `${title}: no mechanic just before --middle--`).toBe(-1);
    expect(between.boss, `${title}: he stays put`).toEqual(last);
    expect(at(middle + 0.1).boss, `${title}: in the middle after --middle--`).toMatchObject({ x: 50, y: 50 });
  }
});

test("in the run, an incorrect click keeps what was wrong there, for the answer card", () => {
  const s = newFightState("run", fight(), { paused: true });
  const si = s.fight.segs.findIndex((seg) => seg.title === "Arena Split: Fire Breath");
  const seg = s.fight.segs[si];
  for (let j = 0; j < seg.due.length - 1; j++) answerFightStep(s, si, null);
  // The gap between the platforms, at the lineup, while it is asked.
  s.t = askFrom(seg, seg.due.length - 1) + 0.1;
  expect(answerFightStep(s, si, [50, 95])?.kind).toBe("incorrect");
  expect(s.results[si].at(-1)?.why).toBe("That is not your platform.");
});

test("the full fight: the Void Stardust that ends in a stack puts its marker on a healer", () => {
  for (const code of ["K7Q2", "2FFV", "5MPA", "ZZ99"]) {
    const voids = buildFight("H1", code).segs.filter((seg) => seg.drills[0] === "m-void" || seg.drills[0] === "m-void-2");
    const marked = voids.filter((seg) => seg.scene.headMark && seg.scene.headMark.marker !== "spread");
    expect(marked, code).toHaveLength(1);
    expect(["H1", "H2"]).toContain(marked[0].scene.headMark?.on.label);
  }
});

test("Arcadion Avalanche: the boss faces the platform he grabs only from his cast start", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const seg = s.fight.segs.find((x) => x.title === "Arcadion Avalanche");
  if (!seg?.turn) throw new Error("Arcadion Avalanche has no turn");
  const at = castStart("ArcadionAvalancheBoss1", "Arcadion Avalanche (castbar)");
  expect(seg.turn.at).toBe(at);
  seek(s, at - 0.5);
  expect(viewOf(s).boss?.f ?? null).toBeNull();
  seek(s, at + 0.1);
  expect(viewOf(s).boss?.f).toBe(seg.turn.f);
});

test("Crown of Arcadia: its outer strips show from its cast start until the arena is whole", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const from = castStart("CrownOfArcadia", "Crown of Arcadia", 3),
    whole = cactbot("Crown of Arcadia", 3);
  const strips = (t: number) => {
    seek(s, t);
    return (s.fight.platforms?.join?.overlays ?? []).every((o) => viewOf(s).scene.overlays.includes(o));
  };
  // Only the strip on the platform that stayed: the thrown one is gone.
  expect(s.fight.platforms?.join?.overlays).toEqual(CROWN_STRIPS.filter((_o, i) => ["west", "east"][i] !== s.fight.platforms?.gone?.side));
  expect(s.fight.platforms?.join?.overlays).toHaveLength(1);
  expect(strips(from - 0.1)).toBe(false);
  expect(strips(from + 0.1)).toBe(true);
  expect(strips(whole - 0.1)).toBe(true);
  expect(strips(whole + 0.1)).toBe(false);
});

test("Arcadion Avalanche: the platform he throws is gone from the slam until Crown of Arcadia", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const gone = s.fight.platforms?.gone;
  if (!gone) throw new Error("no platform goes");
  expect(gone.from).toBe(cactbot("Arcadion Avalanche"));
  const at = (t: number) => {
    seek(s, t);
    return viewOf(s).scene.platforms?.gone;
  };
  expect(at(gone.from - 0.1)?.after ?? 99).not.toBe(-1);
  expect(at(gone.from + 0.1)).toEqual({ side: gone.side, after: -1 });
  expect(at(cactbot("Crown of Arcadia", 3) - 0.1)).toEqual({ side: gone.side, after: -1 });
  expect(at(cactbot("Crown of Arcadia", 3) + 0.1)).toBeUndefined();
});

test("Meteorain: the tank tethers come at cactbot's tethers line and go as they hit, for every role", () => {
  for (const slot of SLOT_NAMES) {
    const s = newFightState("watch", buildFight(slot, "K7Q2"), { paused: true });
    const at = (t: number) => {
      seek(s, t);
      return { shown: takeTethersShown(s), resolved: tethersResolved(s) };
    };
    for (const n of [1, 2]) {
      const from = cactbot("--tethers--", n),
        hit = cactbot("Foregone Fatality", n);
      expect(at(from - 0.1).shown, `${slot} set ${n + 1}`).toBe(false);
      expect(at(from + 0.1), `${slot} set ${n + 1}`).toEqual({ shown: true, resolved: false });
      expect(at(hit - 0.1).shown, `${slot} set ${n + 1}`).toBe(true);
      expect(at(hit + 0.1), `${slot} set ${n + 1}`).toEqual({ shown: false, resolved: true });
    }
  }
});

test("your marker's place is worked out once per moment, and moves with the clock and a new route", () => {
  const s = newFightState("watch", fight());
  for (const t of [0, 30, 50.4, 120, 300]) {
    s.t = t;
    const first = youAt(s);
    expect(youAt(s)).toBe(first);
    expect(first).toEqual(runnerAt(s.route, t, restOf(s.fight, s.fight.slot)));
  }
  const was = youAt(s);
  s.route = [...s.route];
  expect(youAt(s)).not.toBe(was);
  expect(youAt(s)).toEqual(was);
});

test("rocksAt: each rock as its last change left it, and what goes off with a change, for a moment", () => {
  const blast = { t: "aoe", x: 20, y: 20, r: 5 } as const;
  const changes: RockChange[] = [
    { at: 10, rock: [20, 20], state: "broken" },
    { at: 14, rock: [20, 20], state: "gone", overlays: [blast] },
  ];
  expect(rocksAt(changes, 9).pieces).toEqual([]);
  expect(rocksAt(changes, 10).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "broken" }]);
  expect(rocksAt(changes, 14).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "gone" }, blast]);
  expect(rocksAt(changes, 14 + GREEN_FOR).pieces).toEqual([{ t: "rock", x: 20, y: 20, state: "gone" }]);
  // The key changes with each change, and when its explosion goes.
  expect(new Set([9, 10, 14, 14 + GREEN_FOR].map((t) => rocksAt(changes, t).key)).size).toBe(4);
});

test("Meteorain: each rock lands, burns or cracks, and leaves on the clock, at its cactbot time", () => {
  const s = newFightState("watch", fight(), { paused: true });
  const rockAt = (t: number, [x, y]: Point) => {
    seek(s, t);
    return viewOf(s)
      .scene.overlays.filter((o) => o.t === "rock" && o.x === x && o.y === y)
      .at(-1);
  };
  const changes = s.fight.rocks ?? [];
  expect(changes).toHaveLength(18);
  for (const c of changes) {
    const drawn = rockAt(c.at + 0.05, c.rock);
    if (c.state === "whole") expect(drawn).toEqual({ t: "rock", x: c.rock[0], y: c.rock[1] });
    else expect(drawn).toMatchObject({ state: c.state });
    const v = viewOf(s);
    for (const o of c.overlays ?? []) expect(v.scene.overlays).toContainEqual(o);
  }
  // Each set lands with its Cosmic Kiss; a Line Stack (Fearsome Fireball) makes a rock burn until
  // it explodes (Explosion); each Shockwave cracks a rock of the SW row and clears the one before.
  // The last one leaves 3 seconds after the last Shockwave: the app's choice.
  expect(changes.map((c) => c.at)).toEqual([
    cactbot("Cosmic Kiss"),
    cactbot("Cosmic Kiss"),
    cactbot("Fearsome Fireball", 2),
    cactbot("Cosmic Kiss", 2),
    cactbot("Cosmic Kiss", 2),
    cactbot("Explosion", 3),
    cactbot("Fearsome Fireball", 3),
    cactbot("Cosmic Kiss", 3),
    cactbot("Cosmic Kiss", 3),
    cactbot("Explosion", 4),
    cactbot("Fearsome Fireball", 4),
    cactbot("Explosion", 5),
    cactbot("Shockwave"),
    cactbot("Shockwave", 2),
    cactbot("Shockwave", 2),
    cactbot("Shockwave", 3),
    cactbot("Shockwave", 3),
    cactbot("Shockwave", 3) + 3,
  ]);
});
