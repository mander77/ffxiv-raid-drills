// Phase 3 of the full fight: Arena Split, Massive Meteor and Arcadion Avalanche.

import { zoneCenter } from "../../../../lib/geometry";
import { random } from "../../../../lib/random";
import type { FightSeg, Role } from "../../../../types";
import {
  avalancheScene,
  firstRound,
  firstTowerEnd,
  firstTowersScene,
  homeSide,
  massiveScene,
  otherEnd,
  otherSide,
  portalAt,
  randomHalf,
  randomSide,
  randomStackWearer,
  roundPair,
  SPLIT_INNER,
  type SplitEnd,
  type SplitSide,
  splitPlans,
  splitRound,
  splitTowers,
} from "../mechanics/split";
import { cactbot, castStart, lineEnd } from "../sources";
import { choose, type M11sChoices } from "./picks";
import { drill } from "./shared";

/** The lineup and the first towers. The first towers' scene comes with the rest of Arena Split
    (arenaSplit), once the tether round is known. */
export function phase3(role: Role) {
  const lineup: FightSeg = {
    title: "Arena Split: Lineup",
    drills: ["m-split-line"],
    scene: drill("m-split-line", role),
    quarterTurns: 0,
    from: castStart("Flatliner", "Flatliner (split)"),
    due: [cactbot("Flatliner (split)"), cactbot("Majestic Meteor")],
  };
  // Its scene comes with the rest of Arena Split below, once the tether round is known.
  const firstTowers: FightSeg = {
    title: "Arena Split: First Towers",
    drills: ["m-split-tower"],
    scene: drill("m-split-tower", role),
    quarterTurns: 0,
    from: cactbot("--tethers--", 3),
    due: [cactbot("Explosion", 6)],
  };
  return { segs: [lineup, firstTowers], firstTowers };
}

/** Phase 3's segments, as phase3 built them. */
export type Phase3 = ReturnType<typeof phase3>;

/* The rest of Arena Split, built last so the random parts above keep their codes. You have a
   tether in one round of the two and not in the other. Each tower knocks you away from its
   middle. A tether ends on the platform across from its portal: when its portal is on your
   side, the tower knocks you across; when it is already across, you stay. Without a tether
   you stay, and the knockback sends you to the other end of your platform. A tether waits a
   step back until the Fire Breath markers ("--Fire Breath Markers--"). Everyone is in close
   when the first puddle's cast starts (cactbot's "--meteor 1--"). Each puddle drops when its cast starts ("--meteor 1--" to "--meteor 3--") and goes
   off 3 seconds later (MajesticMeteorAOE). The tethers and markers resolve with Fire Breath.
   Your end of the platform is where the tower threw you: across, you land at the tower's end;
   staying, at the other end. You bait the puddles toward it, and your portal is in the other
   half, so a tether ends away from it. The side portal lines cover a random half of each
   platform each round. The side whose tether portals are near the ends is random each round,
   and so are the other tethered players and the side of your portal; in the second round the
   tethers swap. Then the boss faces a random platform and turns to the other over a random
   side. */
export function arenaSplit(role: Role, c: M11sChoices, p3: Phase3) {
  const t1 = choose(c.tether, random() < 0.5 ? "first" : "second") === "first";
  const end = (): SplitEnd => (random() < 0.5 ? "north" : "south");
  // Two draws that once picked your end in a tether round, kept so the picks after them keep their codes.
  end();
  end();
  const face: SplitSide = random() < 0.5 ? "west" : "east",
    swing = end();
  const cover1 = randomHalf(),
    cover2 = randomHalf(),
    ends1 = randomSide(),
    ends2 = randomSide();
  // The side of your tether's portal in each round: you end on the platform across from it.
  const portalSide1 = randomSide(),
    portalSide2 = randomSide();
  // The end the side portal lines' portals stand at, in each round.
  const lineEnd1 = end(),
    lineEnd2 = end();
  // Where a tower throws you: across (a tether whose portal is on your side) keeps you at the
  // tower's end; staying (no tether, or a portal already across) sends you to the other end.
  // Round 1 starts at your first tower, round 2 at the tower where round 1 ended.
  const home = homeSide(role),
    tower1 = firstTowerEnd(role);
  const thrownEnd = (side: SplitSide, at: SplitEnd, portalSide: SplitSide | null): SplitEnd => (portalSide === side ? at : otherEnd(at));
  // The first round's tethers, and whether you walk back to your tower's end (firstRound).
  const first1 = firstRound(role, t1);
  const end1 = first1.walk ? tower1 : thrownEnd(home, tower1, t1 ? portalSide1 : null),
    side1 = t1 ? otherSide(portalSide1) : home;
  const end2 = thrownEnd(side1, end1, t1 ? null : portalSide2),
    side2 = t1 ? side1 : otherSide(portalSide2);
  // Where everyone else resolves each round, around your own quadrants.
  const plans = splitPlans(role, t1, { side: side1, end: end1 }, { side: side2, end: end2 }, first1.tethered1);
  const WRATH = "Majestic Meteowrath/Majestic Meteorain/Fire Breath";
  const round = (n: number, tether: boolean): number[] => [
    ...(tether ? [cactbot("--Fire Breath Markers--", n)] : []),
    cactbot("--meteor 1--", n),
    cactbot("--meteor 2--", n),
    cactbot("--meteor 3--", n),
    cactbot(WRATH, n),
  ];
  // The first towers come with the round 1 tethers: yours, if you have one, shows from the start,
  // so you can see before the knockback which way it needs you to go. Its portal is in the half
  // away from where round 1 ends.
  p3.firstTowers.scene = firstTowersScene(role, t1 ? { portal: portalAt(portalSide1, otherEnd(end1), ends1) } : null, ends1, plans);
  const rounds: FightSeg[] = [
    {
      title: "Arena Split: Fire Breath",
      drills: ["m-split-fire"],
      scene: splitRound(role, {
        tether: t1,
        side: side1,
        end: end1,
        covered: cover1,
        endsSide: ends1,
        plan: plans.r1,
        lineEnd: lineEnd1,
        pair: roundPair(role, plans),
      }),
      quarterTurns: 0,
      from: cactbot("Explosion", 6),
      due: round(1, t1),
    },
    {
      title: "Arena Split: Second Towers",
      drills: ["m-split-towers2"],
      scene: splitTowers(role, {
        side: side1,
        end: end1,
        tether: t1 ? null : { portal: portalAt(portalSide2, otherEnd(end2), ends2) },
        endsSide: ends2,
        plans,
      }),
      quarterTurns: 0,
      from: cactbot("--tethers--", 4),
      due: [cactbot("Explosion", 7)],
    },
    {
      title: "Arena Split: Fire Breath (Second Time)",
      drills: ["m-split-fire"],
      scene: splitRound(role, { tether: !t1, side: side2, end: end2, covered: cover2, endsSide: ends2, plan: plans.r2, lineEnd: lineEnd2 }),
      quarterTurns: 0,
      from: cactbot("Explosion", 7),
      due: round(2, !t1),
    },
  ];
  const massive: FightSeg = {
    title: "Massive Meteor",
    drills: ["m-massive"],
    scene: massiveScene(role, side2, { who: role, end: end2 }, plans.r2),
    quarterTurns: 0,
    from: castStart("MassiveMeteorBoss", "Massive Meteor (castbar)"),
    due: [lineEnd("Massive Meteor x5")],
    // The party waits where the stack goes, and holds it from the first hit until the fifth.
    pre: zoneCenter(SPLIT_INNER[side2]),
    firstHit: cactbot("Massive Meteor x5"),
  };
  /* The towers' cast starts at 7:28.8, while Massive Meteor still hits, so they show once it ends.
     The boss turns to the platform he grabs when his own cast starts (7:33.1): before that,
     nobody can know where to go. */
  const avalanche: FightSeg = {
    title: "Arcadion Avalanche",
    drills: ["m-avalanche"],
    scene: avalancheScene(role, { side: side2, end: end2, face, swing, plan: plans.r2 }),
    quarterTurns: 0,
    from: lineEnd("Massive Meteor x5"),
    turn: { at: castStart("ArcadionAvalancheBoss1", "Arcadion Avalanche (castbar)"), f: face === "west" ? 270 : 90, hidden: 2 },
    due: [cactbot("Explosion", 8), cactbot("Arcadion Avalanche")],
  };
  rounds.push(massive, avalanche);
  return { rounds, massive, avalanche, t1, side2, plans };
}

/** Arena Split's random parts, as arenaSplit rolled them. */
export type ArenaSplit = ReturnType<typeof arenaSplit>;

/** Who has Massive Meteor's stack marker is random too, so it is drawn after every other random part. */
export function drawMassiveStack(role: Role, split: ArenaSplit): void {
  split.massive.scene = massiveScene(role, split.side2, randomStackWearer(role, split.plans.r2), split.plans.r2);
}
