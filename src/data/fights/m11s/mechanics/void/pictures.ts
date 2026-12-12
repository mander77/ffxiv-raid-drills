// The Learn pictures of Void Stardust and Orbital Omen.
import { addVec, angOf, CENTER, dist, polar, unit, zoneCenter } from "../../../../../lib/geometry";
import { partyOf, roleName } from "../../../../../lib/party";
import {
  ALL,
  around,
  circle,
  cluster,
  guide,
  hit,
  mark,
  orderMark,
  pairsAt,
  ring,
  STILL,
  say,
  sceneParty,
  show,
  tag,
  target,
  you,
  youAt,
  youIn,
} from "../../../../../lib/picture";
import { withSeed } from "../../../../../lib/random";
import { byJobType, byLp, byRole } from "../../../../../lib/roles";
import { stepZone } from "../../../../../lib/scoring";
import type { Boss, Overlay, Picture, Point, Role, Scene, StepResult } from "../../../../../types";
import { crushingComet, PUDDLE_R, spreadHit, voidPuddle } from "../../attacks";
import { FAKE, fakeCircle, fakeDonut, fromDrill, PARTY_SIZES, RAIDWIDE, spreadHits, stackHit, weapons } from "../../pictures/helpers";
import { BOSS } from "../shared";
import { atAngle, buildJumpSet, faceApproach } from "../weapons";
import { behind, FIRST_PUDDLE } from "./plan";
import { buildOrbital, FIRE_AND_FURY, FIXED_SPREAD_MARKS, spreadMarks, voidAgain } from "./scenes";
import { cometSpread, nextPuddle } from "./zones";

const puddle = voidPuddle;
/* The three puddles at their usual spots, north of the boss and clockwise. The drill's own rule
   (nextPuddle) places the second and third, so the sizes always agree. */
const asDrops = (ps: Point[]): StepResult[] => ps.map((p) => ({ spot: p, correct: true, zone: { c: p, r: 5 }, drop: p }));
const PUDDLES: Point[] = [1, 2].reduce((ps: Point[]) => [...ps, zoneCenter(nextPuddle(asDrops(ps)))], [FIRST_PUDDLE]);
const PUDDLE_PIECES = PUDDLES.map((p) => puddle(p));
const VOID_RESULTS = asDrops(PUDDLES);
/** The party stacked one more step clockwise, just past the third puddle, in max melee: the
    drill's stack spot for these puddles (nextPuddle), moved up a unit so the marks clear waymark C. */
const STACK_SPOT: Point = [48, 66];
const stackedMarks = cluster(STACK_SPOT, ALL);
/** Where a role stands in that stack. */
const inStack = (l: Role): Point => {
  const i = ALL.indexOf(l),
    m = stackedMarks[i];
  return m.t === "mark" ? [m.x, m.y] : STACK_SPOT;
};
/** Pair spots at the four cardinals, just outside the waymarks. */
const GAPS: Point[] = [
  [50, 15],
  [86, 50],
  [50, 85],
  [14, 50],
];

/* Void Stardust (Second Time): the boss stays on the third weapon of the second set. Here he
   jumped from NW to NE, so he faces east. The drill (voidAgain) places the puddles, the spread
   and the stack, so the pictures always agree with it. */
const VOID_2_BOSS: Boss = { x: atAngle(45)[0], y: atAngle(45)[1], f: 90 };
const VOID_2_AT: Point = [VOID_2_BOSS.x, VOID_2_BOSS.y];
/** His jump onto the third weapon. */
const VOID_2_JUMP = guide(atAngle(315), VOID_2_AT);
/** The first three steps of a Void Stardust scene, each puddle where the drill puts it. */
const puddlesOf = (sc: Scene): Point[] => {
  const ps: Point[] = [];
  for (const i of [0, 1, 2]) {
    const z = stepZone(sc.steps[i], asDrops(ps));
    if (!z) throw new Error("a puddle step has no zone");
    ps.push(zoneCenter(z));
  }
  return ps;
};
/** Spots just outside his hitbox, north of him and directly in front of him: incorrect first puddles. */
const VOID_2_OUT = dist(behind(VOID_2_BOSS), VOID_2_AT);
const VOID_2_NORTH: Point = [VOID_2_AT[0], VOID_2_AT[1] - VOID_2_OUT],
  VOID_2_FRONT: Point = polar(90, VOID_2_OUT, VOID_2_AT);
/** How far a puddle's number sits in from its middle, toward the boss, so it stays clear of
    waymark A. The app's choice. */
const NUMBER_IN = 4;
/** Numbered puddles around the boss. */
const numbered = (ps: Point[]): Overlay[] =>
  ps.flatMap((p, i) => {
    const n = polar(angOf([VOID_2_AT[0] - p[0], VOID_2_AT[1] - p[1]]), NUMBER_IN, p);
    return [puddle(p), orderMark(n, i + 1)];
  });
/** The fixed Comet spread marks, less your own: a melee's own mark is you. */
const fixedMarksBut = (role: Role, marks: Overlay[]): Overlay[] => marks.filter((o) => !(o.t === "mark" && o.label === role));
/** Your spot at the boss's side on the Orbital Omen card: light party 1 west, light party 2 east. */
const orbitalSide = (role: Role): Point => byLp(role, [36, 52], [64, 52]);

/** How far out from an Orbital Omen spot its tag sits, so it clears the boss's dot: the app's choice. */
const TAG_OUT = 7;

/** These Learn pictures, by card id. */
export const VOID_PICTURES: Partial<Record<string, (role: Role) => Picture>> = {
  "k-void": (role) => {
    const mine = ALL.indexOf(role),
      edge = polar(22.5 + mine * 45, 40),
      spread = ring(ALL, 40, 22.5, 45),
      stack = cluster([50, 36]);
    return {
      overlays: [],
      boss: BOSS,
      after: PUDDLES.map((p, i) => orderMark(p, i + 1)),
      answer: PUDDLES.map((p) => circle(p, PUDDLE_R)),
      options: [
        show([...PUDDLE_PIECES, ...PUDDLES.map((p, i) => orderMark(p, i + 1))]),
        show([...spreadHits(spread), puddle(edge), ...spread, say("3 PUDDLES ON ONE SPOT", 8)]),
        show([puddle([50, 36]), stackHit(stack), ...stack, say("3 PUDDLES UNDER THE STACK", 94)]),
        show([
          ...(
            [
              [50, 30],
              [68, 50],
              [50, 70],
            ] as Point[]
          ).flatMap((p, i) => [puddle(p), orderMark(p, i + 1)]),
        ]),
      ],
    };
  },
  "k-void-target": (role) => {
    const me = inStack(roleName({ lp: partyOf(role).lp, jobType: "Healer" })),
      stackOn = (l: Role): Overlay[] => [crushingComet(inStack(l)), target(inStack(l))];
    return {
      overlays: [...PUDDLE_PIECES, ...stackedMarks],
      boss: BOSS,
      after: [...stackOn(roleName({ lp: partyOf(role).lp, jobType: "Healer" })), tag(68, 83, "STACK ON A HEALER")],
      answer: [circle(me, 5)],
      options: [
        show([...stackOn(roleName({ lp: partyOf(role).lp, jobType: "Healer" })), tag(68, 83, "STACK")]),
        show([...stackOn("MT"), tag(68, 83, "STACK")]),
        show([...stackOn("R1"), tag(68, 83, "STACK, RANDOM DPS")]),
        show([...spreadHits(stackedMarks), ...ALL.map((l) => target(inStack(l))), tag(68, 83, "8 STACKS")]),
      ],
    };
  },
  "k-void-spread": (role) => {
    const open = (): Picture => {
      const gaps = cometSpread(role)(VOID_RESULTS),
        spreadWith = (p: Point): Overlay[] => spreadHits([...FIXED_SPREAD_MARKS, you(role, p)]);
      // Every puddle went off before Comet, so none is drawn.
      return {
        overlays: FIXED_SPREAD_MARKS,
        boss: BOSS,
        after: [...spreadWith(zoneCenter(gaps)), you(role, zoneCenter(gaps))],
        answer: [gaps],
        options: [
          hit(youIn(role, gaps), spreadWith(zoneCenter(gaps))),
          hit(youAt(role, [37, 71]), spreadWith([37, 71])),
          show([stackHit(stackedMarks), ...stackedMarks]),
          hit(youAt(role, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)]),
        ],
      };
    };
    // A tank's or a melee's spot is fixed. The other fixed spots show without yours; an open gap is the wrong answer.
    const fixed = (): Picture => {
      const mine = fromDrill("m-void", role, "spread", 4),
        gap = cometSpread("H1")(VOID_RESULTS),
        others = FIXED_SPREAD_MARKS.filter((o) => !(o.t === "mark" && o.label === role));
      const spreadWith = (p: Point): Overlay[] => spreadHits([...others, you(role, p)]),
        me = zoneCenter(mine.zone);
      return {
        overlays: others,
        boss: BOSS,
        after: [...spreadWith(me), you(role, me)],
        answer: [mine.zone],
        options: [
          hit(youIn(role, mine.zone), spreadWith(me)),
          hit(youIn(role, gap), spreadWith(zoneCenter(gap))),
          show([stackHit(stackedMarks), ...stackedMarks]),
          hit(youAt(role, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)]),
        ],
      };
    };
    return byJobType(role, { Healer: open, Ranged: open, Melee: fixed, Tank: fixed })();
  },
  "k-void-sprint": (role) => {
    const R = buildJumpSet(role, faceApproach(weapons([[180, "scythe"]])));
    const open = byJobType(role, {
        Healer: () => cometSpread(role)(VOID_RESULTS),
        Ranged: () => cometSpread(role)(VOID_RESULTS),
        Melee: () => fromDrill("m-void", role, "spread", 4).zone,
        Tank: () => fromDrill("m-void", role, "spread", 4).zone,
      })(),
      lb = zoneCenter(open);
    const waitAt = byRole<Point>(role, {
      H1: [83, 50],
      H2: [50, 17],
      M1: [17, 50],
      M2: [83, 50],
      R1: [50, 83],
      R2: [50, 17],
      MT: [17, 50],
      OT: [83, 50],
    });
    return {
      overlays: [...R.overlays, ...fixedMarksBut(role, FIXED_SPREAD_MARKS)],
      boss: STILL,
      after: [spreadHit(lb), you(role, lb), guide(lb, R.W[0].p)],
      answer: [open],
      note: "Example: the first weapon of the second set is a scythe in the south.",
      options: [
        show([spreadHit(lb), you(role, lb), guide(lb, R.W[0].p)], [open]),
        show([spreadHit(waitAt), you(role, waitAt), say("WAIT FOR HIS FACING", 8)], [open]),
        youAt(role, [70, 44]),
        show([RAIDWIDE, ...stackedMarks, say("MITIGATE, STAY PUT", 8)]),
      ],
    };
  },
  "k-void-2-start": (role) => {
    const sc = voidAgain(role, true, VOID_2_BOSS),
      first = sc.steps[0].zone,
      ps = puddlesOf(sc);
    if (!first) throw new Error("the first puddle step has no zone");
    return {
      overlays: [VOID_2_JUMP, tag(50, 8, "BOSS ON THE THIRD WEAPON")],
      boss: VOID_2_BOSS,
      after: numbered(ps),
      answer: [first],
      options: [
        show(numbered(ps), [first]),
        youAt(role, VOID_2_NORTH, 5, [puddle(VOID_2_NORTH)]),
        youAt(role, FIRST_PUDDLE, 5, [puddle(FIRST_PUDDLE)]),
        youAt(role, VOID_2_FRONT, 5, [puddle(VOID_2_FRONT)]),
      ],
    };
  },
  // Every puddle went off before Comet, so the spread draws none. The stack still shows them, as
  // a guide to its spot.
  "k-void-2": (role) => {
    const sc = voidAgain(role, true, VOID_2_BOSS),
      spread = sc.steps[3],
      gaps = stepZone(spread, VOID_RESULTS),
      marks = fixedMarksBut(role, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if (!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(role, false, VOID_2_BOSS),
      ps = puddlesOf(stackSc),
      stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if (!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)),
      pairs = pairsAt(GAPS),
      me = you(role, zoneCenter(gaps));
    return {
      overlays: [VOID_2_JUMP, tag(50, 8, "FIRST ENDED: STACK")],
      boss: VOID_2_BOSS,
      after: [tag(50, 94, "SECOND ENDS: SPREAD"), ...spreadHits([...marks, me]), ...marks, me],
      answer: [gaps],
      options: [
        show([...spreadHits([...marks, me]), ...marks, me], [gaps]),
        show([...ps.map((p) => puddle(p)), stackHit(stacked), ...stacked]),
        show([...pairs.map((p) => stackHit(p)), ...pairs.flat()]),
        show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT"), target(VOID_2_FRONT), say("TANK BUSTER", 94)]),
      ],
    };
  },
  // The reverse of k-void-2: the first ended with a spread, so the second ends with the stack.
  "k-void-2-stack": (role) => {
    const sc = voidAgain(role, true, VOID_2_BOSS),
      spread = sc.steps[3],
      gaps = stepZone(spread, VOID_RESULTS),
      marks = fixedMarksBut(role, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if (!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(role, false, VOID_2_BOSS),
      ps = puddlesOf(stackSc),
      stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if (!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)),
      pairs = pairsAt(GAPS),
      me = you(role, zoneCenter(gaps)),
      stack = [...ps.map((p) => puddle(p)), stackHit(stacked), ...stacked];
    return {
      overlays: [VOID_2_JUMP, tag(50, 8, "FIRST ENDED: SPREAD")],
      boss: VOID_2_BOSS,
      after: [tag(50, 94, "SECOND ENDS: STACK"), ...stack],
      answer: [stackZone],
      options: [
        show(stack, [stackZone]),
        show([...spreadHits([...marks, me]), ...marks, me]),
        show([...pairs.map((p) => stackHit(p)), ...pairs.flat()]),
        show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT"), target(VOID_2_FRONT), say("TANK BUSTER", 94)]),
      ],
    };
  },
  // The pairs at their wtfdig spots. The tank and melee pairs stand on waymarks D and B, so they
  // show as their stack only, and the waymarks stay readable.
  "k-orbital": (role) => {
    const sides = [
      {
        poly: [CENTER, [0, 0], [0, 100]] as Point[],
      },
      {
        poly: [CENTER, [100, 0], [100, 100]] as Point[],
      },
    ];
    return {
      overlays: [],
      boss: BOSS,
      after: [...FIRE_AND_FURY, you(role, orbitalSide(role))],
      answer: sides,
      options: [
        show([...FIRE_AND_FURY, you(role, orbitalSide(role))], sides),
        hit(youAt(role, [50, 64]), FIRE_AND_FURY),
        hit(youAt(role, [50, 36]), FIRE_AND_FURY),
        hit(youAt(role, [50, 94]), FIRE_AND_FURY),
      ],
    };
  },
  "k-orbital-move": (role) => {
    const O = withSeed("HECT", buildOrbital),
      [a, b] = O.steps.map((st) => st.zone);
    if (!a || !b || !("fn" in a) || !("fn" in b)) throw new Error("the Orbital Omen zones are rule zones");
    // The spots are under the boss, so each tag goes just outside its spot, away from his dot.
    const beside = (p: Point): Point => addVec(p, unit([p[0] - CENTER[0], p[1] - CENTER[1]]), TAG_OUT);
    const [ta, tb] = [beside(a.label), beside(b.label)];
    const route = [guide(a.label, b.label), tag(ta[0], ta[1], "START"), tag(tb[0], tb[1], "#2")];
    const first = O.steps[0].reveal ?? [];
    return {
      overlays: O.overlays,
      boss: BOSS,
      after: route,
      answer: [a, b],
      note: "One pattern. Start where the #2 lines cross. After #1, cross under the boss. After #2, cross back.",
      options: [
        show([...first, ...route], [a, b]),
        hit(youAt(role, [50, 96]), [fakeCircle(CENTER, FAKE.circle)]),
        youAt(role, [50, 36]),
        youAt(role, [50, 64]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const VOID_PARTY: Partial<Record<string, (role: Role) => Partial<Record<Role, Point>>>> = {
  // You stand with the others, at the third puddle.
  "k-void": (role) => ({ ...around(role, PUDDLES[2]), [role]: PUDDLES[2] }),
  "k-void-spread": (role) => sceneParty(voidAgain(role, true, BOSS), 3, PARTY_SIZES),
  "k-void-sprint": (role) => sceneParty(voidAgain(role, true, BOSS), 3, PARTY_SIZES),
  "k-void-2": (role) => sceneParty(voidAgain(role, true, VOID_2_BOSS), 3, PARTY_SIZES),
  // You on your first drop, where the drill's first step puts you.
  "k-void-2-start": (role) => {
    const sc = voidAgain(role, true, VOID_2_BOSS),
      first = sc.steps[0];
    return { ...sceneParty(sc, 0, PARTY_SIZES), ...(first.zone ? { [role]: first.stand ?? zoneCenter(first.zone) } : {}) };
  },
  "k-orbital": (role) => around(role, orbitalSide(role)),
  "k-orbital-move": (role) => {
    const z = withSeed("HECT", buildOrbital).steps[0].zone;
    // You at the start, the others around you.
    return z ? { ...around(role, zoneCenter(z)), [role]: zoneCenter(z) } : {};
  },
};
