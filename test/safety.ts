// The checks the safety tests run on every drill of every fight (test/data/fights/reveal.test.ts,
// answers.test.ts and spread.test.ts). A fight's own tests use them too, to show that a broken drill fails.

import { dist, attackHits as hits, inZone, zoneCenter } from "../src/lib/geometry";
import { partyOf, ROLE_NAMES } from "../src/lib/party";
import { partyNow, partyStart } from "../src/lib/partyRoute";
import { buildPattern } from "../src/lib/practice";
import { attacksOf, stepZone } from "../src/lib/scoring";
import type { Drill, FightData, Overlay, Point, Role, Step, StepResult } from "../src/types";
import { variantOf } from "./codes";

/** One piece, as text, so two pieces with the same values compare equal. */
const keyOf = (o: Overlay): string => JSON.stringify(o);

// What a step reveals happens once you click: it must never be on the arena before that click, or
// it gives the answer away. That is the step's `reveal`, its `revealOnSpot` (at the correct spot)
// and its `hits` (the attacks that go off on the click). While step i is asked, the arena draws
// the scene's `overlays` and the `cue` of every step up to i.

/** Each piece that a step reveals on the click, and is already on the arena while the step is asked. */
export function shownEarly(drill: Drill, role: Role, code: string): string[] {
  const { scene } = buildPattern(drill, role, code);
  const results: StepResult[] = [];
  const found: string[] = [];
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`${drill.id} step ${i + 1} has no zone`);
    const p = step.stand ?? zoneCenter(zone);
    const before = new Set([...scene.overlays, ...scene.steps.slice(0, i + 1).flatMap((st) => st.cue ?? [])].map(keyOf));
    const revealed = new Map([...(step.reveal ?? []), ...(step.revealOnSpot?.(p) ?? []), ...(step.hits ?? [])].map((o) => [keyOf(o), o]));
    for (const [key, o] of revealed)
      if (before.has(key)) found.push(`${drill.id}, ${role}, code ${code}, step ${i + 1}: ${o.t} shows before the click`);
    results.push({ spot: p, correct: true, zone, drop: step.drop ? p : null });
  });
  return found;
}

// The other players must not give the answer away either. While the first step is asked they
// stand at the scene's start or in the rest formation (partyStart). A start spot that is already
// a player's answer shows your job type group where it goes: in Ecliptic Stampede, three corners taken
// leave only yours. Ranged are checked too, as the others in a healer's group, though you cannot
// play them yet.

/** Their first step, for each role that plays a drill, ready or not. A drill that has no answer
    for a job type yet throws: that job type is left out. */
function firstSteps(drill: Drill, code: string): Map<Role, Step> {
  const steps = new Map<Role, Step>();
  for (const x of ROLE_NAMES.filter((x) => !drill.jobTypes || drill.jobTypes.includes(partyOf(x).jobType)))
    try {
      steps.set(x, buildPattern(drill, x, code).scene.steps[0]);
    } catch {
      // No answer for this role yet.
    }
  return steps;
}

/** Each other player of your group who stands in their own first answer before you answer yours. */
export function othersOnAnswer(fight: FightData, drill: Drill, role: Role, code: string): string[] {
  const { scene } = buildPattern(drill, role, code);
  const mine = scene.steps[0];
  const myZone = stepZone(mine, []);
  const me = scene.tethers?.you?.you;
  // On the split arena everyone starts where the last mechanic left them, you too. Where your own
  // mark already stands in your answer, the others standing in theirs tell you nothing more.
  if (!myZone || scene.platforms || (me && inZone([me.x, me.y], myZone))) return [];
  const at = partyStart(scene, 0, fight.arena);
  const found: string[] = [];
  for (const [other, theirs] of firstSteps(drill, code)) {
    const p = at.get(other);
    // The rest formation is the same before every mechanic, so only a start of the scene can tell.
    if (other === role || !p || !scene.party?.start?.[other]) continue;
    const zone = stepZone(theirs, []);
    if (theirs.question === mine.question && zone && inZone(p, zone))
      found.push(`${drill.id}, ${role}, code ${code}: ${other} stands in their answer before you click`);
  }
  return found;
}

// Every correct answer against the attacks around it: each step answered with its correct spot,
// which must be outside every attack that goes off at that step, and outside every dropped puddle
// still on the floor.
//
// Which attacks go off at a step: `Step.hits` when it is set, else the attacks in `reveal` (drawn
// after the step is answered) and in `cue` (drawn from the step's question on). A scene's
// `overlays` are on the arena for the whole drill and can go off much later, so only their
// puddles count, at every step: they stay on the floor.
//
// The arena turn (`quarterTurns`) is left out: it turns the zones and the attacks together, so it
// moves no spot into or out of an attack.

/** A short name for an attack, for the failure message. */
export function nameOf(o: Overlay): string {
  switch (o.t) {
    case "aoe":
    case "puddle":
      return `${o.t} r ${o.r} at (${o.x.toFixed(1)}, ${o.y.toFixed(1)})`;
    case "donut":
      return `donut ${o.r1}-${o.r2} at (${o.x.toFixed(1)}, ${o.y.toFixed(1)})`;
    case "lineaoe":
    case "band":
      return `${o.t} (${o.x.toFixed(1)}, ${o.y.toFixed(1)}) to (${o.x2.toFixed(1)}, ${o.y2.toFixed(1)})`;
    case "poly":
      return `poly from (${o.pts[0][0].toFixed(1)}, ${o.pts[0][1].toFixed(1)})`;
    case "lane":
      return `lane [${o.rect.join(", ")}]`;
    default:
      return o.t;
  }
}

/** When each step of a drill resolves, in seconds, from the full fight: needed only for a drill
    that drops puddles, to know which ones are still on the floor. The times are the same for
    every role, so the fight is built for the first role you can pick that plays the drill. */
function dueOf(fight: FightData, drill: Drill, role: Role, steps: number): number[] {
  const seg = fight.fullFight
    .build(role, "2222", fight.fullFight.random)
    .segs.find((x) => x.drills[0] === drill.id && x.scene.steps.length === steps);
  if (!seg) throw new Error(`${drill.id} drops puddles but the full fight has no stretch for it`);
  return seg.due;
}

/** One wrong spot: what the failure message says. */
export interface Problem {
  drill: string;
  variant: string | null;
  role: Role;
  code: string;
  step: number;
  attack: string;
}

/** Answers every step of one pattern with its correct spot, and lists each attack a spot is in. */
export function problemsIn(fight: FightData, drill: Drill, role: Role, code: string): Problem[] {
  const { scene } = buildPattern(drill, role, code);
  const variant = variantOf(drill, code);
  const due = scene.steps.some((st) => st.drop) ? dueOf(fight, drill, role, scene.steps.length) : null;
  const floor = scene.overlays.filter((o) => o.t === "puddle");
  const results: StepResult[] = [];
  const problems: Problem[] = [];
  let kept = 0;
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`${drill.id} step ${i + 1} has no zone`);
    const p = step.stand ?? zoneCenter(zone);
    if (step.clearDrops) kept = i;
    // A puddle dropped at step j is on the floor until it goes off, `life` seconds later.
    const dropped = results.flatMap((r, j): Overlay[] => {
      const life = scene.steps[j].drop?.life;
      if (!r.drop || life == null || j < kept || !due || due[i] >= due[j] + life) return [];
      return [{ t: "puddle", x: r.drop[0], y: r.drop[1], r: scene.steps[j].drop?.r ?? 0 }];
    });
    // A look-ahead click only points at something: the player does not stand there.
    if (!step.lookAhead) {
      for (const o of [...attacksOf(step), ...floor, ...dropped]) {
        if (hits(o, p)) problems.push({ drill: drill.id, variant, role, code, step: i + 1, attack: nameOf(o) });
      }
    }
    results.push({ spot: p, correct: true, zone, drop: step.drop ? p : null });
  });
  return problems;
}

export const message = (p: Problem): string =>
  `${p.drill}${p.variant ? ` (${p.variant})` : ""}, ${p.role}, code ${p.code}, step ${p.step}: the correct spot is in ${p.attack}`;

/** The drill with the correct spot of step `n` (from 1) moved to p, as a bug in the data would. */
export function moved(drill: Drill, n: number, p: Point): Drill {
  return {
    ...drill,
    build: (role, v) => {
      const sc = drill.build(role, v);
      return { ...sc, steps: sc.steps.map((st, i) => (i === n - 1 ? { ...st, stand: p } : st)) };
    },
  };
}

// Every spread: when a spread step hits, no player stands in another player's circle. Each step
// is answered with its correct spot; the others stand where the engine puts them then (partyNow).
// A player who carries no circle (Spread.on) may stand with another such player, but out of
// every circle.

/** Each pair of players too close when a spread step of one pattern hits, as a message. */
export function spreadProblems(fight: FightData, drill: Drill, role: Role, code: string): string[] {
  const { scene } = buildPattern(drill, role, code);
  const variant = variantOf(drill, code);
  const results: StepResult[] = [];
  const found: string[] = [];
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`${drill.id} step ${i + 1} has no zone`);
    const p = step.stand ?? zoneCenter(zone);
    results.push({ spot: p, correct: true, zone, drop: step.drop ? p : null });
    const spread = step.spread;
    if (!spread) return;
    const at = partyNow(scene, 0, results, fight.arena, fight.arena.rockR ?? 0);
    at.set(role, p);
    const spreaders = spread.on ?? ROLE_NAMES;
    for (const [a, pa] of at)
      for (const [b, pb] of at)
        if (a !== b && spreaders.includes(a) && dist(pa, pb) < spread.r - 1e-9)
          found.push(
            `${drill.id}${variant ? ` (${variant})` : ""}, ${role}, code ${code}, step ${i + 1}: ${b} stands ${dist(pa, pb).toFixed(1)} from ${a}, in their spread (${spread.r.toFixed(1)})`,
          );
  });
  return found;
}
