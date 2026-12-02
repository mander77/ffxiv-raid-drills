// The Learn pictures of Void Stardust and Orbital Omen.
import { addVec, stepZone, unit, zoneCenter } from "../../../../../lib/geometry";
import { partyOf, slotName } from "../../../../../lib/party";
import { withSeed } from "../../../../../lib/random";
import { byRole, bySlot } from "../../../../../lib/slots";
import type { Overlay, Picture, Point, SlotName } from "../../../../../types";
import { crushingComet, PUDDLE_R, spreadHit } from "../../attacks";
import {
  ALL,
  around,
  asDrops,
  at,
  CENTER,
  circle,
  cluster,
  FAKE,
  fakeCircle,
  fakeDonut,
  fixedMarksBut,
  fromDrill,
  GAPS,
  guide,
  hit,
  inStack,
  mark,
  numbered,
  orbitalSide,
  PUDDLE_PIECES,
  PUDDLES,
  pairsAt,
  puddle,
  puddlesOf,
  RAIDWIDE,
  ring,
  STILL,
  say,
  sceneParty,
  show,
  spreadHits,
  stackedMarks,
  stackHit,
  tag,
  target,
  VOID_2_AT,
  VOID_2_BOSS,
  VOID_2_FRONT,
  VOID_2_JUMP,
  VOID_2_NORTH,
  VOID_RESULTS,
  weapons,
  you,
  youAt,
  youIn,
} from "../../pictures/helpers";
import { BOSS } from "../shared";
import { buildJumpSet, faceApproach } from "../weapons";
import { FIRST_PUDDLE } from "./plan";
import { buildOrbital, FIRE_AND_FURY, FIXED_SPREAD_MARKS, spreadMarks, voidAgain } from "./scenes";
import { cometSpread } from "./zones";

/** How far out from an Orbital Omen spot its tag sits, so it clears the boss's dot: the app's choice. */
const TAG_OUT = 7;

/** These Learn pictures, by card id. */
export const VOID_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  "k-void": (s) => {
    const mine = ALL.findIndex((w) => w[0] === s),
      edge = at(22.5 + mine * 45, 40),
      spread = ring(ALL, 40, 22.5, 45),
      stack = cluster([50, 36]);
    return {
      overlays: [],
      boss: BOSS,
      after: PUDDLES.map((p, i) => tag(p[0], p[1], String(i + 1))),
      answer: PUDDLES.map((p) => circle(p, PUDDLE_R)),
      options: [
        show([...PUDDLE_PIECES, ...PUDDLES.map((p, i) => tag(p[0], p[1], String(i + 1)))]),
        show([...spreadHits(spread), puddle(edge), ...spread, say("3 PUDDLES ON ONE SPOT", 8)]),
        show([puddle([50, 36]), stackHit(stack), ...stack, say("3 PUDDLES UNDER THE STACK", 94)]),
        show([
          ...(
            [
              [50, 30],
              [68, 50],
              [50, 70],
            ] as Point[]
          ).flatMap((p, i) => [puddle(p), tag(p[0], p[1], String(i + 1))]),
        ]),
      ],
    };
  },
  "k-void-target": (s) => {
    const me = inStack(slotName({ lp: partyOf(s).lp, role: "Healer" })),
      stackOn = (l: string): Overlay[] => [crushingComet(inStack(l)), target(inStack(l))];
    return {
      overlays: [...PUDDLE_PIECES, ...stackedMarks],
      boss: BOSS,
      after: [...stackOn(slotName({ lp: partyOf(s).lp, role: "Healer" })), tag(68, 83, "STACK ON A HEALER")],
      answer: [circle(me, 5)],
      options: [
        show([...stackOn(slotName({ lp: partyOf(s).lp, role: "Healer" })), tag(68, 83, "STACK")]),
        show([...stackOn("MT"), tag(68, 83, "STACK")]),
        show([...stackOn("R1"), tag(68, 83, "STACK, RANDOM DPS")]),
        show([...spreadHits(stackedMarks), ...ALL.map(([l]) => target(inStack(l))), tag(68, 83, "8 STACKS")]),
      ],
    };
  },
  "k-void-spread": (s) => {
    const open = (): Picture => {
      const gaps = cometSpread(s)(VOID_RESULTS),
        spreadWith = (p: Point): Overlay[] => spreadHits([...FIXED_SPREAD_MARKS, you(s, p)]);
      // Every puddle went off before Comet, so none is drawn.
      return {
        overlays: FIXED_SPREAD_MARKS,
        boss: BOSS,
        after: [...spreadWith(zoneCenter(gaps)), you(s, zoneCenter(gaps))],
        answer: [gaps],
        options: [
          hit(youIn(s, gaps), spreadWith(zoneCenter(gaps))),
          hit(youAt(s, [37, 71]), spreadWith([37, 71])),
          show([stackHit(stackedMarks), ...stackedMarks]),
          hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)]),
        ],
      };
    };
    // A tank's or a melee's spot is fixed. The other fixed spots show without yours; an open gap is the wrong answer.
    const fixed = (): Picture => {
      const mine = fromDrill("m-void", s, "spread", 4),
        gap = cometSpread("H1")(VOID_RESULTS),
        others = FIXED_SPREAD_MARKS.filter((o) => !(o.t === "mark" && o.label === s));
      const spreadWith = (p: Point): Overlay[] => spreadHits([...others, you(s, p)]),
        me = zoneCenter(mine.zone);
      return {
        overlays: others,
        boss: BOSS,
        after: [...spreadWith(me), you(s, me)],
        answer: [mine.zone],
        options: [
          hit(youIn(s, mine.zone), spreadWith(me)),
          hit(youIn(s, gap), spreadWith(zoneCenter(gap))),
          show([stackHit(stackedMarks), ...stackedMarks]),
          hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)]),
        ],
      };
    };
    return byRole(s, { Healer: open, Ranged: open, Melee: fixed, Tank: fixed })();
  },
  "k-void-sprint": (s) => {
    const R = buildJumpSet(s, faceApproach(weapons([[180, "scythe"]])));
    const open = byRole(s, {
        Healer: () => cometSpread(s)(VOID_RESULTS),
        Ranged: () => cometSpread(s)(VOID_RESULTS),
        Melee: () => fromDrill("m-void", s, "spread", 4).zone,
        Tank: () => fromDrill("m-void", s, "spread", 4).zone,
      })(),
      lb = zoneCenter(open);
    const waitAt = bySlot<Point>(s, {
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
      overlays: [...R.overlays, ...fixedMarksBut(s, FIXED_SPREAD_MARKS)],
      boss: STILL,
      after: [spreadHit(lb), you(s, lb), guide(lb, R.W[0].p)],
      answer: [open],
      note: "Example: the first weapon of the second set is a scythe in the south.",
      options: [
        show([spreadHit(lb), you(s, lb), guide(lb, R.W[0].p)], [open]),
        show([spreadHit(waitAt), you(s, waitAt), say("WAIT FOR HIS FACING", 8)], [open]),
        youAt(s, [70, 44]),
        show([RAIDWIDE, ...stackedMarks, say("MITIGATE, STAY PUT", 8)]),
      ],
    };
  },
  "k-void-2-start": (s) => {
    const sc = voidAgain(s, true, VOID_2_BOSS),
      first = sc.steps[0].z,
      ps = puddlesOf(sc);
    if (!first) throw new Error("the first puddle step has no zone");
    return {
      overlays: [VOID_2_JUMP, tag(50, 8, "BOSS ON THE THIRD WEAPON")],
      boss: VOID_2_BOSS,
      after: numbered(ps),
      answer: [first],
      options: [
        show(numbered(ps), [first]),
        youAt(s, VOID_2_NORTH, 5, [puddle(VOID_2_NORTH)]),
        youAt(s, FIRST_PUDDLE, 5, [puddle(FIRST_PUDDLE)]),
        youAt(s, VOID_2_FRONT, 5, [puddle(VOID_2_FRONT)]),
      ],
    };
  },
  // Every puddle went off before Comet, so the spread draws none. The stack still shows them, as
  // a guide to its spot.
  "k-void-2": (s) => {
    const sc = voidAgain(s, true, VOID_2_BOSS),
      spread = sc.steps[3],
      gaps = stepZone(spread, VOID_RESULTS),
      marks = fixedMarksBut(s, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if (!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(s, false, VOID_2_BOSS),
      ps = puddlesOf(stackSc),
      stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if (!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)),
      pairs = pairsAt(GAPS),
      me = you(s, zoneCenter(gaps));
    return {
      overlays: [VOID_2_JUMP, tag(50, 8, "FIRST ENDED: STACK")],
      boss: VOID_2_BOSS,
      after: [tag(50, 94, "SECOND ENDS: SPREAD"), ...spreadHits([...marks, me]), ...marks, me],
      answer: [gaps],
      options: [
        show([...spreadHits([...marks, me]), ...marks, me], [gaps]),
        show([...ps.map((p) => puddle(p)), stackHit(stacked), ...stacked]),
        show([...pairs.map((p) => stackHit(p)), ...pairs.flat()]),
        show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT", "T"), target(VOID_2_FRONT), say("TANK BUSTER", 94)]),
      ],
    };
  },
  // The reverse of k-void-2: the first ended with a spread, so the second ends with the stack.
  "k-void-2-stack": (s) => {
    const sc = voidAgain(s, true, VOID_2_BOSS),
      spread = sc.steps[3],
      gaps = stepZone(spread, VOID_RESULTS),
      marks = fixedMarksBut(s, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if (!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(s, false, VOID_2_BOSS),
      ps = puddlesOf(stackSc),
      stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if (!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)),
      pairs = pairsAt(GAPS),
      me = you(s, zoneCenter(gaps)),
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
        show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT", "T"), target(VOID_2_FRONT), say("TANK BUSTER", 94)]),
      ],
    };
  },
  // The pairs at their wtfdig spots. The tank and melee pairs stand on waymarks D and B, so they
  // show as their stack only, and the waymarks stay readable.
  "k-orbital": (s) => {
    const sides = [
      {
        poly: [
          [50, 50],
          [0, 0],
          [0, 100],
        ] as Point[],
      },
      {
        poly: [
          [50, 50],
          [100, 0],
          [100, 100],
        ] as Point[],
      },
    ];
    return {
      overlays: [],
      boss: BOSS,
      after: [...FIRE_AND_FURY, you(s, orbitalSide(s))],
      answer: sides,
      options: [
        show([...FIRE_AND_FURY, you(s, orbitalSide(s))], sides),
        hit(youAt(s, [50, 64]), FIRE_AND_FURY),
        hit(youAt(s, [50, 36]), FIRE_AND_FURY),
        hit(youAt(s, [50, 94]), FIRE_AND_FURY),
      ],
    };
  },
  "k-orbital-move": (s) => {
    const O = withSeed("HECT", buildOrbital),
      [a, b] = O.steps.map((st) => st.z);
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
        hit(youAt(s, [50, 96]), [fakeCircle(CENTER, FAKE.circle)]),
        youAt(s, [50, 36]),
        youAt(s, [50, 64]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const VOID_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-void": (s) => around(s, PUDDLES[2]),
  "k-void-spread": (s) => sceneParty(voidAgain(s, true, BOSS), 3),
  "k-void-sprint": (s) => sceneParty(voidAgain(s, true, BOSS), 3),
  "k-void-2": (s) => sceneParty(voidAgain(s, true, VOID_2_BOSS), 3),
  "k-void-2-start": (s) => sceneParty(voidAgain(s, true, VOID_2_BOSS), 0),
  "k-orbital": (s) => around(s, orbitalSide(s)),
  "k-orbital-move": (s) => {
    const z = withSeed("HECT", buildOrbital).steps[0].z;
    return z ? around(s, zoneCenter(z)) : {};
  },
};
