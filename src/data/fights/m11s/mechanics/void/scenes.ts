// Void Stardust and Orbital Omen: the scenes, with their text and what they draw.

import { cutOut, far, fullCircle, MIN_STRETCH, rayArea, type Stretch, toEdge } from "../../../../../lib/areas";
import { CENTER, dist, inArena } from "../../../../../lib/geometry";
import { partyBy, ROLE_NAMES } from "../../../../../lib/party";
import { shuffle } from "../../../../../lib/random";
import type { Boss, Drill, Lines, Overlay, PartySpot, Point, RectZone, Role, Scene, Spread, Step, Zone } from "../../../../../types";
import { crushingComet, fireAndFury, ORBITAL_LANE, SPREAD_R, spreadHit, VOID_PUDDLE } from "../../attacks";
import {
  FAR_WEAPON_RULE,
  ORBITAL_CROSS,
  ORBITAL_DODGE,
  ORBITAL_RULE,
  VOID_2_SPREAD_RULE,
  VOID_2_START_RULE,
  VOID_LOOK_AHEAD,
  VOID_OPPOSITE,
  VOID_STACK_RULE,
} from "../../rules";
import { COMET_FIXED_LIST } from "../../spots";
import { BOSS } from "../shared";
import { buildAssault2, type JumpSet, orderFrom, WHERE } from "../weapons";
import { behind, cometParty, FIRST_PUDDLE, fixedAround, randomStackHealer } from "./plan";
import { COMET_SPOT_R, cometSpread, firstPuddle, puddleAfter } from "./zones";

/** The tank and melee marks on their spread spots around a boss at c, facing f. */
export const spreadMarks = (c: Point = CENTER, f = 0): Overlay[] =>
  fixedAround(c, f).map((m): Overlay => ({ t: "mark", x: m.p[0], y: m.p[1], label: m.l }));
export const FIXED_SPREAD_MARKS = spreadMarks();
/** Fire and Fury: the boss, facing north, cleaves his front and back. */
export const FIRE_AND_FURY: Overlay[] = fireAndFury(CENTER, 0);

/** How far in from its wall a portal of Orbital Omen is drawn: the app's choice. */
const PORTAL_INSET = 2.6;

/* Orbital Omen, simplified to 4 lanes each way. Each set fires one north lane and one east lane,
   and each lane fires once. The #2 lines always cross in one of the four middle squares, at a
   corner of the boss's hitbox (the owner; Hector's video shows it). The other sets come in any order. */
export function buildOrbital(): { overlays: Overlay[]; steps: Step[] } {
  // V[i] is the column (0-3) the #(i+1) north portal fires down. H[i] is the row the #(i+1) east portal fires across.
  const order = (): number[] => {
    const n = shuffle([1, 2])[0],
      rest = shuffle([0, 1, 2, 3].filter((x) => x !== n));
    return [rest[0], n, rest[1], rest[2]];
  };
  const V = order(),
    H = order();
  // Four lanes each way span the arena, so a lane is a quarter of it (BossMod OrbitalOmenRect).
  const W = ORBITAL_LANE;
  const lane = (n: number, vert: boolean): RectZone =>
    vert ? { rect: [n * W, 0, (n + 1) * W, 100] } : { rect: [0, n * W, 100, (n + 1) * W] };
  const inV = (p: Point, n: number): boolean => p[0] >= n * W && p[0] <= (n + 1) * W;
  const inH = (p: Point, n: number): boolean => p[1] >= n * W && p[1] <= (n + 1) * W;
  /* Hector's dodge: stay in the four middle squares against the boss hitbox and cross it
     to whichever middle square the next lines miss. */
  const mid = (p: Point): boolean => p[0] >= W && p[0] <= 3 * W && p[1] >= W && p[1] <= 3 * W;
  const side = (p: Point): boolean => Math.abs(p[0] - 50) > Math.abs(p[1] - 50);
  const misses = (p: Point, sets: number[]): boolean => sets.every((i) => !inV(p, V[i]) && !inH(p, H[i]));
  const cellRect = (c: number, r: number): RectZone => ({ rect: [c * W, r * W, (c + 1) * W, (r + 1) * W] });
  /* The shown spot in a middle square: under the boss, at his side, about 2.7 yalms from his
     center (the owner, 2026-12-02; Hector's video, 8:50, shows the party inside the target ring).
     The cross to the opposite square is then 5.4 yalms, a walk of 0.9 seconds, so it fits
     between two sets of lines 1.6 seconds apart. Out at max melee it was 10.7 yalms: too far.
     The spot is 63 degrees off his facing, out of both Fire and Fury cones. The exact offsets
     are the app's choice. */
  const spot = (c: number, r: number): Point => [c === 1 ? 44 : 56, r === 1 ? 47 : 53];
  const c2 = V[1],
    r2 = H[1];
  /** The middle squares that the lines of these sets miss. */
  const safeSquares = (sets: number[]): RectZone[] =>
    [1, 2].flatMap((c) => [1, 2].filter((r) => sets.every((i) => V[i] !== c && H[i] !== r)).map((r) => cellRect(c, r)));
  const overlays: Overlay[] = [];
  V.forEach((n, i) => {
    overlays.push(
      { t: "guide", x: n * W + W / 2, y: 0, x2: n * W + W / 2, y2: 100 },
      { t: "portal", x: n * W + W / 2, y: PORTAL_INSET, vert: true, n: i + 1 },
    );
  });
  H.forEach((n, i) => {
    overlays.push(
      { t: "guide", x: 0, y: n * W + W / 2, x2: 100, y2: n * W + W / 2 },
      { t: "portal", x: 100 - PORTAL_INSET, y: n * W + W / 2, vert: false, n: i + 1 },
    );
  });
  const lanes = (sets: number[]): Overlay[] =>
    sets.flatMap((i): Overlay[] => [
      { t: "lane", rect: lane(V[i], true).rect },
      { t: "lane", rect: lane(H[i], false).rect },
    ]);
  // The last spot: back where the #2 lines crossed. The #3 and #4 lines both miss it.
  const last: Zone = { fn: (p) => mid(p) && misses(p, [2, 3]), label: spot(c2, r2), show: safeSquares([2, 3]) };
  return {
    overlays,
    steps: [
      {
        question: "Before the #1 lines and Fire and Fury: where do you stand?",
        zone: { fn: (p) => mid(p) && side(p) && misses(p, [0]), label: spot(c2, r2), show: safeSquares([0]) },
        answer: [
          "At his side, under the boss.",
          "Pick a middle square the #1 lines miss.",
          "Best start: the square where the #2 lines cross.",
        ],
        reveal: [...FIRE_AND_FURY, ...lanes([0])],
      },
      {
        question: "The #1 lines and Fire and Fury went off. The #2 lines are next. Where do you go?",
        zone: { fn: (p) => mid(p) && misses(p, [1]), label: spot(3 - c2, 3 - r2), show: safeSquares([1]) },
        answer: ["Cross under the boss to the opposite middle square.", "The #2 lines miss it."],
        reveal: lanes([1]),
      },
      {
        question: "The #2 lines went off. Where do you go now?",
        zone: last,
        answer: ["Cross back to where the #2 lines crossed.", "The #3 and #4 lines miss it, so stay there."],
        reveal: lanes([2]),
      },
      {
        question: "The #3 lines went off. The #4 lines are next. Where now?",
        zone: last,
        answer: ["Stay there.", "The #4 lines miss it too."],
        reveal: lanes([3]),
      },
    ],
  };
}

/* Void Stardust: three puddles, then the spread (Comet) or the stack (Crushing Comet). Every
   puddle and the stack go around the boss in his max melee range. The stack takes the next
   spot clockwise, where a fourth puddle would go, so it is clear of the third puddle. `c` is
   where the boss stands, `start` is the first puddle spot with its answer, and `f` is his
   facing, which turns the spread spots. `spreadMore` adds lines to the spread answer. */
/** Comet: a spread on every player. Any open spot is correct, so it is not a free-for-all: the
    healers and ranged are placed apart (openSpots), but your area leaves out only the tank and
    melee spots (owner, 2026-12-10). */
const COMET_SPREAD: Spread = { r: SPREAD_R };
const NORTH_START = { p: FIRST_PUDDLE, a: ["North of the boss, in max melee."] };
interface VoidStepsOptions {
  spread: boolean;
  c?: Point;
  start?: { p: Point; a: Lines };
  f?: number;
  spreadMore?: Lines;
}
// TS note: the options object is taken apart in the parameter list, each part with its default,
// like C# named arguments with default values: voidSteps(s, { spread }) leaves the rest as they are.
function voidSteps(role: Role, { spread, c = CENTER, start = NORTH_START, f = 0, spreadMore = [] }: VoidStepsOptions): Step[] {
  const next = puddleAfter(c);
  const fixed = fixedAround(c, f),
    tankMeleeSpreads = fixed.map((m) => spreadHit(m.p)),
    mine = fixed.find((m) => m.l === role);
  // The whole party drops its puddles together and stacks together (the owner, 2026-11-27).
  const withYou = Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x): [Role, PartySpot] => [x, "you"]));
  return [
    // Until the first puddle drops, a puddle-sized circle is on every player (BossMod VoidStardustBait).
    {
      question: "Where do you drop the first puddle?",
      zone: firstPuddle(start.p, c),
      answer: start.a,
      drop: VOID_PUDDLE,
      bait: VOID_PUDDLE.r,
      party: withYou,
    },
    {
      question: "Second puddle?",
      zoneFrom: next,
      answer: ["Just outside your first puddle, one small step clockwise.", "Stay in max melee."],
      drop: VOID_PUDDLE,
      party: withYou,
    },
    {
      question: "Third puddle?",
      zoneFrom: next,
      answer: ["Just outside the second puddle, clockwise again.", "Stay in max melee."],
      drop: VOID_PUDDLE,
      party: withYou,
    },
    spread && mine
      ? fixedCometStep(role, mine, c, f, spreadMore)
      : spread
        ? {
            question: "Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
            zoneFrom: cometSpread(role, c, f),
            puddlesOff: true,
            // The tanks and melee go to their fixed spots as soon as Comet is asked: those spots
            // give nothing away. The others spread once you have.
            party: cometParty(role, c, f),
            early: ["MT", "OT", "M1", "M2"],
            spread: COMET_SPREAD,
            // Comet's spread circles: yours, and the tanks' and melee's on their fixed spots, which must miss you.
            revealOnSpot: (p) => [spreadHit(p), ...tankMeleeSpreads],
            hits: tankMeleeSpreads,
            answer: [
              "Any open spot. Healers and ranged have no fixed spread spot.",
              "Keep away from the tank and melee spots.",
              ...spreadMore,
            ],
          }
        : {
            question: "Puddles done. Where does the party stack?",
            zoneFrom: next,
            revealOnSpot: (p) => [crushingComet(p)],
            party: withYou,
            answer: [VOID_STACK_RULE, "Stay in max melee."],
          },
  ];
}

/** Comet for a tank or a melee: your fixed spot (MT NW, OT NE, M1 SW, M2 SE, turned with the boss),
    with the others on theirs. Every other player's spread must miss you. */
function fixedCometStep(role: Role, mine: { p: Point; dir: string }, c: Point, f: number, spreadMore: Lines): Step {
  const party = cometParty(role, c, f);
  const spots = Object.values(party).flatMap((p) => (p === undefined || p === "you" ? [] : [p])),
    others = spots.map(spreadHit);
  // Near your spot, on the arena, and a spread away from every other player.
  const holes = spots.map((q) => ({ q, r: SPREAD_R }));
  const fn = (p: Point): boolean => dist(p, mine.p) <= COMET_SPOT_R && inArena(p) && holes.every((h) => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => {
    const len = Math.min(COMET_SPOT_R, toEdge(mine.p, deg));
    return len > MIN_STRETCH ? (cutOut([[0, len]], mine.p, deg, holes)[0] ?? null) : null;
  };
  return {
    question: "Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
    zone: {
      fn,
      label: mine.p,
      show: rayArea(mine.p, fullCircle(), part),
    },
    puddlesOff: true,
    party,
    early: (["MT", "OT", "M1", "M2"] as const).filter((x) => x !== role),
    spread: COMET_SPREAD,
    revealOnSpot: (p) => [spreadHit(p), ...others],
    hits: others,
    answer: [
      `Your fixed spot: ${f ? "relative " : ""}${mine.dir}, in max melee.`,
      "Tanks and melee have fixed spread spots.",
      ...spreadMore,
    ],
  };
}

/** Crushing Comet's stack marker on the healer `on`, from the stack step (`stepIndex`) until the party
    stacks. The party drops its puddles together, so the healer stands with you. */
function cometMark(role: Role, on: Role, stepIndex: number): Scene["headMark"] {
  return { on: { t: "mark", x: 50, y: 50, label: on }, you: on === role, n: 1, stepIndex, follow: true };
}

/** Comet's spread marker on you, from the spread step (`stepIndex`) until you spread. It shows on your
    last spot (cactbot's head marker 008B: a spread marker on every player). */
function spreadMarker(role: Role, stepIndex: number): Scene["headMark"] {
  return {
    on: { t: "mark", x: 50, y: 50, label: role },
    you: true,
    stepIndex,
    follow: true,
    marker: "spread",
    all: true,
  };
}

/* The first Void Stardust runs straight into the second weapon set: the weapons are already
   out, so the party finds the first one early, to know how far the run is after the stack or
   spread. Then the scene goes on through all three weapons of this second set, so one drill
   covers the whole stretch. */
export function voidIntoWeapons(role: Role, spread: boolean, A: JumpSet, stackOn: Role = role): Scene {
  const first = A.W[0],
    where = WHERE[Math.round(first.a / 45) % 8];
  const steps: Step[] = [
    // Look ahead: you spot the first weapon now, so you know where to run when the puddles are
    // done, but you go to A for the first puddle, not to the weapon.
    {
      question: "Look Ahead: which weapon goes first after Void Stardust? Click it.",
      zone: { c: first.p, r: 9 },
      lookAhead: true,
      answer: ["The " + first.type + ", " + where + ": its flat side is square to the boss.", FAR_WEAPON_RULE],
    },
    ...voidSteps(role, { spread }),
    // The weapons start here, and the puddles are gone.
    {
      ...A.steps[0],
      clearDrops: true,
      question: "The " + (spread ? "spread" : "stack") + " went off. The boss goes to the first weapon. Click where you go.",
      answer: [...A.steps[0].answer, FAR_WEAPON_RULE],
    },
  ];
  steps.push(...A.steps.slice(1));
  return {
    setup: [
      "The second set of weapons is out. Each one faces where he will jump from.",
      "Void Stardust: three puddles drop under every player, one after another.",
      spread ? "After the third: a spread marker on every player (Comet)." : "After the third: a Party Stack on a healer (Crushing Comet).",
      "The boss goes to the first weapon.",
      "Then clockwise to the other two.",
    ],
    ordered: true,
    overlays: A.overlays.map((o) => ({ ...o, spawn: undefined })), // no fading: these steps are not one per weapon
    // The boss stays in the middle for the pick, the puddles and the stack or spread (5 steps).
    // Then his cast starts and he faces the first weapon, as the fight shows from 1:26.7.
    bossByStep: (n) => (n === 5 ? { ...A.states[0], f: first.a } : A.states[Math.max(0, Math.min(n - 5, A.states.length - 1))]),
    headMark: spread ? spreadMarker(role, 4) : cometMark(role, stackOn, 4),
    steps,
    party: { role },
    rule: [
      VOID_LOOK_AHEAD,
      "Its flat side is square to the boss.",
      "Puddles: start north. Each one just outside the last, clockwise, in max melee.",
      spread ? `Comet spread fixed spots: ${COMET_FIXED_LIST}.` : VOID_STACK_RULE,
      FAR_WEAPON_RULE,
      "Then the other two weapons, clockwise. Use the normal rule for each.",
    ],
  };
}

export function voidAgain(role: Role, spread: boolean, boss: Boss, stackOn: Role = role): Scene {
  const c: Point = [boss.x, boss.y],
    butt = behind(boss);
  return {
    setup: [
      "Void Stardust (Second Time). The boss stays on the third weapon.",
      "The party stands directly behind the boss.",
      "Drop the first puddle there. Then two more.",
      spread ? "Then a spread (Comet)." : "Then a Party Stack on a healer (Crushing Comet).",
      VOID_OPPOSITE,
    ],
    ordered: true,
    boss,
    overlays: [],
    steps: voidSteps(role, {
      spread,
      c,
      start: { p: butt, a: ["Directly behind the boss, in max melee."] },
      f: boss.f ?? 0,
      spreadMore: VOID_2_SPREAD_RULE,
    }),
    headMark: spread ? spreadMarker(role, 3) : cometMark(role, stackOn, 3),
    party: { role },
    rule: [
      ...VOID_2_START_RULE,
      "Each one just outside the last, clockwise around him.",
      ...(spread ? VOID_2_SPREAD_RULE : [VOID_STACK_RULE]),
      VOID_OPPOSITE,
    ],
  };
}

/** Practice's Void Stardust into the Second Weapons (m-void). */
export const voidDrill: Drill["build"] = (role, v, pick) =>
  voidIntoWeapons(role, v === "spread", buildAssault2(role, orderFrom(pick)), randomStackHealer(role));
/** Practice's Void Stardust (Second Time) (m-void-2). */
export const voidAgainDrill: Drill["build"] = (role, v, pick) => {
  const A = buildAssault2(role, orderFrom(pick));
  return voidAgain(role, v === "spread", A.states[A.states.length - 1], randomStackHealer(role));
};
/** Practice's Orbital Omen (m-orbital). */
export const orbitalDrill: Drill["build"] = (role) => {
  const O = buildOrbital();
  return {
    setup: [
      "The main tank points the boss north.",
      "Portals on the north and east edges fire lines across the arena.",
      "They fire in the order shown, 1 to 4.",
      "Fire and Fury cleaves his front and back just after the #1 lines.",
      ORBITAL_DODGE,
      ORBITAL_CROSS,
    ],
    // The whole party does the dodge together (Hector's video, 8:00: "everyone's going to go into the same quadrant").
    // The MT does the same dodge, and keeps the boss facing north (the owner, 2026-11-29; Hector's video, 8:15).
    boss: BOSS,
    overlays: O.overlays,
    steps: O.steps.map((st, i) => ({
      ...st,
      party: partyBy(role, () => "you"),
      ...(i === 0 && role === "MT" ? { answer: [...st.answer, "Keep the boss facing north while you dodge."] } : {}),
    })),
    party: { role },
    rule: ORBITAL_RULE,
  };
};
