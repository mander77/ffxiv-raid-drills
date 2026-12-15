import { describe, expect, test } from "vitest";
import {
  ASK_BEFORE_HIT,
  activeSeg,
  answerFightStep,
  askFrom,
  askTime,
  CAST_GO_LEAD,
  CASTS_AHEAD,
  CASTS_PAST,
  CROWD_LINE,
  castFade,
  castOf,
  castPositions,
  castsAhead,
  countdownOf,
  crowdAt,
  type FightState,
  LEAD,
  mechanicAt,
  mechanicsOf,
  newFightState,
  nextMechanic,
  partyRoutesOf,
  pauseClock,
  playerAt,
  previousMechanic,
  promptOf,
  RESULT_HOLD,
  SEG_STAYS,
  seek,
  segEnd,
  segOpenToClick,
  stepGoTime,
  TELL_HOLD,
  takeTethersShown,
  tethersResolved,
  tickFight,
  upcoming,
  viewOf,
  watchQuestion,
  watchTime,
  youAt,
} from "../../src/lib/fight";
import { angOf, dist } from "../../src/lib/geometry";
import { READY_ROLES, ROLE_NAMES } from "../../src/lib/party";
import { restOf } from "../../src/lib/rest";
import { correctRoute, MOVEMENT_SPEED, REACT, runnerAt, SHOW_DELAY, type Stop, showOf, THROW_TIME } from "../../src/lib/route";
import { choicesText } from "../../src/lib/watch";
import type { Choices, Fight, FightData, Point, Role } from "../../src/types";
import { ENGINE_FIGHTS, everyPickOf, MANY_FIGHTS_TIMEOUT } from "../fights";
import { TEST_FIGHT } from "../fixtures/testFight";

/** Every value of every pick, the others Random; Random alone for a fight with no picks. */
const everyPick = (data: FightData): Choices[] => {
  const picks = everyPickOf(data);
  return picks.length > 0 ? picks : [data.fullFight.random];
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

  test(
    "the boss faces a way at every moment of the clock, and keeps it while no mechanic is on the arena, in the run and on the player, for every role",
    () => {
      for (const role of READY_ROLES) {
        const f = data.fullFight.build(role, "K7Q2", data.fullFight.random);
        // On the player each frame fills in the correct moves; the run's view does not wait on them.
        const watch = newFightState("watch", f);
        const run = newFightState("run", f, { paused: true });
        // His facing a moment ago in each mode, while no mechanic was on the arena; else undefined.
        const was = new Map<FightState, number | undefined>();
        for (let t = 0; t <= f.end; t += 0.25) {
          tickFight(watch, t - watch.time, 1);
          seek(run, t);
          const quiet = mechanicAt(f, t) === null;
          for (const s of [watch, run]) {
            const facing = viewOf(s).boss?.f;
            expect(facing, `${role} ${s.mode} at ${t}`).toBeTypeOf("number");
            const before = was.get(s);
            if (quiet && before !== undefined) expect(facing, `${role} ${s.mode} at ${t}: he keeps his facing`).toBe(before);
            was.set(s, quiet ? (facing ?? undefined) : undefined);
          }
        }
      }
    },
    MANY_FIGHTS_TIMEOUT,
  );

  test("before the first mechanic the boss faces the MT, as the fight says, and the MT rests in front of him", () => {
    for (const role of READY_ROLES) {
      const f = data.fullFight.build(role, "K7Q2", data.fullFight.random);
      const s = newFightState("watch", f, { paused: true });
      const boss = viewOf(s).boss;
      if (!boss) throw new Error(`${role}: no boss at the pull`);
      expect(boss.f, role).toBe(data.fullFight.pullFacing ?? 0);
      // The MT's rest spot is in front of him: less than a quarter turn off his facing.
      const mt = restOf(f, "MT")(0).p;
      const off = Math.abs(((angOf([mt[0] - boss.x, mt[1] - boss.y]) - (boss.f ?? 0) + 540) % 360) - 180);
      expect(off, role).toBeLessThan(90);
    }
  });

  describe("where the fight is", () => {
    test("a mechanic is on the arena from its start until 3 seconds after its last hit", () => {
      const f = fight();
      const seg = f.segs[0];
      const last = seg.due[seg.due.length - 1];
      expect(activeSeg(f, seg.from - 0.1)).toBe(-1);
      expect(activeSeg(f, seg.from)).toBe(0);
      expect(activeSeg(f, last + 3)).toBe(0);
    });

    test("the mechanic before: none before the first, the one before during a mechanic, the last one between", () => {
      const f = fight();
      const list = mechanicsOf(f);
      const [first, second] = list;
      expect(previousMechanic(f, 0)).toBeUndefined();
      expect(previousMechanic(f, first.from)).toBeUndefined();
      expect(previousMechanic(f, second.from)).toBe(first);
      const last = list[list.length - 1];
      expect(previousMechanic(f, segEnd(last) + 0.1)).toBe(last);
    });

    test("a step whose attack goes on hitting holds its spot: the next step shows after it, and the mechanic stays", () => {
      const f = fight();
      const si = f.segs.reduce((a, seg, i) => (seg.from > f.segs[a].from ? i : a), 0);
      const seg = f.segs[si],
        lastDue = seg.due[seg.due.length - 1];
      const plain: Fight = { ...f, segs: f.segs.map((x, i) => (i === si ? { ...x, lastHits: undefined } : x)) };
      expect(activeSeg(plain, lastDue + SEG_STAYS)).toBe(si);
      expect(activeSeg(plain, lastDue + SEG_STAYS + 0.1)).toBe(-1);
      // Each step's attack hits on for 10 more seconds.
      const lastHits = seg.due.map((d) => d + 10);
      const held = { ...seg, lastHits };
      const longer: Fight = { ...f, segs: f.segs.map((x, i) => (i === si ? held : x)) };
      expect(segEnd(held)).toBe(lastDue + 10 + SEG_STAYS);
      expect(activeSeg(longer, lastDue + 10 + SEG_STAYS)).toBe(si);
      expect(activeSeg(longer, lastDue + 10 + SEG_STAYS + 0.1)).toBe(-1);
      expect(mechanicAt(longer, lastDue + 10)).toBe(held);
      for (let j = 1; j < seg.due.length; j++) {
        expect(showOf(held, j)).toBeGreaterThanOrEqual(lastHits[j - 1]);
        expect(askTime(longer, held, j)).toBeGreaterThanOrEqual(Math.min(lastHits[j - 1], held.due[j] - ASK_BEFORE_HIT));
      }
    });

    test("every mechanic on the clock, in time order: the ones you play and the crowd ones apart from them", () => {
      for (const role of READY_ROLES) {
        const f = data.fullFight.build(role, "K7Q2", data.fullFight.random);
        const list = mechanicsOf(f);
        expect(
          list.map((x) => x.from),
          role,
        ).toEqual([...list].map((x) => x.from).sort((a, b) => a - b));
        for (const seg of f.segs) expect(list, `${role} ${seg.title}`).toContain(seg);
        // Each mechanic is on the arena alone: none starts before the one before it has gone.
        for (let i = 1; i < list.length; i++) expect(mechanicAt(f, list[i].from), `${role} ${list[i].title}`).toBe(list[i]);
      }
    });

    test("a step is asked before its hit", () => {
      const f = fight();
      for (const seg of f.segs)
        seg.due.forEach((d, j) => {
          expect(askTime(f, seg, j)).toBeLessThan(d);
          expect(askTime(f, seg, j)).toBeGreaterThanOrEqual(seg.from);
        });
    });

    test("a mechanic's tethers resolve at their hit, and the tethers a player takes show only until then", () => {
      for (const role of ["H1", "MT"] as const) {
        const s = newFightState("watch", data.fullFight.build(role, "K7Q2", data.fullFight.random), { paused: true });
        for (const seg of s.fight.segs) {
          const j = seg.scene.tethers?.resolveStep;
          const until = seg.tethers?.until ?? (j != null ? seg.due[j] : undefined);
          if (until == null) continue;
          const where = `${role} ${seg.title}`;
          if (seg.tethers) {
            seek(s, seg.tethers.from + 0.1);
            expect(takeTethersShown(s), `${where}: shown once they come`).toBe(!!seg.scene.tethers?.take);
          }
          seek(s, until - 0.1);
          expect(tethersResolved(s), `${where}: not yet resolved`).toBe(false);
          seek(s, until + 0.1);
          expect(tethersResolved(s), `${where}: resolved`).toBe(true);
          expect(takeTethersShown(s), `${where}: gone once resolved`).toBe(false);
        }
      }
    });

    test("a step hidden until the boss turns (a weapon) is asked once he has turned", () => {
      const f = fight();
      for (const seg of f.segs) {
        if (!seg.turn) continue;
        const j = seg.scene.steps.length - seg.turn.hidden;
        expect(askFrom(seg, j), seg.title).toBeCloseTo(seg.turn.at + TELL_HOLD);
      }
    });
  });

  describe("the run", () => {
    test("starts LEAD seconds before the first mechanic, with a 3-2-1", () => {
      const s = newFightState("run", fight());
      expect(s.time).toBeCloseTo(s.fight.segs[0].from - LEAD);
      expect(countdownOf(s)).toEqual({ n: 3, name: s.fight.segs[0].title });
    });

    test("with nothing on the floor, skips to LEAD seconds before the next mechanic", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[1];
      s.time = s.fight.segs[0].due[s.fight.segs[0].due.length - 1] + 3.5;
      s.results[0] = s.fight.segs[0].due.map(() => ({ spot: [0, 0], correct: true, zone: { c: [0, 0], r: 1 }, drop: null }));
      tickFight(s, 0.016, 1);
      expect(s.time).toBeGreaterThanOrEqual(seg.from - LEAD - 0.001);
      expect(s.time).toBeLessThan(seg.from);
    });

    test("a step not answered by its hit is too slow, and a click answers only once it is asked", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      s.time = seg.from;
      if (askFrom(seg, 0) > seg.from) expect(segOpenToClick(s)).toBe(-1);
      s.time = askFrom(seg, 0);
      expect(segOpenToClick(s)).toBe(0);
      s.time = seg.due[0] - 0.01;
      const tick = tickFight(s, 0.02, 1);
      expect(tick.answers[0]?.kind).toBe("slow");
      expect(s.results[0][0].missed).toBe(true);
    });

    test("a correct click counts, and the last one scores its drill", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      let last = null;
      for (let j = 0; j < seg.due.length; j++) {
        s.time = askFrom(seg, j) + 2;
        last = answerFightStep(s, 0, null);
        expect(last?.kind).toBe("correct");
      }
      expect(last?.scored).toEqual({ drill: seg.drills[0], allCorrect: true });
      expect(s.clicks).toHaveLength(0);
    });

    test("after its last click, the mechanic's last hit lands at once and the result holds", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      s.time = askFrom(seg, 0);
      for (let j = 0; j < seg.due.length; j++) answerFightStep(s, 0, null);
      tickFight(s, 0.016, 1);
      expect(s.time).toBeCloseTo(seg.due[seg.due.length - 1] - 0.05);
      s.time = seg.due[seg.due.length - 1] + RESULT_HOLD - 0.1;
      tickFight(s, 0.016, 1);
      expect(activeSeg(s.fight, s.time)).toBe(0);
    });

    test("pauses at each new mechanic when asked", () => {
      const s = newFightState("run", fight(), { pauseAtMechanics: true });
      tickFight(s, LEAD + 0.01, 1);
      expect(s.paused).toBe(true);
      expect(s.waitingForGo).toBe(true);
      expect(viewOf(s).waitingForGo).toBe(true);
    });

    test("Go plays on, and a pause no longer waits for Go", () => {
      const s = newFightState("run", fight(), { pauseAtMechanics: true });
      tickFight(s, LEAD + 0.01, 1);
      pauseClock(s, false);
      expect(s.paused).toBe(false);
      expect(s.waitingForGo).toBe(false);
      pauseClock(s, true);
      expect(s.paused).toBe(true);
      expect(s.waitingForGo).toBe(false);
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
      s.time = seg.due[0] - 1;
      const p = promptOf(s);
      expect(p.text).toBe(seg.scene.steps[0].answer[0]);
      expect(p.tone).toBe("ask");
      expect(p.ring?.urgent).toBe(false);
    });

    test("a step chip goes to its step, a few seconds before its correct move, back or on", () => {
      for (const from of ["start", "end"] as const) {
        const s = newFightState("watch", fight(), { paused: true });
        s.fight.segs.forEach((seg, si) => {
          if (seg.due.length < 2) return;
          seg.due.forEach((_d, j) => {
            if (from === "end") seek(s, s.fight.end);
            seek(s, stepGoTime(s.fight, seg, j));
            tickFight(s, 0, 1);
            expect(watchTime(seg, j) - s.time).toBeLessThanOrEqual(CAST_GO_LEAD);
            expect(activeSeg(s.fight, s.time)).toBe(si);
            expect(s.results[si].length, `${from}: ${seg.title}, step ${j + 1}`).toBe(j);
          });
        });
      }
    });

    test("going back forgets the answers to the hits after that moment", () => {
      const s = newFightState("watch", fight());
      // The third mechanic, or the last one of a shorter fight.
      const back = s.fight.segs[Math.min(2, s.fight.segs.length - 1)];
      seek(s, s.fight.end);
      tickFight(s, 0, 1);
      seek(s, back.from);
      s.fight.segs.forEach((seg, si) => {
        for (let j = 0; j < s.results[si].length; j++) expect(seg.due[j]).toBeLessThanOrEqual(back.from);
      });
    });
  });

  describe("the markers", () => {
    // Every marker, yours and the seven others, over a whole fight: a marker never moves faster
    // than a player walks (MOVEMENT_SPEED), or it would skip from spot to spot. Only a knockback
    // throws a player faster, over THROW_TIME from its hit, and only at a step whose data has one
    // (Step.knock). No fight teleports a player.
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
      for (const who of ROLE_NAMES)
        for (const st of (who === s.fight.role ? s.route : routes.get(who)) ?? [])
          for (const t of [
            st.showTime,
            st.showTime + SHOW_DELAY,
            st.clickTime ?? st.showTime,
            st.hitTime,
            st.hitTime + REACT,
            st.hitTime + THROW_TIME,
          ])
            times.add(t);
      // A rest spot moves when the boss does: `since`, and REACT later the runner leaves for it.
      for (const who of ROLE_NAMES) {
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
        throws = new Map<Role, Stop[]>();
      const was = new Map<Role, Point>();
      let then = s.time;
      while (s.time < s.fight.end) {
        // The routes change only with an answer, as on the fight screen.
        if (key !== s.results.map((r) => r.length).join() + s.route.length) {
          key = s.results.map((r) => r.length).join() + s.route.length;
          routes = partyRoutesOf(s);
          throws = new Map(
            ROLE_NAMES.map((who) => [who, ((who === s.fight.role ? s.route : routes.get(who)) ?? []).filter((x) => x.knock)]),
          );
          for (const x of [...throws.values()].flat())
            expect(
              s.fight.segs[x.si]?.scene.steps[x.stepIndex]?.knock,
              `${s.fight.segs[x.si]?.title} step ${x.stepIndex + 1}`,
            ).toBeDefined();
        }
        for (const who of ROLE_NAMES) {
          const at = playerAt(s, who, routes),
            from = was.get(who);
          const thrown = throws.get(who)?.some((x) => x.hitTime < s.time && then < x.hitTime + THROW_TIME);
          if (from && !thrown && dist(from, at) > walk * Math.max(1, (s.time - then) / FRAME))
            out.push(
              `${who} skips ${dist(from, at).toFixed(1)} at ${s.time.toFixed(1)} s (${s.fight.segs[activeSeg(s.fight, s.time)]?.title})`,
            );
          was.set(who, at);
        }
        then = s.time;
        step(s);
      }
      return out;
    };

    test("on the player, every marker walks from spot to spot, for each role and every pick", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
      // Each role with Random picks, and each value of every pick once, played by the roles in
      // turn: every route of every role and every pick, in a time the test run can afford.
      const cases = [
        ...READY_ROLES.map((role) => ({ role, choices: data.fullFight.random })),
        ...everyPick(data).map((choices, i) => ({ role: READY_ROLES[i % READY_ROLES.length], choices })),
      ];
      const skips = new Set<string>();
      for (const { role, choices } of cases) {
        const s = newFightState("watch", data.fullFight.build(role, "K7Q2", choices)),
          moments = momentsOf(s);
        let k = 0;
        for (const x of skipsOf(s, (st) => {
          st.time = moments[k++] ?? st.fight.end;
        }))
          skips.add(`${role} ${choicesText(data.fullFight.rows, choices) || "random"}: ${x}`);
      }
      expect([...skips]).toEqual([]);
    });

    test("in the run, every marker walks to the spots you click, for each role", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
      const skips = new Set<string>();
      for (const role of READY_ROLES) {
        const s = newFightState("run", data.fullFight.build(role, "K7Q2", data.fullFight.random));
        const correct = new Map(correctRoute(s.fight).map((x) => [`${x.si}/${x.stepIndex}`, x.spot]));
        for (const x of skipsOf(s, (st) => {
          tickFight(st, FRAME, 1);
          // You click each step's correct spot as soon as it is asked.
          const si = segOpenToClick(st);
          if (si >= 0) answerFightStep(st, si, correct.get(`${si}/${st.results[si].length}`) ?? null);
        }))
          skips.add(`${role}: ${x}`);
      }
      expect([...skips]).toEqual([]);
    });
  });

  describe("the HUD", () => {
    test("the cast bar fills toward the next line", () => {
      const s = newFightState("watch", fight());
      const e = s.lines[0];
      s.time = e.time - 0.5;
      const c = castOf(s);
      expect(c.casting).toBe(true);
      expect(c.name).toBe(e.name);
      expect(c.fill).toBeGreaterThan(0);
    });

    test("the run: while a step is asked, the cast bar alone counts, and ends when the time to click does", () => {
      const s = newFightState("run", fight());
      let asked = 0;
      for (const [si, seg] of s.fight.segs.entries()) {
        seg.due.forEach((due, j) => {
          seek(s, askTime(s.fight, seg, j) + 0.01);
          if (segOpenToClick(s) !== si || s.results[si].length !== j) return;
          asked++;
          const c = castOf(s);
          expect(c.left, `${seg.title}, step ${j + 1}`).toBe(`${(due - s.time).toFixed(1)} s to click`);
          expect(c.casting).toBe(true);
          // The bar fills with the ring, and is full at the step's hit.
          expect(c.fill).toBeCloseTo(promptOf(s).ring?.empty ?? -1, 5);
          const hits = s.lines.filter((e) => Math.abs(e.time - due) < 0.05).map((e) => e.name);
          if (hits.length > 0) expect(hits).toContain(c.name);
          expect(promptOf(s).count, "the prompt shows no time").toBe("");
          // Answer it correctly, so the next step is asked.
          answerFightStep(s, si, null);
        });
      }
      expect(asked).toBeGreaterThan(0);
    });

    test("the run, paused on a step: the prompt says which step, and the cast bar keeps the time to click", () => {
      const s = newFightState("run", fight());
      const seg = s.fight.segs[0];
      seek(s, askTime(s.fight, seg, 0) + 0.01);
      s.paused = true;
      expect(promptOf(s).count).toBe(`1/${seg.due.length}`);
      expect(castOf(s).left).toMatch(/ s to click$/);
    });

    test("the run, between mechanics: the next cast and the next mechanic are named apart, with no seconds", () => {
      let between = 0;
      const built = fight();
      for (const seg of built.segs) {
        const s = newFightState("run", built);
        // Half a second before each mechanic, where no other is still on the arena.
        seek(s, seg.from - 0.5);
        if (activeSeg(s.fight, s.time) >= 0) continue;
        between++;
        expect(promptOf(s).text).toBe(`Next mechanic: ${seg.title}`);
        const c = castOf(s);
        if (!c.casting) expect(c.name).toMatch(/^Next cast: /);
        expect(c.left).toBe("");
        // Watch keeps the cast bar's seconds.
        expect(castOf({ ...s, mode: "watch" }).left).not.toBe("");
      }
      expect(between).toBeGreaterThan(0);
    });

    test("the casts in view: up to 30 seconds ahead and 2 behind, in time order", () => {
      const s = newFightState("watch", fight());
      for (const t of [0, 60, 200, 400]) {
        s.time = t;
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
        for (let k = 1; k < s.lines.length; k++) expect(s.lines[k].time).toBeGreaterThanOrEqual(s.lines[k - 1].time);
        for (let t = -5; t < s.fight.end + 5; t += 0.7) {
          s.time = t;
          for (const past of [CASTS_PAST, 10]) {
            const every = s.lines.flatMap((e, i) => (e.time - t >= -past && e.time - t <= CASTS_AHEAD ? [i] : []));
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
        for (let t = 0; t < s.lines[s.lines.length - 1].time + CASTS_PAST; t += step) {
          s.time = t;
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

  test("your marker's place is worked out once per moment, and moves with the clock and a new route", () => {
    const s = newFightState("watch", fight());
    for (const t of [0, 30, 50.4, 120, 300]) {
      s.time = t;
      const first = youAt(s);
      expect(youAt(s)).toBe(first);
      expect(first).toEqual(runnerAt(s.route, t, restOf(s.fight, s.fight.role)));
    }
    const was = youAt(s);
    s.route = [...s.route];
    expect(youAt(s)).not.toBe(was);
    expect(youAt(s)).toEqual(was);
  });
});

// The HUD's sizes, on casts made up here.
describe("the HUD", () => {
  test("a cast sits by its time, and close casts are pushed apart", () => {
    const mark = (left: number) => ({ i: 0, name: "", time: 0, cats: [], raidwide: false, cast: false, left });
    // 330 pixels for 30 seconds after the now line at 30: 10 pixels a second.
    expect(castPositions([mark(0), mark(15), mark(30)], 330, 30, 20)).toEqual([30, 180, 330]);
    expect(castPositions([mark(5), mark(5.5)], 330, 30, 20)).toEqual([80, 100]);
  });

  test("a cast that went off keeps its room and gives it up as it fades", () => {
    const mark = (left: number) => ({ i: 0, name: "", time: 0, cats: [], raidwide: false, cast: false, left });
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

// A crowd mechanic, on the test fight: its tank buster, which only the tanks play.
describe("a crowd mechanic", () => {
  const healer = () => TEST_FIGHT.fullFight.build("H1", "K7Q2", TEST_FIGHT.fullFight.random);
  const busterOf = (f: ReturnType<typeof healer>) => f.crowd?.find((x) => x.title === "Test Buster");

  test("is one of the mechanics on the clock, with no step to answer", () => {
    const f = healer();
    const buster = busterOf(f);
    if (!buster) throw new Error("The test fight has no crowd buster");
    expect(f.segs).not.toContain(buster);
    expect(mechanicsOf(f).at(-1)).toBe(buster);
    expect(mechanicAt(f, buster.from)).toBe(buster);
    expect(crowdAt(f, buster.from)).toBe(buster);
    expect(activeSeg(f, buster.from)).toBe(-1);
    // A tank plays it, so it is no crowd mechanic for them.
    const tank = TEST_FIGHT.fullFight.build("MT", "K7Q2", TEST_FIGHT.fullFight.random);
    expect(crowdAt(tank, buster.from)).toBeNull();
    expect(mechanicsOf(tank)).toEqual(tank.segs);
  });

  test("the boss stands and faces as its scene has him, as he does for the tank who plays it", () => {
    const f = healer();
    const buster = busterOf(f);
    if (!buster?.scene.boss) throw new Error("The test fight's crowd buster has no boss");
    const s = newFightState("watch", f, { paused: true });
    seek(s, buster.from + 1);
    expect(viewOf(s).boss).toEqual(buster.scene.boss);
  });

  test("Previous and Next stop at it", () => {
    const f = healer();
    const buster = busterOf(f);
    const before = f.segs[f.segs.length - 1];
    expect(nextMechanic(f, before)).toBe(buster);
    expect(upcoming(f, before.from)).toBe(buster);
    expect(previousMechanic(f, (buster?.from ?? 0) + 1)).toBe(before);
    // Once it has gone, it is the last one that started.
    expect(previousMechanic(f, (buster?.due[0] ?? 0) + SEG_STAYS + 0.5)).toBe(buster);
  });

  test("the prompt says you do not resolve it, in the run and on the player", () => {
    for (const mode of ["run", "watch"] as const) {
      const s = newFightState(mode, healer(), { paused: true });
      const buster = busterOf(s.fight);
      seek(s, (buster?.from ?? 0) - 1);
      expect(promptOf(s).text, mode).toBe("Next mechanic: Test Buster");
      seek(s, (buster?.from ?? 0) + 1);
      expect(promptOf(s).text, mode).toBe(CROWD_LINE);
    }
  });

  test("the run plays it out, with a 3-2-1, then ends", () => {
    const s = newFightState("run", healer());
    const buster = busterOf(s.fight);
    if (!buster) throw new Error("The test fight has no crowd buster");
    const before = s.fight.segs[s.fight.segs.length - 1];
    const si = s.fight.segs.length - 1;
    s.results[si] = before.due.map(() => ({ spot: [0, 0], correct: true, zone: { c: [0, 0], r: 1 }, drop: null }));
    s.time = before.due[before.due.length - 1] + RESULT_HOLD + 0.1;
    tickFight(s, 0.016, 1);
    expect(s.time).toBeCloseTo(buster.from - LEAD, 1);
    expect(countdownOf(s)).toEqual({ n: 3, name: "Test Buster" });
    // On the crowd mechanic the run does not skip it.
    s.time = buster.from + 1;
    const was = s.time;
    expect(tickFight(s, 0.5, 1).done).toBe(false);
    expect(s.time).toBeCloseTo(was + 0.5);
    // Once it has gone, nothing is left: the run ends.
    s.time = buster.due[0] + 3.5;
    expect(tickFight(s, 0.016, 1).done).toBe(true);
  });
});
