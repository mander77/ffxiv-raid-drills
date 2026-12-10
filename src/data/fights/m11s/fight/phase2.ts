// Phase 2 of the full fight: Great Wall of Fire, Orbital Omen and Meteorain. Great Wall of Fire
// comes again in Phase 4, so its segments are built here for both.

import { isTank, partyOf } from "../../../../lib/party";
import type { FightSeg, RockChange, Role, Scene } from "../../../../types";
import { rockBlast } from "../attacks";
import { LAST_TETHER_WAIT, METEOR_ROCKS, SW_ROW, tankTetherScene } from "../mechanics/meteorain";
import { wallOfFireCrowd } from "../mechanics/wall";
import { cactbot, castStart } from "../sources";
import { drill } from "./shared";

/** Great Wall of Fire's drill: the first time the MT invulns both hits, the second time the tanks
    share them. */
const wallDrill = (n: number): string => (n === 1 ? "m-gwof-invuln" : "m-gwof");

/** Great Wall of Fire: the first line buster, the second, then off the line. A tank plays it; for
    the others it only moves the tanks (crowd). The OT of the first one has a single step, due as
    the last fire trail goes off: they wait off the lines for all of it. */
const wallSeg = (n: number, scene: Scene): FightSeg => {
  const due = [cactbot("Great Wall of Fire 1", n), cactbot("Great Wall of Fire 2", n), cactbot("Explosion 2", n)];
  return {
    title: "Great Wall of Fire",
    drills: [wallDrill(n)],
    scene,
    quarterTurns: 0,
    from: castStart("GreatWallOfFireCast", "Great Wall of Fire (castbar)", n),
    due: scene.steps.length === 1 ? due.slice(-1) : due,
  };
};
/** The nth Great Wall of Fire, for a tank. */
export const wallOfFire = (n: number, role: Role): FightSeg[] => (isTank(role) ? [wallSeg(n, drill(wallDrill(n), role))] : []);
/** The Great Walls of Fire a player does not play, which only move the tanks: both for a player
    who is not a tank, and the first for the OT, whose one step leaves the MT's moves to this. */
export const wallOfFireCrowds = (role: Role): FightSeg[] =>
  role === "OT"
    ? [wallSeg(1, wallOfFireCrowd(role, true))]
    : isTank(role)
      ? []
      : [1, 2].map((n) => wallSeg(n, wallOfFireCrowd(role, n === 1)));

/** How long the last rock of the SW row stays after the third Shockwave cracks it, in seconds. The
    app's choice (no source says; the owner, 2026-12-02): as long as that segment runs on after its
    last hit. */
const ROW_END_STAYS = 3;

/** Every Meteorain rock on the clock, so the arena draws each one from when it lands until it
    leaves, whatever segment is on the clock:
    - each set's two meteors land as rocks with that set's Cosmic Kiss;
    - the second, third and fourth Line Stacks (Fearsome Fireball) each break the rock they go off
      behind, which burns (glowing cracks) until it explodes (Explosion, BossMod's ExplosionComet);
    - each Shockwave of Triple Tyrannhilation cracks the nearest rock of the SW row, and the next
      one clears it. */
export const meteorRocks = (): RockChange[] => {
  const sets = [
    [METEOR_ROCKS.ne, METEOR_ROCKS.sw],
    [METEOR_ROCKS.nw, METEOR_ROCKS.sw2],
    [METEOR_ROCKS.sw3, METEOR_ROCKS.ne2],
  ] as const;
  const lineStacks = [
    [METEOR_ROCKS.ne, 2, 3],
    [METEOR_ROCKS.nw, 3, 4],
    [METEOR_ROCKS.ne2, 4, 5],
  ] as const;
  const last = SW_ROW.length;
  return [
    ...sets.flatMap((set, i) => set.map((rock): RockChange => ({ at: cactbot("Cosmic Kiss", i + 1), rock, state: "whole" }))),
    ...lineStacks.flatMap(([rock, stack, explosion]): RockChange[] => [
      { at: cactbot("Fearsome Fireball", stack), rock, state: "burning" },
      { at: cactbot("Explosion", explosion), rock, state: "gone", overlays: rockBlast(rock) },
    ]),
    ...SW_ROW.flatMap((rock, i): RockChange[] => [
      { at: cactbot("Shockwave", i + 1), rock, state: "broken" },
      { at: i + 1 < last ? cactbot("Shockwave", i + 2) : cactbot("Shockwave", last) + ROW_END_STAYS, rock, state: "gone" },
    ]),
  ].sort((a, b) => a.at - b.at);
};

/* Orbital Omen checks you as each set of lines (#1 to #4) goes off. The cross after #1 runs
   through the boss's middle, out of both Fire and Fury cones, so it can start before Fire and
   Fury. The last spot stays safe through #3 and #4.
   The meteor you bait in Meteorain is due when it lands (Cosmic Kiss). Triple Tyrannhilation's
   three steps are due at its three Shockwaves, so the hiding spot must stay safe through all three. */
export function phase2(role: Role): FightSeg[] {
  const melee = partyOf(role).jobType === "Melee",
    ranged = partyOf(role).jobType === "Ranged",
    tank = isTank(role);
  return [
    ...wallOfFire(1, role),
    {
      title: "Orbital Omen",
      drills: ["m-orbital"],
      scene: drill("m-orbital", role),
      quarterTurns: 0,
      from: cactbot("Orbital Omen (castbar)"),
      due: [cactbot("Orbital Omen 1"), cactbot("Orbital Omen 2"), cactbot("Orbital Omen 3"), cactbot("Orbital Omen 4")],
    },
    // A melee baits the first meteors (due at the markers, then as they land) and takes the second
    // Line Stack; a healer takes the first Line Stack and baits the second meteors; a ranged takes
    // the first two Line Stacks and baits the third meteors.
    {
      title: "Meteorain: First Set",
      drills: ["m-meteor-1"],
      scene: drill("m-meteor-1", role),
      quarterTurns: 0,
      // A melee starts at the Meteorain cast bar, so they have time to go under the boss for the
      // markers. The others start as it goes off: their scene shows the melee's meteor markers
      // from the start.
      from: melee ? castStart("MeteorainBoss", "Meteorain") : cactbot("Meteorain"),
      due: melee ? [cactbot("--Meteor Markers 1--"), cactbot("Cosmic Kiss")] : [cactbot("Fearsome Fireball")],
    },
    {
      title: "Meteorain: Second Set",
      drills: ["m-meteor-2"],
      scene: drill("m-meteor-2", role),
      quarterTurns: 0,
      from: tank ? cactbot("--tethers--") : cactbot("Cosmic Kiss"),
      // A tank takes the tether to its rock, due as it hits (Foregone Fatality).
      due:
        melee || ranged
          ? [cactbot("Fearsome Fireball", 2)]
          : tank
            ? [cactbot("Foregone Fatality")]
            : [cactbot("--Meteor Markers 2--"), cactbot("Cosmic Kiss", 2)],
      // The others have no step due as the tank tethers hit, so the tethers keep their own times.
      tethers: tank ? undefined : { from: cactbot("--tethers--"), until: cactbot("Foregone Fatality") },
    },
    // A melee or a ranged took the second Line Stack behind the NE rock, which explodes at 5:14
    // (Explosion): they move on as soon as that Line Stack goes off, so they are clear in time. A
    // ranged baits the third meteors: under the boss for the markers and until that rock explodes,
    // 0.9 seconds later, so R2 does not walk NE through it. Then the drop is due as they land.
    {
      title: "Meteorain: Third Set",
      drills: ["m-meteor-3"],
      // A tank plays the scene alone: Practice's drill also rolls the tether before, where the
      // fight already put them (onEarlierTether).
      scene: tank ? tankTetherScene(role, 3) : drill("m-meteor-3", role),
      quarterTurns: 0,
      from: melee || ranged ? cactbot("Fearsome Fireball", 2) : cactbot("--tethers--", 2),
      due: ranged
        ? [cactbot("Explosion", 3), cactbot("Cosmic Kiss", 3)]
        : tank
          ? [cactbot("Foregone Fatality", 2)]
          : [cactbot("Fearsome Fireball", 3)],
      tethers: tank ? undefined : { from: cactbot("--tethers--", 2), until: cactbot("Foregone Fatality", 2) },
    },
    {
      title: "Meteorain: Last Line Stack",
      drills: ["m-meteor-4"],
      scene: drill("m-meteor-4", role),
      quarterTurns: 0,
      // The last tethers have no cactbot line: they show as the NW rock explodes (the owner,
      // 2026-11-29) and hit at the third Foregone Fatality. Both tanks leave their third tether as
      // it hits and wait in max melee until then, so every last tether is in reach
      // (LAST_TETHER_WAIT; the owner, 2026-12-05). The others see the tanks do the same.
      from: tank ? cactbot("Explosion", 4) : cactbot("Cosmic Kiss", 3),
      ...(isTank(role) ? { pre: LAST_TETHER_WAIT[role] } : {}),
      partyPre: ["MT", "OT"],
      tethers: tank ? undefined : { from: cactbot("Explosion", 4), until: cactbot("Foregone Fatality", 3) },
      due: [
        tank ? cactbot("Foregone Fatality", 3) : cactbot("Fearsome Fireball", 4),
        cactbot("Shockwave"),
        cactbot("Shockwave", 2),
        cactbot("Shockwave", 3),
      ],
    },
  ];
}
