// The Practice drills (DRILLS): the list of mechanics, each with its id, title, kind and job types.
// Each drill's scene is built by one function in its mechanic's scenes.ts, in mechanics/.

import type { Drill } from "../../../types";
import { danceDrill } from "./mechanics/dance";
import { eclFourWayDrill, eclStartDrill, eclTowersDrill, eclTwoWayDrill, kickDrill } from "./mechanics/ecliptic";
import { meteorFirstDrill, meteorLastDrill, meteorSecondDrill, meteorThirdDrill } from "./mechanics/meteorain";
import {
  avalancheDrill,
  fireBreathDrill,
  firstTowersDrill,
  lineupDrill,
  massiveDrill,
  SPLIT_SOAK,
  secondTowersDrill,
} from "./mechanics/split";
import { orbitalDrill, voidAgainDrill, voidDrill } from "./mechanics/void";
import { wallOfFireDrill, wallOfFireInvulnDrill } from "./mechanics/wall";
import { assaultDrill, rawAxeDrill, rawScytheDrill, tornadoDrill, ultimateDrill } from "./mechanics/weapons";
import { P1, P2, P3, P4 } from "./timeline";

// TS note: the `Drill[]` annotation is what checks every drill below. Each build function
// must return a Scene, so a missing field or a misspelled one is a compile error.

/** From Meteorain's second set on, a tank takes a Foregone Fatality tether: a heavy hit on one
    tank (owner's choice of kind). The others keep both kinds, so the icon gives nothing away. */
const TANK_TETHER: Drill["kindFor"] = { Tank: { kind: "tankBuster" } };

export const DRILLS: readonly Drill[] = [
  // The tanks share a buster while the others spread; on the scythe they each take their own cone.
  {
    id: "m-raw-axe",
    order: 2,
    phase: P1,
    time: "0:18 or 2:36",
    title: "Raw Steel Trophy: Axe",
    kind: "spread",
    kindFor: { Tank: { kind: "sharedTankBuster" } },
    build: rawAxeDrill,
  },
  {
    id: "m-raw-scythe",
    order: 2.1,
    phase: P1,
    time: "0:18 or 2:36",
    title: "Raw Steel Trophy: Scythe",
    kind: "roleStack",
    kindFor: { Tank: { kind: "tankBuster" } },
    build: rawScytheDrill,
  },
  {
    id: "m-assault",
    order: 3,
    random: true,
    follows: { pick: "set1" },
    phase: P1,
    time: "0:48",
    title: "Assault Evolved: Three Weapons",
    kind: ["stack", "protean", "lightPartyStack"],
    build: assaultDrill,
  },
  // One drill for the whole stretch: the weapons spawn at 1:13, Void Stardust runs, then the boss
  // takes the same three weapons. A separate drill for the weapons would show a different set.
  {
    id: "m-void",
    order: 4,
    random: true,
    variants: ["stack", "spread"],
    follows: { variant: "void", pick: "set2" },
    phase: P1,
    time: "1:13 to 1:45",
    title: "Void Stardust into the Second Weapons",
    kind: "puddles",
    build: voidDrill,
  },
  // The boss stands where the second set left him. Its variant is how this one ends, the
  // opposite of the first Void Stardust, so it follows only the weapon order.
  {
    id: "m-void-2",
    order: 6,
    random: true,
    variants: ["stack", "spread"],
    follows: { pick: "set2" },
    phase: P1,
    time: "1:50 to 1:56",
    title: "Void Stardust (Second Time)",
    kind: "puddles",
    build: voidAgainDrill,
  },
  {
    id: "m-dance",
    order: 8.1,
    rotate: true,
    phase: P1,
    time: "2:31",
    title: "Dance of Domination: Pairs",
    kind: "pairStack",
    build: danceDrill,
  },
  {
    id: "m-ultimate",
    order: 11.5,
    random: true,
    follows: { pick: "ult" },
    phase: P1,
    time: "3:05 to 3:40",
    title: "Ultimate Trophy Weapons: Six Weapons",
    kind: ["stack", "protean", "lightPartyStack"],
    build: ultimateDrill,
  },
  { id: "m-tornado", order: 12, phase: P1, time: "3:46", title: "Ultimate Trophy Weapons: Tornadoes", kind: "bait", build: tornadoDrill },
  {
    id: "m-gwof-invuln",
    order: 14,
    jobTypes: ["Tank"],
    phase: P2,
    time: "4:13",
    title: "Great Wall of Fire: Invuln",
    kind: "tankBuster",
    build: wallOfFireInvulnDrill,
  },
  {
    id: "m-orbital",
    order: 15,
    random: true,
    phase: P2,
    time: "4:26 and 8:24",
    title: "Orbital Omen",
    kind: "sequence",
    build: orbitalDrill,
  },
  // Each of the first two sets is a meteor bait for one job type and a Line Stack for the rest: the melee
  // bait the first and the healers the second, so both kinds show on each.
  {
    id: "m-meteor-1",
    order: 16,
    phase: P2,
    time: "4:53 to 5:01",
    title: "Meteorain: First Set",
    kind: ["bait", "wildCharge"],
    build: meteorFirstDrill,
  },
  {
    id: "m-meteor-2",
    order: 16.1,
    random: true,
    phase: P2,
    time: "5:03 to 5:11",
    title: "Meteorain: Second Set",
    kind: ["bait", "wildCharge"],
    kindFor: TANK_TETHER,
    build: meteorSecondDrill,
  },
  {
    id: "m-meteor-3",
    order: 16.2,
    random: true,
    phase: P2,
    time: "5:20",
    title: "Meteorain: Third Set",
    kind: ["bait", "wildCharge"],
    kindFor: TANK_TETHER,
    build: meteorThirdDrill,
  },
  {
    id: "m-meteor-4",
    order: 16.3,
    random: true,
    phase: P2,
    time: "5:30 to 5:43",
    title: "Meteorain: Last Line Stack",
    kind: "wildCharge",
    kindFor: TANK_TETHER,
    build: meteorLastDrill,
  },
  { id: "m-split-line", order: 18, phase: P3, time: "6:02", title: "Arena Split: Lineup", kind: "knockback", build: lineupDrill },
  {
    id: "m-split-tower",
    order: 19,
    phase: P3,
    time: "6:29",
    title: "Arena Split: First Towers",
    kind: "towerKnockback",
    soak: SPLIT_SOAK,
    variants: ["tether", "marker"],
    random: true,
    build: firstTowersDrill,
  },
  // A round of tethers and markers: a tether ends on either platform, across from its portal.
  {
    id: "m-split-fire",
    order: 19.1,
    variants: ["tether", "marker"],
    random: true,
    phase: P3,
    time: "6:35",
    title: "Arena Split: Fire Breath",
    kind: ["bait", "chains"],
    build: fireBreathDrill,
  },
  // The second towers: you start in the quadrant where the first round ended, on either platform.
  {
    id: "m-split-towers2",
    order: 19.2,
    variants: ["tether", "marker"],
    random: true,
    phase: P3,
    time: "7:01",
    title: "Arena Split: Second Towers",
    kind: "towerKnockback",
    soak: SPLIT_SOAK,
    build: secondTowersDrill,
  },
  {
    id: "m-massive",
    order: 20,
    phase: P3,
    time: "7:25",
    title: "Massive Meteor",
    kind: "platformStack",
    random: true,
    build: massiveDrill,
  },
  {
    id: "m-avalanche",
    order: 21,
    random: true,
    phase: P3,
    time: "7:39",
    title: "Arcadion Avalanche",
    kind: "towerKnockback",
    soak: SPLIT_SOAK,
    build: avalancheDrill,
  },
  // Its id stays "m-gwof", from when one drill taught both, so a player's progress stays with it.
  {
    id: "m-gwof",
    order: 24,
    jobTypes: ["Tank"],
    phase: P4,
    time: "8:11",
    title: "Great Wall of Fire: Shared",
    kind: "sharedTankBuster",
    build: wallOfFireDrill,
  },
  // The variants are your puddles' wall. With no puddles, it is the next drill.
  {
    id: "m-ecl-start",
    order: 26,
    variants: ["south", "north"],
    jobTypes: ["Healer", "Ranged"],
    phase: P4,
    time: "8:54 to 9:27",
    title: "Ecliptic Stampede: Puddles",
    kind: "puddles",
    build: eclStartDrill,
  },
  // Not marked: the towers, then your tether to a random corner.
  {
    id: "m-ecl-towers",
    order: 26.2,
    random: true,
    phase: P4,
    time: "8:54 to 9:27",
    title: "Ecliptic Stampede: Towers and Tether",
    kind: "tower",
    soak: 2,
    // A tank soaks a tank tower alone.
    kindFor: { Tank: { kind: "tankTower", soak: 1 } },
    build: eclTowersDrill,
  },
  {
    id: "m-ecl-two",
    order: 26.5,
    variants: ["north", "south", "none"],
    follows: { variant: "wall" },
    phase: P4,
    time: "9:31",
    title: "Ecliptic Stampede: Two-way Fireball",
    kind: "lineStack",
    build: eclTwoWayDrill,
  },
  {
    id: "m-ecl-four",
    order: 26.6,
    variants: ["north", "south", "none"],
    follows: { variant: "wall" },
    phase: P4,
    time: "9:31",
    title: "Ecliptic Stampede: Four-way Fireball",
    kind: "pairStack",
    build: eclFourWayDrill,
  },
  {
    id: "m-hb",
    order: 28,
    variants: ["party", "tanks"],
    follows: { variant: "kick" },
    phase: P4,
    time: "9:53 to 10:47",
    title: "Heartbreak Kick",
    kind: "tower",
    soak: 8,
    build: kickDrill,
  },
];

/** The M11S drill with this id. It throws for an id that is not a drill. */
export function drillById(id: string): Drill {
  const drill = DRILLS.find((d) => d.id === id);
  if (!drill) throw new Error(`No drill ${id}`);
  return drill;
}
