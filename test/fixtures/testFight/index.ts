// A second, made-up fight for the tests: the smallest FightData that fills every tab and gives the
// engine every optional part it reads (a pre-position, a boss turn and a step whose tell is his
// facing, a Look Ahead step, a bait, a head marker, a free-for-all spread, a rock on the clock,
// tethers, a split arena, a crowd mechanic, and a turned mechanic with a variant and a pick, whose
// boss jumps, whose pieces spawn, and whose steps drop a puddle and knock you back), in its own
// folder, with no change to the shared code. testFight.test.ts checks that it uses every optional
// field of a step, a scene and a segment. Its names and numbers are the tests' own choice, not a
// real fight.
import type { FightEntry } from "../../../src/data/fights";
import { cleanChoices, finishFight, timelineCategories } from "../../../src/lib/fightBuild";
import { rot } from "../../../src/lib/geometry";
import { isTank, partyBy, partyOf } from "../../../src/lib/party";
import { random, withPartSeed } from "../../../src/lib/random";
import { timelineCards } from "../../../src/lib/timelineCard";
import type {
  Ability,
  ChoiceRow,
  Choices,
  Drill,
  Fight,
  FightData,
  FightSeg,
  MarkOverlay,
  Overlay,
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
    resolveStep: 0,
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

/** The sides the boss of the test dodge jumps to: a variant in Practice, a pick in the full fight. */
const SIDES = ["West", "East"] as const;
// TS note: (typeof SIDES)[number] is the type of one item of the list: "West" | "East".
type Side = (typeof SIDES)[number];

/** Where each player dodges when the boss jumps east, on the west side; you go to DODGE_YOU. A
    jump west mirrors them (dodgeAt). */
const DODGE: Record<Role, Point> = {
  MT: [15, 20],
  OT: [35, 20],
  M1: [15, 35],
  M2: [35, 35],
  H1: [15, 65],
  H2: [35, 65],
  R1: [15, 80],
  R2: [35, 80],
};
const DODGE_YOU: Point = [25, 50];
/** The test puddle: its radius, and how many seconds it stays before it goes off. */
const DODGE_PUDDLE = { r: 6, life: 3 };
/** How far the boss's landing throws everyone. */
const DODGE_KNOCK = 8;
/** The boss's landing hit's radius. */
const LANDING_R = 15;

/** A spot of the test dodge for the side the boss jumps to: mirrored for a jump west. */
const dodgeAt = (side: Side, [x, y]: Point): Point => (side === "East" ? [x, y] : [100 - x, y]);

/** The player who waits for the test dodge at their start spot (FightSeg.partyPre): never you. */
const waiterOf = (role: Role): Role => (role === "H2" ? "H1" : "H2");

/** The test dodge: two markers spawn, one at a time, on the side the boss jumps to. You drop a puddle on
    the other side, then stand on that spot again, where his landing knocks you back. A random
    roll picks the tank who goes to their spot as soon as the first step is asked. */
const dodgeScene = (role: Role, side: Side): Scene => {
  const landing = dodgeAt(side, [80, 50]);
  const spot = dodgeAt(side, DODGE_YOU);
  const [tx, ty] = dodgeAt(side, [80, 90]);
  const party = partyBy(role, (who) => dodgeAt(side, DODGE[who]));
  const tank: Role = random() < 0.5 ? "MT" : "OT";
  const hit: Overlay = { t: "aoe", x: landing[0], y: landing[1], r: LANDING_R };
  return {
    setup: ["Two markers spawn on one side.", "Drop your puddle on the other side.", "The boss jumps to the markers."],
    ordered: true,
    rule: ["Drop away from the markers.", "Stand on your drop spot for the jump."],
    bossByStep: (n) => (n < 1 ? BOSS : { x: landing[0], y: landing[1], f: side === "East" ? 270 : 90 }),
    spawning: { play: true, ahead: 1 },
    overlays: [
      { t: "unknown", x: landing[0], y: 35, spawn: 0 },
      { t: "unknown", x: landing[0], y: 65, spawn: 1 },
    ],
    party: { role, start: { [waiterOf(role)]: dodgeAt(side, DODGE[waiterOf(role)]) } },
    steps: [
      {
        question: "Where do you drop your puddle?",
        zone: { c: spot, r: 8 },
        stand: spot,
        answer: ["Away from the markers."],
        drop: DODGE_PUDDLE,
        cue: [{ t: "tag", text: "JUMP", x: landing[0], y: 20 }],
        whyNot: (p) => (Math.hypot(p[0] - landing[0], p[1] - landing[1]) < LANDING_R ? "The boss lands there." : undefined),
        leave: { t: "tornado", x: tx, y: ty },
        party,
        early: tank === role ? [] : [tank],
      },
      {
        question: "Where do you stand for the jump?",
        zoneFrom: (results) => ({ c: results[0].spot, r: 6 }),
        answer: ["On your drop spot."],
        clearDrops: true,
        puddlesOff: true,
        knock: { from: landing, dist: DODGE_KNOCK },
        // The main tank is thrown from the middle instead.
        partyKnock: role === "MT" ? {} : { MT: [50, 50] },
        reveal: [hit],
        hits: [hit],
        revealOnSpot: ([x, y]) => [{ t: "target", x, y }],
        party,
      },
    ],
  };
};

/** A side from a pick or a variant: a roll when it is Random or left out. */
const sideOf = (pick: string | null | undefined): Side =>
  SIDES.find((s) => s.toLowerCase() === pick?.toLowerCase()) ?? SIDES[Math.floor(random() * SIDES.length)];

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
// Practice turns its arena (Drill.rotate).
const BUSTER_DRILL: Drill = { ...drill("t-buster", 6, "1:43", "Test Buster", "tankBuster", busterScene), jobTypes: ["Tank"], rotate: true };
// The build rolls the tank who goes early (Drill.random).
const DODGE_DRILL: Drill = {
  ...drill("t-dodge", 5, "1:28", "Test Dodge", ["puddles", "knockback"], (role) => dodgeScene(role, "East")),
  variants: [...SIDES],
  random: true,
  // The variant picks the side.
  build: (role, v) => dodgeScene(role, sideOf(v)),
};
const DRILLS = [SPREAD_DRILL, LOOK_DRILL, SPLIT_DRILL, SPLIT_STACK_DRILL, DODGE_DRILL, BUSTER_DRILL];

const LEARN: QuizItem = {
  id: "t-learn",
  order: 1,
  phase: PHASE,
  time: "0:10",
  build: () => ({
    prompt: "Test Spread: where do you go?",
    options: [{ text: "South.", correct: true }, { text: "North." }],
    why: ["The test says south."],
    rule: ["Test rule: go south."],
  }),
};

/** The ability list, with a hit of each kind buildHits makes: a shared stack, a raidwide, a
    targeted attack, a hit for each numbered timeline line, a tank buster and the enrage. */
const ABILITIES: Ability[] = [
  { time: 10, name: "Test Spread", cats: ["spot"], note: "Spread." },
  { time: 25, name: "Test Stack", cats: ["spot"], note: "Stack.", hit: { shared: true } },
  { time: 46, name: "Test Raidwide", cats: ["raid"], note: "Raidwide." },
  { time: 52, name: "Test Bait", cats: ["target"], note: "Bait." },
  { time: 68, name: "Test Split", cats: ["mech"], note: "The arena splits.", hit: { lines: "Test Split" } },
  { time: 103, name: "Test Buster", cats: ["tank"], note: "Tank buster." },
  { time: 105, name: "Test Enrage", cats: ["enrage"], note: "The end." },
];

const TIMELINE: TimelineRow[] = [
  { time: "0:10", name: "Test Spread", job: () => ["Go south."] },
  { time: "0:46", name: "Test Raidwide", job: () => ["Mitigate."] },
  { time: "1:08", name: "Test Split", job: () => ["Go to your platform."] },
  { time: "1:43", name: "Test Buster", job: () => ["Tanks: take it apart."] },
  { time: "1:45", name: "Test Enrage", job: () => ["Use everything."] },
];

/** The Timeline cards, as every fight builds them. */
const TIMELINE_CARDS = timelineCards(
  ABILITIES.map((a) => ({ ...a, phase: PHASE })),
  TIMELINE,
);

/** The test fight's one pick: the side the boss of the test dodge jumps to. */
const CHOICE_ROWS: readonly ChoiceRow[] = [
  {
    key: "side",
    label: "Test Dodge side",
    options: [
      ["west", "West"],
      ["east", "East"],
    ],
  },
];
const RANDOM: Choices = { side: "random" };
const testChoices = (x: unknown): Choices => cleanChoices(CHOICE_ROWS, RANDOM, x);

/** The rock lands before the Look Ahead mechanic, and goes once it ends. */
const ROCKS: RockChange[] = [
  { at: 38, rock: ROCK, state: "whole" },
  { at: 60, rock: ROCK, state: "gone" },
];

function build(role: Role, code: string, picked: Choices): Fight {
  const choices = testChoices(picked);
  // Each random part rolls from its own seed (withPartSeed), as a new fight's parts do: a side
  // you pick rolls nothing, and the dodge's own roll stays the same.
  const side = withPartSeed(code, "dodge side", () => sideOf(choices.side));
  const dodge = withPartSeed(code, "dodge", () => dodgeScene(role, side));
  const buster: FightSeg = {
    title: "Test Buster",
    drills: [BUSTER_DRILL.id],
    scene: busterScene(role),
    quarterTurns: 0,
    from: 100,
    due: [103],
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
        // The party waits for it with you, in a stack, at its pre-position. The arena is turned a
        // quarter: its north stack is east on the screen, where the pre-position is.
        { title: "Test Stack", drills: [], scene: stackScene(role), quarterTurns: 1, from: 33, due: [35], pre: rot([50, 30], 1) },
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
        // Its two markers spawn at their own times, the first step's puddle
        // stays until its last hit, and the boss lands from his jump just before the last step's
        // first hit.
        {
          title: "Test Dodge",
          drills: [DODGE_DRILL.id],
          scene: dodge,
          quarterTurns: 0,
          from: 86,
          due: [88, 90],
          spawns: [86, 87],
          lastHits: [89, 90],
          firstHit: 89.5,
          jumps: [89.5],
          // You know your side once the markers spawn.
          pre: dodgeAt(side, DODGE_YOU),
          partyPre: [waiterOf(role)],
        },
      ],
      crowd: isTank(role) ? [] : [buster],
      lines: [
        { time: 10, name: "Test Spread" },
        { time: 25, name: "Test Stack" },
        { time: 30, name: "Test Spread 2" },
        { time: 35, name: "Test Stack 3" },
        { time: 46, name: "Test Raidwide" },
        { time: 52, name: "Test Bait" },
        { time: 58, name: "Test Stack 2" },
        { time: 68, name: "Test Split 1" },
        { time: 75, name: "Test Split 2" },
        { time: 79, name: "Test Split 3" },
        { time: 88, name: "Test Dodge" },
        { time: 90, name: "Test Jump" },
        { time: 103, name: "Test Buster" },
        { time: 105, name: "Test Enrage" },
      ],
      end: 107,
      platforms: { split: SPLIT },
      rocks: ROCKS,
      summary: "The test fight has one pick: the side of the test dodge.",
      code,
      choices,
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
    random: RANDOM,
    rows: CHOICE_ROWS,
    help: "Pick a side to practice it on purpose.",
    clean: testChoices,
    build,
    turnAfter: 1,
    // Not north, so the engine tests see the boss face the MT at the pull, and not a default.
    pullFacing: 90,
    busterPieces: () => [],
    floorAttacks: () => [],
  },
};

/** The test fight's entry in a catalogue (FIGHTS), for a component that reads the fight you are on. */
export const TEST_ENTRY: FightEntry = { id: TEST_FIGHT.id, info: TEST_FIGHT.info, load: async () => TEST_FIGHT };
