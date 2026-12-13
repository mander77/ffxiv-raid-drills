// Void Stardust and Orbital Omen: the scenes, with their text and what they draw.

import { CENTER } from "../../../../../lib/geometry";
import { baitAway } from "../../../../../lib/mechanics/baitAway";
import { groupedAOEs, standardAOEs } from "../../../../../lib/mechanics/genericAOEs";
import type { Placed, StepPart } from "../../../../../lib/mechanics/part";
import { spread } from "../../../../../lib/mechanics/stackSpread";
import { partyBy, ROLE_NAMES } from "../../../../../lib/party";
import { shuffle } from "../../../../../lib/random";
import type { Boss, Drill, Lines, Overlay, PartySpot, Point, Role, Scene, Step } from "../../../../../types";
import { ATTACK, crushingComet, fireAndFury, ORBITAL_LANE } from "../../attacks";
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
import { bossmod } from "../../sources";
import { COMET_FIXED_LIST } from "../../spots";
import { BOSS } from "../shared";
import { buildAssault2, type JumpSet, WHERE } from "../weapons";
import { behind, cometParty, cometSpots, FIRST_PUDDLE, fixedAround, fixedSpots, openSpots, openSpotter, randomStackHealer } from "./plan";
import { COMET_SPOT_R, cometSpread, firstPuddle, puddleAfter } from "./zones";

/** The tank and melee marks on their spread spots around a boss at c, facing f. */
export const spreadMarks = (c: Point = CENTER, f = 0): Overlay[] =>
  fixedAround(c, f).map((m): Overlay => ({ t: "mark", x: m.p[0], y: m.p[1], label: m.l }));
export const FIXED_SPREAD_MARKS = spreadMarks();
/** Fire and Fury: the boss, facing north, cleaves his front and back. */
export const FIRE_AND_FURY: Overlay[] = fireAndFury(CENTER, 0);

/** How far in from its wall a portal of Orbital Omen is drawn: the app's choice. */
const PORTAL_INSET = 2.6;
/** How far from the arena's middle line your Orbital Omen spot is, at the boss's side: the app's choice. */
const SIDE = 6;
/** How far from your Orbital Omen spot a click still counts: to the outer edge of the four middle
    squares, so you stay close enough to the boss to cross under him. The app's choice. */
const ORBITAL_REACH = 50 - SIDE - ORBITAL_LANE;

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
  /* Hector's dodge: stay in the four middle squares against the boss hitbox and cross it
     to whichever middle square the next lines miss. */
  /* The shown spot in a middle square: under the boss, at his side, about 2.7 yalms from his
     center (the owner, 2026-12-02; Hector's video, 8:50, shows the party inside the target ring).
     The cross to the opposite square is then 5.4 yalms, a walk of 0.9 seconds, so it fits
     between two sets of lines 1.6 seconds apart. Out at max melee it was 10.7 yalms: too far.
     The spot is 63 degrees off his facing, out of both Fire and Fury cones. The exact offsets
     are the app's choice. */
  const spot = (c: number, r: number): Point => [c === 1 ? 50 - SIDE : 50 + SIDE, r === 1 ? 47 : 53];
  const c2 = V[1],
    r2 = H[1];
  /* Each portal fires its line from its wall, across the arena: a north portal south, an east
     portal west (BossMod OrbitalOmenRect, a rect from the helper at the portal). */
  const linesOf = (i: number): Placed[] => [
    { at: [V[i] * W + W / 2, 0], facing: 180 },
    { at: [100, H[i] * W + W / 2], facing: 270 },
  ];
  /** The lines still to come from set i on, in the order they go off. */
  const linesFrom = (i: number): Placed[] => [i, i + 1, i + 2, i + 3].filter((k) => k < 4).flatMap(linesOf);
  /** The lines of set i, drawn: the attacks of a set that another step's area leaves out. */
  const drawnLines = (i: number): Overlay[] => linesOf(i).flatMap((l) => ATTACK.fromBossmod(bossmod("OrbitalOmenRect"), l.at, l.facing));
  /** The step of set i: its lines go off (two, or `count` of the lines to come), and you stand
      at `at`, out of them. */
  const dodge = (i: number, at: Point, count = 2): StepPart => {
    const lines = linesFrom(i).slice(0, count);
    return orbitalPart(["lines", lines, at], () =>
      standardAOEs(ATTACK, { ability: bossmod("OrbitalOmenRect"), at: lines, spot: at, reach: ORBITAL_REACH }),
    );
  };
  /* Fire and Fury goes off with the #1 lines: one cone in front of the boss and one behind him. */
  const firstPart = (): StepPart =>
    orbitalPart(["fire and fury", linesOf(0), spot(c2, r2)], () =>
      groupedAOEs(ATTACK, {
        abilities: [bossmod("FireAndFuryFront"), bossmod("FireAndFuryBack")],
        at: [
          { at: CENTER, facing: 0 },
          { at: CENTER, facing: 180 },
        ],
        spot: spot(c2, r2),
        reach: ORBITAL_REACH,
        also: drawnLines(0),
      }),
    );
  const parts = {
    first: firstPart(),
    cross: dodge(1, spot(3 - c2, 3 - r2)),
    back: { ...dodge(2, spot(c2, r2), 4), reveal: drawnLines(2), hits: drawnLines(2) },
    stay: dodge(3, spot(c2, r2)),
  };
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
  return {
    overlays,
    steps: [
      {
        question: "Before the #1 lines and Fire and Fury: where do you stand?",
        answer: [
          "At his side, under the boss.",
          "Pick a middle square the #1 lines miss.",
          "Best start: the square where the #2 lines cross.",
        ],
        ...parts.first,
      },
      {
        question: "The #1 lines and Fire and Fury went off. The #2 lines are next. Where do you go?",
        answer: ["Cross under the boss to the opposite middle square.", "The #2 lines miss it."],
        ...parts.cross,
      },
      // Back where the #2 lines crossed. You stay there for the #4 lines too, so your area is
      // M11S's own: the ground that both the #3 and the #4 lines miss.
      {
        question: "The #2 lines went off. Where do you go now?",
        answer: ["Cross back to where the #2 lines crossed.", "The #3 and #4 lines miss it, so stay there."],
        ...parts.back,
      },
      {
        question: "The #3 lines went off. The #4 lines are next. Where now?",
        answer: ["Stay there.", "The #4 lines miss it too."],
        ...parts.stay,
      },
    ],
  };
}
/** An Orbital Omen library part, built once for what it is built from (its lines and your spot):
    a builder's area takes a while to draw, and the patterns share many of them. */
function orbitalPart(from: unknown[], build: () => StepPart): StepPart {
  const key = JSON.stringify(from);
  const part = ORBITAL_PARTS.get(key) ?? build();
  ORBITAL_PARTS.set(key, part);
  return part;
}
const ORBITAL_PARTS = new Map<string, StepPart>();

/* Void Stardust: three puddles, then the spread (Comet) or the stack (Crushing Comet). Every
   puddle and the stack go around the boss in his max melee range. The stack takes the next
   spot clockwise, where a fourth puddle would go, so it is clear of the third puddle. `c` is
   where the boss stands, `start` is the first puddle spot with its answer, and `f` is his
   facing, which turns the spread spots. `spreadMore` adds lines to the spread answer. */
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
  const mine = fixedAround(c, f).find((m) => m.l === role);
  // The whole party drops its puddles together and stacks together (the owner, 2026-11-27).
  const withYou = Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x): [Role, PartySpot] => [x, "you"]));
  // Each puddle (Cometite) is the library's baitAway, dropped: a circle on every player until it
  // drops (BossMod VoidStardustBait), then a puddle where they stand. Where each one goes is the
  // strat's clockwise walk, so the zones stay the fight's own.
  const { bait, drop } = cometite(role, start.p);
  return [
    {
      question: "Where do you drop the first puddle?",
      zone: firstPuddle(start.p, c),
      answer: start.a,
      drop,
      bait,
      party: withYou,
    },
    {
      question: "Second puddle?",
      zoneFrom: next,
      answer: ["Just outside your first puddle, one small step clockwise.", "Stay in max melee."],
      drop,
      party: withYou,
    },
    {
      question: "Third puddle?",
      zoneFrom: next,
      answer: ["Just outside the second puddle, clockwise again.", "Stay in max melee."],
      drop,
      party: withYou,
    },
    spread && mine
      ? fixedCometStep(role, mine, c, f, spreadMore)
      : spread
        ? openCometStep(role, c, f, spreadMore)
        : {
            question: "Puddles done. Where does the party stack?",
            zoneFrom: next,
            revealOnSpot: (p) => [crushingComet(p)],
            party: withYou,
            answer: [VOID_STACK_RULE, "Stay in max melee."],
          },
  ];
}

/** Void Stardust's puddles (Cometite) for your role, the party together at `at`: the library's
    baitAway, each a circle on its player that drops as a puddle and stays for its cast. */
function cometite(role: Role, at: Point): StepPart {
  return baitAway(ATTACK, {
    ability: bossmod("Cometite"),
    role,
    baits: ROLE_NAMES.map((on) => ({ on })),
    spots: { [role]: at },
    drop: bossmod("Cometite").cast,
  });
}

/** Comet's library part for your role around a boss at c facing f, built once: a builder's area
    takes a while to draw. */
function cometPart(role: Role, c: Point, f: number, build: () => StepPart): StepPart {
  const key = [role, c[0], c[1], f].join();
  const part = COMET_PARTS.get(key) ?? build();
  COMET_PARTS.set(key, part);
  return part;
}
const COMET_PARTS = new Map<string, StepPart>();

/** Comet for a healer or a ranged: any open spot. Comet is a spread on every player (BossMod
    Comets, CastStackSpread), but only the tanks and melee have set spots, so the builder gets
    those and yours: their circles must miss you. Your area is M11S's own: all the open ground,
    not only the ground around your shown spot (owner, 2026-12-10). The others are placed apart. */
function openCometStep(role: Role, c: Point, f: number, spreadMore: Lines): Step {
  const yours = openSpots(c, f)[openSpotter(role)];
  // TS note: `zone: _zone` takes the builder's zone out under another name, and `...part` keeps
  // the rest. The step uses its own area (zoneFrom) and its own party instead, so the builder's
  // area is kept small (reach): it is never shown, and a large one takes long to draw.
  const {
    zone: _zone,
    party: _party,
    ...part
  } = cometPart(role, c, f, () =>
    spread(ATTACK, { ability: bossmod("CometSpread"), role, spots: { [role]: yours, ...fixedSpots(c, f) }, reach: COMET_SPOT_R }),
  );
  return {
    question: "Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
    ...part,
    zoneFrom: cometSpread(role, c, f),
    puddlesOff: true,
    // The tanks and melee go to their fixed spots as soon as Comet is asked: those spots
    // give nothing away. The others spread once you have.
    party: cometParty(role, c, f),
    early: ["MT", "OT", "M1", "M2"],
    answer: ["Any open spot. Healers and ranged have no fixed spread spot.", "Keep away from the tank and melee spots.", ...spreadMore],
  };
}

/** Comet for a tank or a melee: your fixed spot (MT NW, OT NE, M1 SW, M2 SE, turned with the boss),
    with the others on theirs. Every other player's spread must miss you, and you stay near your spot. */
function fixedCometStep(role: Role, mine: { dir: string }, c: Point, f: number, spreadMore: Lines): Step {
  return {
    question: "Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
    ...cometPart(role, c, f, () => spread(ATTACK, { ability: bossmod("CometSpread"), role, spots: cometSpots(c, f), reach: COMET_SPOT_R })),
    puddlesOff: true,
    early: (["MT", "OT", "M1", "M2"] as const).filter((x) => x !== role),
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
export const voidDrill: Drill["build"] = (role, v) => voidIntoWeapons(role, v === "spread", buildAssault2(role), randomStackHealer(role));
/** Practice's Void Stardust (Second Time) (m-void-2). */
export const voidAgainDrill: Drill["build"] = (role, v) => {
  const A = buildAssault2(role);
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
