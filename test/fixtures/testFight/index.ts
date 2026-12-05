// A second, made-up fight for the tests: the smallest FightData that fills every tab, in its own
// folder, with no change to the shared code. Its names and numbers are the tests' own choice, not a
// real fight.
import type { FightData } from "../../../src/data/fights/types";
import type { Drill, Fight, Point, QuizItem, Scene, SlotName, Step } from "../../../src/types";

const PHASE = "Phase 1: Test Phase";

/** Where each player goes in the test spread when it is not you: you go south. */
const SPREAD: Record<SlotName, Point> = {
  MT: [50, 20],
  OT: [72, 28],
  M1: [28, 28],
  M2: [80, 50],
  H1: [20, 50],
  H2: [72, 68],
  R1: [28, 72],
  R2: [50, 65],
};

/** The others of the party, each at `spot`. */
const others = (s: SlotName, spot: (who: SlotName) => Point | "you"): Step["party"] =>
  Object.fromEntries((Object.keys(SPREAD) as SlotName[]).filter((who) => who !== s).map((who) => [who, spot(who)]));

/** The test spread for slot s, with the party: you go south, the others to their own spots. With
    `twice`, a second step stacks everyone with you southeast, for the engine tests of a mechanic
    with more than one step. */
const scene = (s: SlotName, twice = false): Scene => {
  const steps: Step[] = [{ q: "Click your test spot.", z: { c: [50, 80], r: 10 }, a: ["South."], party: others(s, (who) => SPREAD[who]) }];
  if (twice)
    steps.push({ q: "Click where the party stacks.", z: { c: [80, 80], r: 10 }, a: ["Southeast."], party: others(s, () => "you") });
  return {
    setup: ["The boss casts a test spread."],
    rule: ["Spread out."],
    boss: { x: 50, y: 50, f: 0 },
    overlays: [],
    party: { slot: s },
    steps,
  };
};

const DRILL: Drill = { id: "t-spread", order: 1, phase: PHASE, time: "0:10", title: "Test Spread", kind: "spread", build: (s) => scene(s) };

const LEARN: QuizItem = {
  id: "t-learn",
  order: 1,
  phase: PHASE,
  time: "0:10",
  build: () => ({
    prompt: "Test Spread: where do you go?",
    options: [{ t: "South.", correct: true }, { t: "North." }],
    why: ["The test says south."],
    rule: ["Test rule: go south."],
  }),
};

const TIMELINE_CARD: QuizItem = {
  id: "n-0",
  order: 1,
  phase: "Timeline",
  time: "0:10",
  build: () => ({
    prompt: "Test Spread just happened. What comes next?",
    options: [{ t: "Test Enrage", correct: true }, { t: "Test Spread" }],
    why: ["The enrage ends the test."],
    rule: ["Test Enrage comes last."],
  }),
};

function build(s: SlotName, code: string): Fight {
  return {
    // Two stretches, so the engine tests can skip from one mechanic to the next, the second with
    // two steps.
    segs: [
      { title: "Test Spread", drills: [DRILL.id], scene: scene(s), quarterTurns: 0, from: 5, due: [10] },
      { title: "Test Spread", drills: [DRILL.id], scene: scene(s, true), quarterTurns: 0, from: 20, due: [25, 30] },
    ],
    events: [
      { t: 10, name: "Test Spread", cats: ["spot"] },
      { t: 25, name: "Test Spread", cats: ["spot"] },
      { t: 30, name: "Test Spread 2", cats: ["spot"] },
      { t: 35, name: "Test Enrage", cats: ["enrage"] },
    ],
    hits: [{ t: 35, name: "Test Enrage", kind: "enrage", cat: "enrage" }],
    end: 37,
    summary: "The test fight has one pattern.",
    code,
    choices: {},
    slot: s,
    reach: { hitbox: 10, melee: 22 },
    rock: 5,
    turnAfter: 1,
  };
}

export const TEST_FIGHT: FightData = {
  id: "test",
  info: { short: "TEST", full: "The Test Boss (Savage)", strats: ["Test Strat"] },
  links: { guide: "https://example.com/guide", cactbot: "https://example.com/cactbot", bossmod: "https://example.com/bossmod" },
  sources: [{ href: "https://example.com/guide", label: "Test guide" }],
  arena: { hitbox: 10, melee: 22, tower: 8, tornado: 10, rock: 5 },
  drills: [DRILL],
  learnCards: [LEARN],
  learnGroups: [{ name: "Test", ids: [LEARN.id] }],
  hero: { card: LEARN.id, label: "Test Spread on the arena" },
  pictures: { [LEARN.id]: () => ({ overlays: [], boss: { x: 50, y: 50, f: 0 }, answer: [{ c: [50, 80], r: 10 }] }) },
  timelineCards: [TIMELINE_CARD],
  timeline: [
    { t: "0:10", n: "Test Spread", job: () => ["Go south."] },
    { t: "0:35", n: "Test Enrage", job: () => ["Use everything."] },
  ],
  timelineNote: "Test times.",
  reference: [{ name: "Test Spread", picture: LEARN.id, cards: [LEARN.id], drills: [DRILL.id], timeline: TIMELINE_CARD.id }],
  phases: [
    {
      name: PHASE,
      rows: [
        { t: 10, name: "Test Spread", cats: ["spot"], note: "Spread." },
        { t: 35, name: "Test Enrage", cats: ["enrage"], note: "The end." },
      ],
    },
  ],
  abilities: [
    { t: 10, name: "Test Spread", cats: ["spot"], note: "Spread.", phase: PHASE },
    { t: 35, name: "Test Enrage", cats: ["enrage"], note: "The end.", phase: PHASE },
  ],
  timelineCategories: (row) => (row === 0 ? ["spot"] : ["enrage"]),
  enrage: 35,
  fullFight: {
    random: {},
    rows: [],
    help: "The test fight has no picks.",
    clean: () => ({}),
    build,
    busterPieces: () => [],
    floorAttacks: () => [],
  },
};
