// Phase 4 of the full fight: Great Wall of Fire and Orbital Omen again, Ecliptic Stampede and
// Heartbreak Kick.

import { partyOf } from "../../../../lib/party";
import { random } from "../../../../lib/random";
import type { FightSeg, Scene, SlotName } from "../../../../types";
import {
  ECL_CORNERS,
  type EclBaiter,
  type EclMeteors,
  type EclStart,
  type EclWall,
  eclBaiter,
  eclFourWayScene,
  eclipticFreeScene,
  eclipticScene,
  eclStarts,
  eclTwoWayScene,
  eclWallOf,
  meleeEclScene,
  meleeFourWayScene,
  meleeTwoWayScene,
  tankEclScene,
} from "../mechanics/ecliptic";
import { cactbot, castStart } from "../sources";
import { wallOfFire } from "./phase2";
import { choose, type M11sChoices } from "./picks";
import { drill, LATER } from "./shared";

/* Where the proximity AoEs land, and who is marked with a healer: every start is as likely
   (eclStarts), less those the picks rule out. The wall follows from them, so a healer gets the
   north wall only when both healers are marked. The north wall needs one pattern for each healer,
   so a north wall pick wins over a proximity AoE pick that does not fit it. */
function healerEcliptic(baiter: EclBaiter, c: M11sChoices, roll: number): { start: EclStart; wall: EclWall | "none"; meteors: EclMeteors } {
  const fits = (e: EclStart, meteors: boolean): boolean =>
    (c.wall === "random" || eclWallOf(baiter, e) === c.wall) && (!meteors || c.meteors === "random" || e.meteors === c.meteors);
  const both = eclStarts(baiter).filter((e) => fits(e, true)),
    starts = both.length ? both : eclStarts(baiter).filter((e) => fits(e, false));
  const start = starts[Math.floor(roll * starts.length)];
  return { start, wall: eclWallOf(baiter, start), meteors: start.meteors };
}

/* Phases 2 to 4 are built after Phase 1 on purpose, so a fight code made before they existed
   still replays the same Phase 1. Ecliptic Stampede's random parts are rolled first of them. At
   9:31 the boss casts Two-way or Four-way Fireball, and your Ecliptic Stampede puddles went down
   along the north or the south wall. */
export function eclipticRolls(s: SlotName, c: M11sChoices) {
  const four = choose(c.fireball, random() < 0.5 ? "four" : "two") === "four",
    wallRoll = random();
  /* A melee or a tank is never marked: only where the proximity AoEs land is random, from the same
     roll. A tank is always tethered, to the corner below. */
  const melee = partyOf(s).role === "Melee",
    tank = partyOf(s).role === "Tank";
  const { start, wall, meteors } =
    melee || tank
      ? { start: null, wall: "none" as const, meteors: choose(c.meteors, wallRoll < 0.5 ? "nw-se" : "ne-sw") }
      : healerEcliptic(eclBaiter(s), c, wallRoll);
  // With no puddles, the corner your tether ends in (it follows from your portal).
  const corner = ECL_CORNERS[Math.floor(random() * ECL_CORNERS.length)],
    place = wall === "none" ? corner : wall;
  const fireball = four ? "Four-way Fireball" : "Two-way Fireball",
    ecl = four ? "m-ecl-four" : "m-ecl-two";
  return { four, start, wall, meteors, corner, place, fireball, ecl };
}

/** Ecliptic Stampede's random parts, as eclipticRolls rolled them. */
export type EclipticRolls = ReturnType<typeof eclipticRolls>;

/** Great Wall of Fire and Orbital Omen again, then Ecliptic Stampede. Ecliptic Stampede's scenes
    are built at the end (drawEcliptic), once every other random part is rolled. */
export function phase4(s: SlotName, e: EclipticRolls): FightSeg[] {
  const melee = partyOf(s).role === "Melee";
  return [
    ...wallOfFire(2, s),
    {
      title: "Orbital Omen",
      drills: ["m-orbital"],
      scene: drill("m-orbital", s),
      quarterTurns: 0,
      from: cactbot("Orbital Omen (castbar)", 2),
      due: [cactbot("Orbital Omen 1", 2), cactbot("Orbital Omen 2", 2), cactbot("Orbital Omen 3", 2), cactbot("Orbital Omen 4", 2)],
    },
    {
      title: e.wall === "none" ? "Ecliptic Stampede: Towers and Tether" : "Ecliptic Stampede: Puddles",
      drills: [e.wall === "none" ? "m-ecl-towers" : "m-ecl-start"],
      scene: LATER,
      quarterTurns: 0,
      from: cactbot("--middle--", 7),
      // Its scene is built at the end, once every other random part is rolled.
      // Your start spot as the markers come (with the Mammoth Meteor cast). Marked: one drop at each
      // Atomic Impact, then your wait spot as the tether lines go off. Not marked: under the boss by
      // the first Atomic Impact, in your tower when it goes off, at your corner as the tether lines go off.
      // A melee: under the boss as the markers come, on the edge of your tower, by the boss as the lines go off.
      // The tower step is asked (and the towers show) when their cast starts: the step before it,
      // under the boss while the puddles drop, is due then.
      due: melee
        ? [
            castStart("MammothMeteor", "Mammoth Meteor x2"),
            castStart("CosmicKissEcliptic", "Cosmic Kiss", 4),
            cactbot("Cosmic Kiss", 4),
            cactbot("Majestic Meteowrath x4"),
          ]
        : e.wall === "none"
          ? [
              castStart("MammothMeteor", "Mammoth Meteor x2"),
              castStart("CosmicKissEcliptic", "Cosmic Kiss", 4),
              cactbot("Cosmic Kiss", 4),
              cactbot("Majestic Meteowrath x4"),
            ]
          : [
              castStart("MammothMeteor", "Mammoth Meteor x2"),
              ...([1, 2, 3, 4, 5, 6] as const).map((n) => cactbot(`Atomic Impact ${n}`)),
              cactbot("Majestic Meteowrath x4"),
            ],
    },
    {
      title: "Ecliptic Stampede: " + e.fireball,
      drills: [e.ecl],
      scene: LATER,
      quarterTurns: 0,
      from: cactbot("Majestic Meteowrath x4"),
      due: [cactbot("Two-way Fireball / Four-way Fireball")],
    },
  ];
}

/* Heartbreak Kick, last so the random parts above keep their codes. Its tower is hit 5, then 6,
   then 7 times. Each set asks twice, at its first hit and at its last, so you hold your spot
   for the whole set, and the tower stays until the last hit. Either the party soaks it, or the
   tanks do with invulns (your pick). It shows from the start of its 5-second cast: from its end,
   the first hit comes 1.1 seconds later, too soon to walk in from the rest formation. */
export function heartbreakKick(s: SlotName, c: M11sChoices) {
  const kick = choose(c.kick, random() < 0.5 ? "party" : "tanks");
  const kickDrill = drill("m-hb", s, kick);
  const kickScene: Scene = {
    ...kickDrill,
    steps: kickDrill.steps.flatMap((st) => [st, { ...st, q: "Heartbreak Kick: the last hit of this set. Where do you stand?" }]),
  };
  const seg: FightSeg = {
    title: "Heartbreak Kick",
    drills: ["m-hb"],
    scene: kickScene,
    quarterTurns: 0,
    from: castStart("HeartbreakKickBoss", "Heartbreak Kick"),
    due: [
      cactbot("Heartbreak Kick 1"),
      cactbot("Heartbreak Kick 5"),
      cactbot("Heartbreak Kick 1", 2),
      cactbot("Heartbreak Kick 6"),
      cactbot("Heartbreak Kick 1", 3),
      cactbot("Heartbreak Kick 7"),
    ],
  };
  return { seg, kick };
}

/* Ecliptic Stampede with no puddles rolls its own random parts (the tank towers, the other player
   in the middle), so its scene is built last: the parts above keep their codes whatever your pick. */
export function drawEcliptic(s: SlotName, segs: FightSeg[], e: EclipticRolls): void {
  const melee = partyOf(s).role === "Melee",
    tank = partyOf(s).role === "Tank";
  const eclSeg = segs.find((seg) => seg.drills[0] === "m-ecl-start" || seg.drills[0] === "m-ecl-towers");
  const eclScene = melee
    ? meleeEclScene(s, e.meteors)
    : tank
      ? tankEclScene(s, e.corner, e.meteors)
      : e.start?.partner
        ? eclipticScene(eclBaiter(s), e.start)
        : eclipticFreeScene(eclBaiter(s), e.corner, e.meteors);
  if (eclSeg) eclSeg.scene = eclScene;
  // The fireballs go on from where Ecliptic Stampede left every player.
  const fireSeg = segs.find((seg) => seg.drills[0] === e.ecl);
  if (fireSeg)
    fireSeg.scene = melee
      ? e.four
        ? meleeFourWayScene(s, [e.meteors, eclScene.ecl])
        : meleeTwoWayScene(s, [e.meteors, eclScene.ecl])
      : e.four
        ? eclFourWayScene(e.place, e.meteors, eclScene.ecl)
        : eclTwoWayScene(e.place, e.meteors, eclScene.ecl);
}
