// The test fight's mechanics built with the shared mechanic library (src/lib/mechanics): one
// drill per builder file, so the library's tests and the safety checks run on steps the builders
// made. Its abilities, sizes and spots are the tests' own choice, not a real fight.
import { type BossmodShape, standardAttacks } from "../../../src/lib/attacks";
import { CENTER, polar } from "../../../src/lib/geometry";
import { genericAOEs, groupedAOEs, standardAOEs } from "../../../src/lib/mechanics/genericAOEs";
import { spread, stack } from "../../../src/lib/mechanics/stackSpread";
import { towers } from "../../../src/lib/mechanics/towers";
import { partyOf, ROLE_NAMES } from "../../../src/lib/party";
import type { Drill, FightData, Point, Role, Scene } from "../../../src/types";
import { TEST_FIGHT } from ".";

/** The test arena is 20 yalms from its middle to its edge: a yalm is 2.5 arena units. */
export const ATTACK = standardAttacks(20);

/** The test abilities, as a fight's source.gen.ts lists them. */
export const ABILITY = {
  spread: { shape: "circle", range: 4.8 },
  stack: { shape: "circle", range: 4 },
  tower: { shape: "circle", range: 3.2 },
  middle: { shape: "circle", range: 4 },
  cleave: { shape: "cone", range: 30, angle: 180 },
  ring: { shape: "donut", inner: 4, range: 30 },
  laneWest: { shape: "rect", range: 40, width: 10 },
  laneEast: { shape: "rect", range: 40, width: 10 },
  cast: { shape: "single-target" },
  unsized: { shape: "unknown", text: "a cone of some size" },
} as const satisfies Record<string, BossmodShape>;

/** The test fight's plan: each role's spot in each mechanic. */
export const PLAN = {
  spread: {
    MT: [50, 20],
    OT: [72, 28],
    M1: [28, 28],
    M2: [80, 50],
    H1: [20, 50],
    H2: [72, 68],
    R1: [28, 72],
    R2: [50, 80],
  },
  /** The tanks carry no circle and stand together, north. */
  spreadNoTanks: { MT: [48, 12], OT: [52, 12] },
  partyStack: [50, 72],
  lightPartyStacks: { 1: [28, 50], 2: [72, 50] },
  pairStacks: [
    { at: [25, 25], players: ["MT", "R1"], on: "MT" },
    { at: [75, 25], players: ["OT", "R2"] },
    { at: [25, 75], players: ["H1", "M1"] },
    { at: [75, 75], players: ["H2", "M2"] },
  ],
  towers: [
    { at: [30, 30], soakers: ["MT", "M1"] },
    { at: [70, 30], soakers: ["OT", "M2"] },
    { at: [30, 70], soakers: ["H1", "R1"] },
    { at: [70, 70], soakers: ["H2", "R2"] },
  ],
  tankTowers: [
    { at: [50, 20], soakers: ["MT"], role: "Tank" },
    { at: [50, 80], soakers: ["OT"], role: "Tank" },
  ],
  /** Out of the tank towers and the middle. */
  awayFromTankTowers: { H1: [20, 35], M1: [20, 50], R1: [20, 65], H2: [80, 35], M2: [80, 50], R2: [80, 65] },
} as const satisfies Record<string, unknown>;

/** Each role's spot under the boss for the ring: eight spots around his middle. */
const underBoss = (role: Role): Point => polar(45 * ROLE_NAMES.indexOf(role), 6, CENTER);

const BOSS = { x: 50, y: 50, f: 0 };
const scene = (role: Role, setup: string, steps: Scene["steps"]): Scene => ({
  setup: [setup],
  rule: ["Do the test mechanic."],
  boss: BOSS,
  overlays: [],
  party: { role },
  steps,
});

/** Attacks on the floor, one step per AOE builder. */
export const aoeScene = (role: Role): Scene =>
  scene(role, "The boss casts three test attacks.", [
    {
      question: "The boss cleaves north. Click a safe spot.",
      answer: ["South of the boss."],
      ...standardAOEs(ATTACK, { ability: ABILITY.cleave, at: [{ at: CENTER, facing: 0 }] }),
    },
    {
      question: "The ring goes off. Click your spot.",
      answer: ["Under the boss."],
      ...genericAOEs(ATTACK, { aoes: [{ shape: ABILITY.ring, at: CENTER }], spot: underBoss(role) }),
    },
    {
      question: "Both side lanes go off. Click a safe spot.",
      answer: ["The middle lane."],
      ...groupedAOEs(ATTACK, {
        abilities: [ABILITY.laneWest, ABILITY.laneEast],
        at: [
          { at: [15, 0], facing: 180 },
          { at: [85, 0], facing: 180 },
        ],
      }),
    },
  ]);

/** A spread on every player, then one that leaves out the tanks. */
export const spreadScene = (role: Role): Scene =>
  scene(role, "The boss casts two test spreads.", [
    {
      question: "Click your spread spot.",
      answer: ["Your spot."],
      ...spread(ATTACK, { ability: ABILITY.spread, role, spots: PLAN.spread }),
    },
    {
      question: "The tanks have no circle. Click your spot.",
      answer: ["Your spot. Tanks: north, together."],
      ...spread(ATTACK, {
        ability: ABILITY.spread,
        role,
        spots: { ...PLAN.spread, ...PLAN.spreadNoTanks },
        on: ROLE_NAMES.filter((who) => partyOf(who).jobType !== "Tank"),
        reach: 10,
      }),
    },
  ]);

/** A party stack, light party stacks, then pair stacks. */
export const stackScene = (role: Role): Scene =>
  scene(role, "The boss casts three test stacks.", [
    {
      question: "Click the party stack.",
      answer: ["South."],
      ...stack(ATTACK, { ability: ABILITY.stack, role, stacks: [{ at: PLAN.partyStack, players: ROLE_NAMES }] }),
    },
    {
      question: "Click your light party's stack.",
      answer: ["Light party 1 west, light party 2 east."],
      ...stack(ATTACK, {
        ability: ABILITY.stack,
        role,
        stacks: ([1, 2] as const).map((lp) => ({
          at: PLAN.lightPartyStacks[lp],
          players: ROLE_NAMES.filter((who) => partyOf(who).lp === lp),
        })),
        min: 4,
        max: 4,
      }),
    },
    {
      question: "Click your pair's stack.",
      answer: ["Your corner."],
      ...stack(ATTACK, { ability: ABILITY.stack, role, stacks: PLAN.pairStacks, min: 2, max: 2 }),
    },
  ]);

/** Four towers for two players each, then a tank tower each while the middle goes off. */
export const towerScene = (role: Role): Scene => {
  const middle = standardAOEs(ATTACK, { ability: ABILITY.middle, at: [{ at: CENTER }], spot: [50, 90] });
  return scene(role, "The boss casts two sets of test towers.", [
    { question: "Click your tower.", answer: ["Your tower."], ...towers(ATTACK, { ability: ABILITY.tower, role, towers: PLAN.towers }) },
    {
      question: "The tanks soak. Click your spot.",
      answer: ["Tanks: your tower. Others: the sides."],
      ...towers(ATTACK, {
        ability: ABILITY.tower,
        role,
        towers: PLAN.tankTowers,
        spots: PLAN.awayFromTankTowers,
        also: middle.hits,
        reach: 10,
      }),
    },
  ]);
};

const drill = (id: string, order: number, title: string, kind: Drill["kind"], build: (role: Role) => Scene): Drill => ({
  id,
  order,
  phase: TEST_FIGHT.phases[0].name,
  time: "0:10",
  title,
  kind,
  build: (role) => build(role),
});

/** One drill per builder file. */
export const LIBRARY_DRILLS: readonly Drill[] = [
  drill("t-lib-aoe", 1, "Test AOEs", "sequence", aoeScene),
  drill("t-lib-spread", 2, "Test Library Spread", "spread", spreadScene),
  drill("t-lib-stack", 3, "Test Library Stacks", ["stack", "lightPartyStack", "pairStack"], stackScene),
  { ...drill("t-lib-towers", 4, "Test Library Towers", ["tower", "roleTower"], towerScene), soakedBy: "Tank" },
];

/** The test fight with the library's drills as its drills, for the safety checks. */
export const LIBRARY_FIGHT: FightData = { ...TEST_FIGHT, drills: [...LIBRARY_DRILLS] };
