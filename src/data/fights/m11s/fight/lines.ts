// The full fight's timeline lines, with cactbot's names.

import type { TimelineLine } from "../../../../types";
import { ENRAGE } from "../abilities";
import { bossmod, cactbot, castStart, type LineName, lineEnd, numberedAfter, tenth } from "../sources";
import { puddles, SET1, SET2, ULTIMATE } from "./phase1";

/* The timeline lines, with cactbot's names. Where the arena is the test, the names stay as
   general as cactbot's before it syncs: "Comet/Crushing Comet", "Assault Evolved 1". `w1` and `w2`
   are the weapons of the two Raw Steel Trophies, `fireball` Ecliptic Stampede's fireball. */
export function fightLines(w1: string, w2: string, fireball: string): TimelineLine[] {
  // The nth Raw Steel Trophy with weapon w: its cast and its hits.
  const raw = (w: string, n: number): Array<[number, string]> =>
    w === "axe"
      ? [
          [cactbot("Raw Steel Trophy Axe", n), "Raw Steel Trophy Axe"],
          [cactbot("Raw Steel (Axe)", n), "Raw Steel (Axe)"],
          [cactbot("Impact x6 (Axe)", n), "Impact x6 (Axe)"],
        ]
      : [
          [cactbot("Raw Steel Trophy Scythe", n), "Raw Steel Trophy Scythe"],
          [cactbot("Raw Steel x2 (Scythe)", n), "Raw Steel x2 (Scythe)"],
          [cactbot("Heavy Hitter (Scythe)", n), "Heavy Hitter (Scythe)"],
        ];
  const assault = (times: number[]): Array<[number, string]> => times.map((t, i) => [t, "Assault Evolved " + (i + 1)]);
  // Each Cometite puddle drops when its cast starts (BossMod) and goes off at cactbot's line.
  const comets = (n: number): Array<[number, string]> => {
    const [c1, c2, c3] = puddles(n),
      drop = (t: number): number => tenth(t - bossmod("Cometite").cast);
    return [
      [drop(c1), "Cometite 1 drops"],
      [drop(c2), "Cometite 2 drops"],
      [c1, "Cometite 1"],
      [drop(c3), "Cometite 3 drops"],
      [c2, "Cometite 2"],
      [c3, "Cometite 3"],
      [cactbot("Comet", n), "Comet/Crushing Comet"],
    ];
  };
  // The nth Heartbreak Kick: its cast and each hit on the tower.
  const kicks = (n: number): Array<[number, string]> => [
    [cactbot("Heartbreak Kick", n), "Heartbreak Kick"],
    ...numberedAfter("Heartbreak Kick", n),
  ];
  // The same line name, each time it comes: L("Crown of Arcadia", 2) is the second Crown of Arcadia.
  const L = (name: LineName, n = 1, shown: string = name): [number, string] => [cactbot(name, n), shown];
  /* The boss's own casts: the lines whose ability BossMod lists as "Boss->self, N s cast,
     single-target" (AID in RM11STheTyrantEnums.cs), matched by the ability id on cactbot's line.
     They do no damage: the boss's cast bar ends and a mechanic starts. Orbital Omen and Massive
     Meteor are cactbot's "(castbar)" lines. A Cometite puddle "drops" when its cast starts, so
     those lines count as casts too. Every other line is a hit. */
  const BOSS_CAST = new Set([
    "Raw Steel Trophy Axe",
    "Raw Steel Trophy Scythe",
    "Trophy Weapons",
    "Assault Evolved",
    "Void Stardust",
    "Dance of Domination Trophy",
    "Ultimate Trophy Weapons",
    "Assault Apex",
    "Immortal Reign",
    "Orbital Omen",
    "Meteorain",
    "Triple Tyrannhilation",
    "Majestic Meteor",
    "Massive Meteor",
    "Arcadion Avalanche",
    "Ecliptic Stampede",
    "Heartbreak Kick",
  ]);
  const lines: Array<[number, string]> = [
    L("Crown of Arcadia"),
    ...raw(w1, 1),
    L("--middle--"),
    L("Trophy Weapons"),
    L("Assault Evolved"),
    ...assault(SET1),
    L("--middle--", 2),
    L("Trophy Weapons", 2),
    L("Void Stardust"),
    ...comets(1),
    L("Assault Evolved", 2),
    ...assault(SET2),
    ...comets(2),
    L("Crown of Arcadia", 2),
    L("--middle--", 3),
    L("Dance of Domination Trophy"),
    L("Dance of Domination 1"),
    L("Dance of Domination 7"),
    L("Eye of the Hurricane"),
    ...raw(w2, 2),
    L("--middle--", 4),
    L("Charybdistopia"),
    L("Ultimate Trophy Weapons"),
    L("Assault Apex"),
    ...assault(ULTIMATE),
    L("--middle--", 5),
    L("Powerful Gust"),
    L("Immortal Reign"),
    L("One and Only"),
    L("Great Wall of Fire 1"),
    L("Great Wall of Fire 2"),
    L("Explosion 1"),
    L("Explosion 2"),
    L("Orbital Omen (castbar)", 1, "Orbital Omen"),
    L("Orbital Omen 1"),
    L("Fire and Fury"),
    L("Orbital Omen 2"),
    L("Orbital Omen 3"),
    L("Orbital Omen 4"),
    L("--middle--", 6),
    L("Meteorain"),
    L("--Meteor Markers 1--", 1, "Meteor markers"),
    L("Fearsome Fireball"),
    L("Cosmic Kiss"),
    L("--Meteor Markers 2--", 1, "Meteor markers"),
    L("Foregone Fatality"),
    L("Fearsome Fireball", 2),
    L("Cosmic Kiss", 2),
    L("--Meteor Markers 3--", 1, "Meteor markers"),
    L("Explosion", 3),
    L("Foregone Fatality", 2),
    L("Fearsome Fireball", 3),
    L("Cosmic Kiss", 3),
    L("Explosion", 4),
    L("Foregone Fatality", 3),
    L("Fearsome Fireball", 4),
    L("Explosion", 5),
    L("Triple Tyrannhilation"),
    L("Shockwave", 1, "Shockwave 1"),
    L("Shockwave", 2, "Shockwave 2"),
    L("Shockwave", 3, "Shockwave 3"),
    L("Flatliner (split)", 1, "Flatliner"),
    L("Majestic Meteor"),
    L("--tethers--", 3, "Tethers"),
    L("Explosion", 6),
    L("--Fire Breath Markers--", 1, "Fire Breath markers"),
    // A Majestic Meteor puddle "drops" when its cast starts (cactbot's "--meteor 1--"), as a Cometite puddle does. So do the second and third.
    L("--meteor 1--", 1, "Majestic Meteor 1 drops"),
    L("--meteor 2--", 1, "Majestic Meteor 2 drops"),
    L("Majestic Meteor 1"),
    L("--meteor 3--", 1, "Majestic Meteor 3 drops"),
    L("Majestic Meteor 2"),
    L("Majestic Meteowrath/Majestic Meteorain/Fire Breath"),
    L("Majestic Meteor 3"),
    L("--tethers--", 4, "Tethers"),
    L("Explosion", 7),
    L("--Fire Breath Markers--", 2, "Fire Breath markers"),
    L("--meteor 1--", 2, "Majestic Meteor 1 drops"),
    L("--meteor 2--", 2, "Majestic Meteor 2 drops"),
    L("Majestic Meteor 1", 2),
    L("--meteor 3--", 2, "Majestic Meteor 3 drops"),
    L("Majestic Meteor 2", 2),
    L("Majestic Meteowrath/Majestic Meteorain/Fire Breath", 2),
    L("Majestic Meteor 3", 2),
    L("Massive Meteor (castbar)", 1, "Massive Meteor"),
    L("Massive Meteor x5"),
    [lineEnd("Massive Meteor x5"), "Massive Meteor last hit"],
    L("Explosion", 8),
    L("Arcadion Avalanche (castbar)", 1, "Arcadion Avalanche"),
    L("Arcadion Avalanche", 1, "Arcadion Avalanche slam"),
    L("Crown of Arcadia", 3),
    L("Great Wall of Fire 1", 2),
    L("Great Wall of Fire 2", 2),
    L("Explosion 1", 2),
    L("Explosion 2", 2),
    L("Orbital Omen (castbar)", 2, "Orbital Omen"),
    L("Orbital Omen 1", 2),
    L("Fire and Fury", 2),
    L("Orbital Omen 2", 2),
    L("Orbital Omen 3", 2),
    L("Orbital Omen 4", 2),
    L("Crown of Arcadia", 4),
    L("--middle--", 7),
    L("Ecliptic Stampede"),
    [castStart("MammothMeteor", "Mammoth Meteor x2"), "Atomic Impact markers"],
    L("Mammoth Meteor x2"),
    L("Atomic Impact 1"),
    L("Atomic Impact 2"),
    L("Atomic Impact 3"),
    L("Atomic Impact 4"),
    [castStart("CosmicKissEcliptic", "Cosmic Kiss", 4), "Towers appear"],
    L("Atomic Impact 5"),
    L("Atomic Impact 6"),
    L("Cosmic Kiss", 4),
    L("Majestic Meteowrath x4"),
    L("Two-way Fireball / Four-way Fireball", 1, fireball),
    L("Crown of Arcadia", 5),
    L("--middle--", 8),
    ...kicks(1),
    ...kicks(2),
    ...kicks(3),
    [ENRAGE, "Heartbreaker (Enrage)"],
  ];
  return lines.map(([t, name]): TimelineLine => ({ time: t, name, cast: BOSS_CAST.has(name) || name.endsWith(" drops") }));
}
