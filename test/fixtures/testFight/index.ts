// A second, made-up fight for the tests: the smallest FightData that fills every tab and gives the
// engine every optional part it reads (a pre-position, a boss turn and a step whose tell is his
// facing, a Look Ahead step, a bait, a head marker, a free-for-all spread, a rock on the clock,
// tethers, a split arena and a crowd mechanic), in its own folder, with no change to the shared code. Its names and numbers
// are the tests' own choice, not a real fight.
import type { FightEntry } from "../../../src/data/fights";
import { finishFight, timelineCategories } from "../../../src/lib/fightBuild";
import { isTank, partyBy, partyOf } from "../../../src/lib/party";
import { timelineCards } from "../../../src/lib/timelineCard";
import type {
  Ability,
  Drill,
  Fight,
  FightData,
  FightSeg,
  MarkOverlay,
  Point,
  QuizItem,
  RockChange,
  Role,
  Scene,
  Step,
  TimelineRow,
} from "../../../src/types";

const PHASE = "Phase 1: Test Phase";

const BOSS = { x: 50, y: 50, f: 0 };
const REACH = { hitbox: 10, melee: 18 };
/** A rock's radius. */
const ROCK_R = 4;
/** The rock of the Look Ahead mechanic, and the portal of the tether a player takes to it. */
const ROCK: Point = [80, 20];
const TAKE_PORTAL: Point = [95, 5];
/** On the take tether's line, between its portal and the rock. */
const TAKE_SPOT: Point = [87.5, 12.5];
/** When the arena is split, in seconds: from the first split mechanic until after the second. */
const SPLIT: [number, number] = [62, 85];
/** Each platform's west and east edge, while the arena is split. */
const PLATFORM_X = { west: [10, 40], east: [60, 90] } as const;

/** A player's mark at p. */
const markAt = (role: Role, [x, y]: Point): MarkOverlay => ({
  t: "mark",
  x,
  y,
  label: role,
});

/** Where each player goes in the test spread when it is not you: you go south. */
const SPREAD: Record<Role, Point> = {
  MT: [50, 20],
  OT: [72, 28],
  M1: [28, 28],
  M2: [80, 50],
  H1: [20, 50],
  H2: [72, 68],
  R1: [28, 72],
  R2: [50, 65],
};

/** The test spread's radius: the tests' own choice. */
const SPREAD_R = 12;

/** The test spread for a role, with the party: a free-for-all, so you go south, clear of the
    others' spreads (R2's cuts the top of your area), and the others go to their own spots. With
    `twice`, a second step stacks everyone with you southeast, for the engine tests of a mechanic
    with more than one step. */
const spreadScene = (role: Role, twice = false): Scene => {
  const steps: Step[] = [
    {
      question: "Click your test spot.",
      zone: { c: [50, 80], r: 10 },
      answer: ["South."],
      party: partyBy(role, (who) => SPREAD[who]),
      spread: { r: SPREAD_R, freeForAll: true },
    },
  ];
  if (twice)
    steps.push({
      question: "Click where the party stacks.",
      zone: { c: [80, 80], r: 10 },
      answer: ["Southeast."],
      party: partyBy(role, () => "you"),
    });
  return {
    setup: ["The boss casts a test spread."],
    rule: ["Spread out."],
    boss: BOSS,
    overlays: [],
    party: { role },
    steps,
  };
};

/** A party stack the whole party waits for with you, at its pre-position (FightSeg.pre). */
const stackScene = (role: Role): Scene => ({
  setup: ["The boss casts a test stack."],
  rule: ["Stack north."],
  boss: BOSS,
  overlays: [],
  party: { role },
  steps: [
    {
      question: "Click where the party stacks.",
      zone: { c: [50, 30], r: 10 },
      answer: ["North."],
      party: partyBy(role, () => "you"),
    },
  ],
});

/** The player who takes the tether to the rock: never you, so your spots stay the same. */
const takerOf = (role: Role): Role => (role === "OT" ? "MT" : "OT");

/** A Look Ahead step, a bait with a spread marker on you, and a stack that shows only once the
    boss turns: its tell is his facing. A rock sits on the floor, and another player takes a tether to it. You have a
    tether of your own. */
const lookScene = (role: Role): Scene => ({
  setup: ["The boss marks a side, then baits, then turns and stacks."],
  rule: ["Look Ahead: note the side.", "Bait south.", "Stack west."],
  boss: BOSS,
  overlays: [{ t: "rock", x: ROCK[0], y: ROCK[1] }],
  party: { role },
  headMark: { on: markAt(role, [50, 70]), you: true, marker: "spread", stepIndex: 1 },
  tethers: {
    you: { portal: [50, 98], you: markAt(role, [50, 70]), fixed: true },
    take: {
      lines: [
        { portal: { t: "portal", x: TAKE_PORTAL[0], y: TAKE_PORTAL[1], vert: false }, rock: ROCK, by: takerOf(role), onLineWithin: 3 },
      ],
    },
  },
  steps: [
    {
      question: "Look Ahead: click the side the boss marks.",
      zone: { c: [85, 50], r: 10 },
      answer: ["Look Ahead: east."],
      lookAhead: true,
    },
    {
      question: "Where do you bait?",
      zone: { c: [50, 85], r: 10 },
      answer: ["South."],
      bait: 8,
      party: partyBy(role, (who) => (who === takerOf(role) ? TAKE_SPOT : SPREAD[who])),
    },
    {
      question: "Click where the party stacks.",
      zone: { c: [22, 50], r: 10 },
      answer: ["West."],
      party: partyBy(role, () => "you"),
      facing: true,
    },
  ],
});

/** Where each player starts on the split arena: light party 1 on the west platform, 2 on the east. */
const SPLIT_START: Record<Role, Point> = {
  MT: [25, 20],
  M1: [25, 40],
  H1: [25, 60],
  R1: [25, 80],
  OT: [75, 20],
  M2: [75, 40],
  H2: [75, 60],
  R2: [75, 80],
};
/** Each player's spot on their platform, in the first split mechanic. */
const PLATFORM_SPOT: Record<Role, Point> = {
  MT: [18, 30],
  M1: [32, 30],
  H1: [18, 70],
  R1: [32, 70],
  OT: [68, 30],
  M2: [82, 30],
  H2: [68, 70],
  R2: [82, 70],
};
/** Where a player stands around their platform's middle when their light party stacks there. */
const AROUND: Record<string, Point> = { Tank: [0, -6], Melee: [6, 0], Healer: [0, 6], Ranged: [-6, 0] };
/** The middle of a role's platform. */
const platformMiddle = (role: Role): Point => (partyOf(role).lp === 1 ? [25, 50] : [75, 50]);
/** A role's tether portal, outside its platform's outer wall. */
const portalOf = (role: Role): Point => [partyOf(role).lp === 1 ? 5 : 95, SPLIT_START[role][1]];

/** The first mechanic on the split arena: everyone starts on their platform, tethered to a portal
    past its outer wall, and goes to their own spot. */
const splitScene = (role: Role): Scene => ({
  setup: ["The arena splits. Each light party has a platform."],
  rule: ["Go to your platform spot."],
  boss: BOSS,
  platforms: {},
  overlays: [],
  party: { role, start: SPLIT_START },
  tethers: {
    you: { portal: portalOf(role), you: markAt(role, SPLIT_START[role]) },
    party: Object.fromEntries(Object.keys(SPLIT_START).flatMap((who) => (who === role ? [] : [[who, portalOf(who as Role)]]))),
    resolve: 0,
  },
  steps: [
    {
      question: "Click your platform spot.",
      zone: { c: PLATFORM_SPOT[role], r: 5 },
      answer: ["Your platform spot."],
      party: partyBy(role, (who) => PLATFORM_SPOT[who]),
    },
  ],
});

/** The second mechanic on the split arena, right after the first: each light party stacks on its
    platform, then everyone goes back to their start. Practice marks where you ended the first;
    the full fight leaves that mark out (finishFight). */
const splitStackScene = (role: Role): Scene => {
  const lp = partyOf(role).lp;
  const middle = platformMiddle(role);
  return {
    setup: ["Each light party stacks on its platform."],
    rule: ["Stack in the middle of your platform."],
    boss: BOSS,
    platforms: {},
    overlays: [markAt(role, PLATFORM_SPOT[role])],
    party: { role },
    steps: [
      {
        question: "Click where your light party stacks.",
        zone: { c: middle, r: 8 },
        answer: ["The middle of your platform."],
        party: partyBy(role, (who) => {
          if (partyOf(who).lp === lp) return "you";
          const [cx, cy] = platformMiddle(who),
            [dx, dy] = AROUND[partyOf(who).jobType];
          return [cx + dx, cy + dy];
        }),
      },
      {
        question: "Click your start spot.",
        zone: { c: SPLIT_START[role], r: 5 },
        answer: ["Your start spot."],
        party: partyBy(role, (who) => SPLIT_START[who]),
      },
    ],
  };
};

/** Where each player stands for the test tank buster: the tanks apart in front, the others behind. */
const BUSTER: Record<Role, Point> = {
  MT: [35, 25],
  OT: [65, 25],
  M1: [30, 60],
  M2: [70, 60],
  H1: [40, 70],
  H2: [60, 70],
  R1: [30, 80],
  R2: [70, 80],
};

/** A tank buster only the tanks play. For the others it is a crowd mechanic: only its party spots
    are read. */
const busterScene = (role: Role): Scene => ({
  setup: ["The boss hits both tanks."],
  rule: ["Tanks: take the buster apart."],
  boss: BOSS,
  overlays: [],
  party: { role },
  steps: [
    {
      question: "Where do you take the buster?",
      zone: { c: BUSTER[role], r: 6 },
      answer: ["Your buster spot."],
      party: partyBy(role, (who) => BUSTER[who]),
    },
  ],
});

const drill = (id: string, order: number, time: string, title: string, kind: Drill["kind"], build: (role: Role) => Scene): Drill => ({
  id,
  order,
  phase: PHASE,
  time,
  title,
  kind,
  build: (role) => build(role),
});

// A tank's own kind (Drill.kindFor): the tanks share a buster while the others spread.
const SPREAD_DRILL: Drill = {
  ...drill("t-spread", 1, "0:10", "Test Spread", "spread", (role) => spreadScene(role)),
  kindFor: { Tank: { kind: "sharedTankBuster" } },
};
const LOOK_DRILL = drill("t-look", 2, "0:46", "Test Look Ahead", ["later", "bait", "stack"], lookScene);
const SPLIT_DRILL = drill("t-split", 3, "1:08", "Test Split", "chains", splitScene);
const SPLIT_STACK_DRILL = drill("t-split-stack", 4, "1:15", "Test Split Stack", "lightPartyStack", splitStackScene);
const BUSTER_DRILL: Drill = { ...drill("t-buster", 5, "1:35", "Test Buster", "tankBuster", busterScene), jobTypes: ["Tank"] };
const DRILLS = [SPREAD_DRILL, LOOK_DRILL, SPLIT_DRILL, SPLIT_STACK_DRILL, BUSTER_DRILL];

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

/** The ability list, with a hit of each kind buildHits makes: a shared stack, a raidwide, a
    targeted attack, a hit for each numbered timeline line, a tank buster and the enrage. */
const ABILITIES: Ability[] = [
  { t: 10, name: "Test Spread", cats: ["spot"], note: "Spread." },
  { t: 25, name: "Test Stack", cats: ["spot"], note: "Stack.", hit: { shared: true } },
  { t: 46, name: "Test Raidwide", cats: ["raid"], note: "Raidwide." },
  { t: 52, name: "Test Bait", cats: ["target"], note: "Bait." },
  { t: 68, name: "Test Split", cats: ["mech"], note: "The arena splits.", hit: { lines: "Test Split" } },
  { t: 95, name: "Test Buster", cats: ["tank"], note: "Tank buster." },
  { t: 105, name: "Test Enrage", cats: ["enrage"], note: "The end." },
];

const TIMELINE: TimelineRow[] = [
  { t: "0:10", n: "Test Spread", job: () => ["Go south."] },
  { t: "0:46", n: "Test Raidwide", job: () => ["Mitigate."] },
  { t: "1:08", n: "Test Split", job: () => ["Go to your platform."] },
  { t: "1:35", n: "Test Buster", job: () => ["Tanks: take it apart."] },
  { t: "1:45", n: "Test Enrage", job: () => ["Use everything."] },
];

/** The Timeline cards, as every fight builds them. */
const TIMELINE_CARDS = timelineCards(
  ABILITIES.map((a) => ({ ...a, phase: PHASE })),
  TIMELINE,
);

/** The rock lands before the Look Ahead mechanic, and goes once it ends. */
const ROCKS: RockChange[] = [
  { at: 38, rock: ROCK, state: "whole" },
  { at: 60, rock: ROCK, state: "gone" },
];

function build(role: Role, code: string): Fight {
  const buster: FightSeg = {
    title: "Test Buster",
    drills: [BUSTER_DRILL.id],
    scene: busterScene(role),
    quarterTurns: 0,
    from: 90,
    due: [95],
  };
  return finishFight(
    {
      // The first two stretches let the engine tests skip from one mechanic to the next, the
      // second with two steps. The others carry the optional parts. The tank buster comes first
      // in this list, out of time order: finishFight sorts the segments.
      segs: [
        ...(isTank(role) ? [buster] : []),
        { title: "Test Spread", drills: [SPREAD_DRILL.id], scene: spreadScene(role), quarterTurns: 0, from: 5, due: [10] },
        { title: "Test Spread", drills: [SPREAD_DRILL.id], scene: spreadScene(role, true), quarterTurns: 0, from: 20, due: [25, 30] },
        // The party waits for it with you, in a stack, at its pre-position.
        { title: "Test Stack", drills: [], scene: stackScene(role), quarterTurns: 0, from: 33, due: [35], pre: [50, 30] },
        {
          title: "Test Look Ahead",
          drills: [LOOK_DRILL.id],
          scene: lookScene(role),
          quarterTurns: 0,
          from: 40,
          due: [46, 52, 58],
          pre: [50, 70],
          turn: { at: 50, f: 90, hidden: 1 },
          tethers: { from: 41, until: 58 },
        },
        {
          title: "Test Split",
          drills: [SPLIT_DRILL.id],
          scene: splitScene(role),
          quarterTurns: 0,
          from: 63,
          due: [68],
          pre: SPLIT_START[role],
        },
        {
          title: "Test Split Stack",
          drills: [SPLIT_STACK_DRILL.id],
          scene: splitStackScene(role),
          quarterTurns: 0,
          from: 71,
          due: [75, 79],
        },
      ],
      crowd: isTank(role) ? [] : [buster],
      lines: [
        { t: 10, name: "Test Spread" },
        { t: 25, name: "Test Stack" },
        { t: 30, name: "Test Spread 2" },
        { t: 35, name: "Test Stack 3" },
        { t: 46, name: "Test Raidwide" },
        { t: 52, name: "Test Bait" },
        { t: 58, name: "Test Stack 2" },
        { t: 68, name: "Test Split 1" },
        { t: 75, name: "Test Split 2" },
        { t: 79, name: "Test Split 3" },
        { t: 95, name: "Test Buster" },
        { t: 105, name: "Test Enrage" },
      ],
      end: 107,
      platforms: { split: SPLIT },
      rocks: ROCKS,
      summary: "The test fight has one pattern.",
      code,
      choices: {},
    },
    role,
    TEST_FIGHT,
  );
}

export const TEST_FIGHT: FightData = {
  id: "test",
  info: { short: "TEST", full: "The Test Boss (Savage)", strats: ["Test Strat"] },
  links: { guide: "https://example.com/guide", cactbot: "https://example.com/cactbot", bossmod: "https://example.com/bossmod" },
  sources: [{ href: "https://example.com/guide", label: "Test guide" }],
  arena: {
    ...REACH,
    tower: 8,
    rockR: ROCK_R,
    split: { platformX: PLATFORM_X, halfWidth: 40, portalOut: 5, tetherStretch: 20 },
  },
  drills: DRILLS,
  learnCards: [LEARN],
  learnGroups: [{ name: "Test", ids: [LEARN.id] }],
  hero: { card: LEARN.id, label: "Test Spread on the arena" },
  pictures: { [LEARN.id]: () => ({ overlays: [], boss: BOSS, answer: [{ c: [50, 80], r: 10 }] }) },
  timelineCards: TIMELINE_CARDS,
  timeline: TIMELINE,
  timelineNote: "Test times.",
  reference: [
    { name: "Test Spread", picture: LEARN.id, cards: [LEARN.id], drills: DRILLS.map((d) => d.id), timeline: TIMELINE_CARDS[0].id },
  ],
  phases: [{ name: PHASE, rows: ABILITIES }],
  abilities: ABILITIES.map((a) => ({ ...a, phase: PHASE })),
  timelineCategories: (row) => timelineCategories(ABILITIES, TIMELINE, row),
  enrage: 105,
  fullFight: {
    random: {},
    rows: [],
    help: "The test fight has no picks.",
    clean: () => ({}),
    build,
    turnAfter: 1,
    busterPieces: () => [],
    floorAttacks: () => [],
  },
};

/** The test fight's entry in a catalogue (FIGHTS), for a component that reads the fight you are on. */
export const TEST_ENTRY: FightEntry = { id: TEST_FIGHT.id, info: TEST_FIGHT.info, load: async () => TEST_FIGHT };
