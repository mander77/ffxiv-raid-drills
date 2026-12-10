// Phase 1 of the full fight: Raw Steel Trophy, the Assault Evolved sets, Void Stardust, Dance of
// Domination and Ultimate Trophy Weapons.

import { random } from "../../../../lib/random";
import type { FightSeg, Role } from "../../../../types";
import { behind, FIRST_PUDDLE, randomStackHealer, voidAgain, voidIntoWeapons } from "../mechanics/void";
import { assaultScene, buildAssault, buildAssault2, buildUltimate, ultimateScene } from "../mechanics/weapons";
import { bossmod, cactbot, castStart, tenth, ultimateSpawns } from "../sources";
import { choose, type M11sChoices, orderOf, titleCase } from "./picks";
import { drill } from "./shared";

/* A Void Stardust puddle drops under you when its 3.0-second cast starts (Cometite in BossMod)
   and goes off at cactbot's line, 3 seconds later. Where you drop it counts when it drops, so
   you can leave immediately. */
const placed = (hits: number[]): number[] => hits.map((t) => tenth(t - bossmod("Cometite").cast));
// The hits of each Assault Evolved set, and the Cometite puddles of each Void Stardust.
const weapons = (n: number): number[] => [
  cactbot("Assault Evolved 1", n),
  cactbot("Assault Evolved 2", n),
  cactbot("Assault Evolved 3", n),
];
export const SET1 = weapons(1),
  SET2 = weapons(2),
  ULTIMATE = [...weapons(3), cactbot("Assault Evolved 4"), cactbot("Assault Evolved 5"), cactbot("Assault Evolved 6")];
/* When the boss lands on each weapon: cactbot's "--jump--" lines, 2 seconds before each hit.
   The third jump of the second set is "--jump scythe--". */
const JUMPS1 = [cactbot("--jump 1--"), cactbot("--jump 2--"), cactbot("--jump 3--")];
const JUMPS2 = [cactbot("--jump 1--", 2), cactbot("--jump 2--", 2), cactbot("--jump scythe--")];
const JUMPS_ULTIMATE = [
  cactbot("--jump 1--", 3),
  cactbot("--jump 2--", 3),
  cactbot("--jump 3--", 2),
  cactbot("--jump 4--"),
  cactbot("--jump 5--"),
  cactbot("--jump 6--"),
];
export const puddles = (n: number): number[] => [cactbot("Cometite 1", n), cactbot("Cometite 2", n), cactbot("Cometite 3", n)];

/** Phase 1's segments, and the random parts that later phases and the fight's summary need. */
export function phase1(role: Role, c: M11sChoices) {
  const w1 = choose(c.raw, random() < 0.5 ? "axe" : "scythe"),
    w2 = w1 === "axe" ? "scythe" : "axe";
  const stackFirst = choose(c.void, random() < 0.5 ? "stack" : "spread") === "stack";
  // Built in this order on purpose: a fight code replays the same random calls in the same order.
  const A1 = buildAssault(role, orderOf(c.set1)),
    assault1 = assaultScene(A1, role),
    A2 = buildAssault2(role, orderOf(c.set2));
  /* Assault Evolved (ability B417) has a 6.0-second cast, so the boss turns to the first weapon
     6.0 seconds before cactbot's line: at 0:42.2 for the first set (line 0:48.2) and 1:26.7 for
     the second (line 1:32.7). That leaves about 8 seconds before the first hit. */
  const face1 = assault1.bossByStep?.(0).f;
  // The boss after the third weapon of the second set. He stays there for the second Void Stardust.
  const lastBoss = A2.states[A2.states.length - 1];
  /* Each click is due when the hit that checks it lands, in seconds into the fight. A scene
     appears when its cast starts (cactbot's StartsUsing or the ability before it). When the
     mechanic before it ends just then, the scene waits for the first cactbot line after that
     mechanic's last hit, so its result stays on the arena for a moment. */
  // Built one by one in fight order, so their random parts keep their order. The Void Stardust
  // segments get their stack marker at the end (drawVoidStacks).
  const raw1: FightSeg = {
    title: "Raw Steel Trophy: " + titleCase(w1),
    drills: ["m-raw-" + w1],
    scene: drill("m-raw-" + w1, role),
    quarterTurns: 0,
    from: castStart("RawSteelTrophyAxe", "Raw Steel Trophy (Scythe/Axe)"),
    due: [cactbot("Heavy Hitter (Scythe)/Impact x6 (Axe)")],
  };
  const assault: FightSeg = {
    title: "Assault Evolved",
    drills: ["m-assault"],
    scene: assault1,
    quarterTurns: 0,
    from: cactbot("Trophy Weapons"),
    turn: face1 != null ? { at: castStart("AssaultEvolvedLongCast", "Assault Evolved"), f: face1, hidden: A1.steps.length } : undefined,
    due: SET1,
    jumps: JUMPS1,
  };
  // The second set of weapons spawns when this Void Stardust starts, and the drill runs through all three.
  const void1: FightSeg = {
    title: "Void Stardust into the Second Weapons",
    drills: ["m-void"],
    scene: voidIntoWeapons(role, !stackFirst, A2),
    quarterTurns: 0,
    from: cactbot("Trophy Weapons", 2),
    turn: { at: castStart("AssaultEvolvedLongCast", "Assault Evolved", 2), f: A2.W[0].a, hidden: A2.steps.length },
    due: [cactbot("Void Stardust"), ...placed(puddles(1)), cactbot("Comet"), ...SET2],
    jumps: JUMPS2,
    pre: FIRST_PUDDLE,
  };
  // 1:46 is typed by hand: no cactbot line comes between the last weapon (1:45.1) and the first
  // puddle (1:47.2). A question for the owner.
  const void2: FightSeg = {
    title: "Void Stardust (Second Time)",
    drills: ["m-void-2"],
    scene: voidAgain(role, stackFirst, lastBoss),
    quarterTurns: 0,
    from: 106,
    due: [...placed(puddles(2)), cactbot("Comet", 2)],
    pre: behind(lastBoss),
  };
  const segs: FightSeg[] = [
    raw1,
    assault,
    void1,
    void2,
    // The lines on the floor show only with the 7th and last hit, so the scene with the lines
    // appears then, not at the Trophy cast. Until then the arena stays empty.
    {
      title: "Dance of Domination",
      drills: ["m-dance"],
      scene: drill("m-dance", role),
      quarterTurns: Math.floor(random() * 4),
      from: cactbot("Dance of Domination 7"),
      due: [cactbot("Eye of the Hurricane")],
    },
    {
      title: "Raw Steel Trophy: " + titleCase(w2),
      drills: ["m-raw-" + w2],
      scene: drill("m-raw-" + w2, role),
      quarterTurns: 0,
      from: cactbot("Raw Steel Trophy Axe", 2),
      due: [cactbot("Heavy Hitter (Scythe)", 2)],
    },
  ];
  // Ultimate Trophy Weapons is built here, after the Dance of Domination turn, as it always was.
  const U = buildUltimate(role, c.ult === "random" ? undefined : c.ult === "cw");
  segs.push(
    {
      title: "Ultimate Trophy Weapons",
      drills: ["m-ultimate"],
      scene: ultimateScene(U, true),
      quarterTurns: 0,
      from: cactbot("Ultimate Trophy Weapons"),
      due: ULTIMATE,
      jumps: JUMPS_ULTIMATE,
      spawns: ultimateSpawns(),
    },
    {
      title: "Tornadoes",
      drills: ["m-tornado"],
      scene: drill("m-tornado", role),
      quarterTurns: 0,
      from: cactbot("--middle--", 5),
      due: [cactbot("Powerful Gust")],
    },
  );
  return { segs, void1, void2, w1, w2, stackFirst, A1, A2, U, lastBoss };
}

/** Phase 1's random parts, as phase1 rolled them. */
export type Phase1 = ReturnType<typeof phase1>;

/** The healer with Crushing Comet's stack marker, in the Void Stardust that ends in a stack. It is
    random too, so it is drawn after every other random part. */
export function drawVoidStacks(role: Role, p1: Phase1): void {
  const comet = randomStackHealer(role);
  p1.void1.scene = voidIntoWeapons(role, !p1.stackFirst, p1.A2, comet);
  p1.void2.scene = voidAgain(role, p1.stackFirst, p1.lastBoss, comet);
}
