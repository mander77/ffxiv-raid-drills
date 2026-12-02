// The checks the safety tests run on every drill of every fight (test/data/fights/reveal.test.ts
// and answers.test.ts). A fight's own tests use them too, to show that a broken drill fails.

import type { FightData } from "../src/data/fights/types";
import { attackHits as hits, inZone, isAttack, stepZone, zoneCenter } from "../src/lib/geometry";
import { partyOf, SLOT_NAMES } from "../src/lib/party";
import { partyStart } from "../src/lib/partyRoute";
import { buildPattern } from "../src/lib/practice";
import type { Drill, Overlay, Point, SlotName, Step, StepResult } from "../src/types";
import { variantOf } from "./codes";

/** One piece, as text, so two pieces with the same values compare equal. */
const keyOf = (o: Overlay): string => JSON.stringify(o);

// What a step reveals happens once you click: it must never be on the arena before that click, or
// it gives the answer away. That is the step's `reveal`, its `revealAt` (at the correct spot)
// and its `hits` (the attacks that go off on the click). While step i is asked, the arena draws
// the scene's `overlays` and the `cue` of every step up to i.

/** Each piece that a step reveals on the click, and is already on the arena while the step is asked. */
export function shownEarly(drill: Drill, slot: SlotName, code: string): string[] {
  const { scene } = buildPattern(drill, slot, code);
  const results: StepResult[] = [];
  const found: string[] = [];
  scene.steps.forEach((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`${drill.id} step ${i + 1} has no zone`);
    const p = step.stand ?? zoneCenter(zone);
    const before = new Set([...scene.overlays, ...scene.steps.slice(0, i + 1).flatMap((st) => st.cue ?? [])].map(keyOf));
    const revealed = new Map([...(step.reveal ?? []), ...(step.revealAt?.(p) ?? []), ...(step.hits ?? [])].map((o) => [keyOf(o), o]));
    for (const [key, o] of revealed)
      if (before.has(key)) found.push(`${drill.id}, ${slot}, code ${code}, step ${i + 1}: ${o.t} shows before the click`);
    results.push({ p, correct: true, z: zone, drop: step.drop ? p : null });
  });
  return found;
}

// The other players must not give the answer away either. While the first step is asked they
// stand at the scene's start or in the rest formation (partyStart). A start spot that is already
// a player's answer shows your role group where it goes: in Ecliptic Stampede, three corners taken
// leave only yours. Ranged are checked too, as the others in a healer's group, though you cannot
// play them yet.

/** Their first step, for each slot that plays a drill, ready or not. A drill that has no answer
    for a role yet throws: that role is left out. */
function firstSteps(drill: Drill, code: string): Map<SlotName, Step> {
  const steps = new Map<SlotName, Step>();
  for (const x of SLOT_NAMES.filter((x) => !drill.roles || drill.roles.includes(partyOf(x).role)))
    try {
      steps.set(x, buildPattern(drill, x, code).scene.steps[0]);
    } catch {
      // No answer for this role yet.
    }
  return steps;
}

/** Each other player of your group who stands in their own first answer before you answer yours. */
export function othersOnAnswer(fight: FightData, drill: Drill, slot: SlotName, code: string): string[] {
  const { scene } = buildPattern(drill, slot, code);
  const mine = scene.steps[0];
  const myZone = stepZone(mine, []);
  const me = scene.tether?.you;
  // On the split arena everyone starts where the last mechanic left them, you too. Where your own
  // mark already stands in your answer, the others standing in theirs tell you nothing more.
  if (!myZone || scene.platforms || (me && inZone([me.x, me.y], myZone))) return [];
  const at = partyStart(scene, 0, fight.arena);
  const found: string[] = [];
  for (const [other, theirs] of firstSteps(drill, code)) {
    const p = at.get(other);
    // The rest formation is the same before every mechanic, so only a start of the scene can tell.
    if (other === slot || !p || !scene.party?.start?.[other]) continue;
    const zone = stepZone(theirs, []);
    if (theirs.q === mine.q && zone && inZone(p, zone))
      found.push(`${drill.id}, ${slot}, code ${code}: ${other} stands in their answer before you click`);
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

/** The attacks that go off when this step resolves. */
export const attacksOf = (step: Step): Overlay[] => (step.hits ?? [...(step.reveal ?? []), ...(step.cue ?? [])]).filter(isAttack);

/** When each step of a drill resolves, in seconds, from the full fight: needed only for a drill
    that drops puddles, to know which ones are still on the floor. The times are the same for
    every slot, so the fight is built for the first slot you can pick that plays the drill. */
function dueOf(fight: FightData, drill: Drill, slot: SlotName, steps: number): number[] {
  const seg = fight.fullFight
    .build(slot, "2222", fight.fullFight.random)
    .segs.find((x) => x.drills[0] === drill.id && x.scene.steps.length === steps);
  if (!seg) throw new Error(`${drill.id} drops puddles but the full fight has no stretch for it`);
  return seg.due;
}

/** One wrong spot: what the failure message says. */
export interface Problem {
  drill: string;
  variant: string | null;
  slot: SlotName;
  code: string;
  step: number;
  attack: string;
}

/** Answers every step of one pattern with its correct spot, and lists each attack a spot is in. */
export function problemsIn(fight: FightData, drill: Drill, slot: SlotName, code: string): Problem[] {
  const { scene } = buildPattern(drill, slot, code);
  const variant = variantOf(drill, code);
  const due = scene.steps.some((st) => st.drop) ? dueOf(fight, drill, slot, scene.steps.length) : null;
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
        if (hits(o, p)) problems.push({ drill: drill.id, variant, slot, code, step: i + 1, attack: nameOf(o) });
      }
    }
    results.push({ p, correct: true, z: zone, drop: step.drop ? p : null });
  });
  return problems;
}

export const message = (p: Problem): string =>
  `${p.drill}${p.variant ? ` (${p.variant})` : ""}, ${p.slot}, code ${p.code}, step ${p.step}: the correct spot is in ${p.attack}`;

/** The drill with the correct spot of step `n` (from 1) moved to p, as a bug in the data would. */
export function moved(drill: Drill, n: number, p: Point): Drill {
  return {
    ...drill,
    build: (s, v) => {
      const sc = drill.build(s, v);
      return { ...sc, steps: sc.steps.map((st, i) => (i === n - 1 ? { ...st, stand: p } : st)) };
    },
  };
}
