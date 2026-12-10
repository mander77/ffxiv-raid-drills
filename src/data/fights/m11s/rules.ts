// Rule lines that a Practice drill and a Learn card both show (the timeline too, for some), written
// once so they stay the same.
import { byJobType } from "../../../lib/roles";
import type { Lines, Role } from "../../../types";
import { ECL_MELEE_WAIT, ECL_TOWER_WAY, METEOR_DROP } from "./spots";

export const RAW_STEEL_RULE: Lines = [
  "Raw Steel Trophy: he holds the weapon.",
  "Axe: tanks stack, party spreads.",
  "Scythe: tanks spread, party stacks.",
];

/** Orbital Omen: Hector's dodge, in the drill's setup, its rule and the timeline. */
export const ORBITAL_DODGE = "Hector's dodge: stay under the boss, at his side.";

/** Orbital Omen: the move before each set of lines, in the drill's setup and the timeline. */
export const ORBITAL_CROSS = "Cross under the boss to the middle square the next lines miss.";

export const ORBITAL_RULE: Lines = [
  ORBITAL_DODGE,
  "Start at his side, where the #2 lines cross.",
  "After #1 and Fire and Fury: cross to the opposite middle square.",
  "After #2: cross back and stay.",
];

export const FIRST_WEAPON_RULE: Lines = ["First: the weapon he faces. Then clockwise."];

/** The axe the boss jumps to (Assault Evolved, Ultimate Trophy Weapons) is a Party Stack, unlike
    Raw Steel Trophy's axe. The Practice setup and rule, the Learn card and the timeline show it. */
export const AXE_JUMP_RULE = "Axe: Party Stack in the middle, not a spread like Raw Steel Trophy.";

export const DANCE_NORTH_RULE: Lines = ["Open side = new south."];

/** Dance of Domination's pairs for the healers and ranged, and for the tanks and melee (wtfdig). */
export const DANCE_SUPPORT_RULE: Lines = ["H1 and R1: relative SW.", "H2 and R2: relative SE."];
export const DANCE_MELEE_RULE: Lines = ["MT and M1: relative west, the inner spot.", "OT and M2: relative east, the inner spot."];

export const FLATLINER_RULE: Lines = ["Light party 1 west, light party 2 east.", "Tanks and ranged north, healers and melee south."];

export const SCYTHE_RULE: Lines = ["Scythe: three cleaves.", "The tanks spread to the front: MT NW, OT NE.", "The party stacks behind."];

export const TORNADO_RULE: Lines = ["Face in from your tornado.", "Supports (tanks and healers) left, DPS right."];

export const METEOR_ORDER_RULE: Lines = ["Meteor bait order: melee, then healers, then ranged."];

export const MELEE_METEOR_RULE: Lines = [`M1: ${METEOR_DROP.M1}.`, `M2: ${METEOR_DROP.M2}.`];

export const RANGED_METEOR_RULE: Lines = [`R1: ${METEOR_DROP.R1}.`, `R2: ${METEOR_DROP.R2}.`];

/** Meteorain: a tank between the third and the last tether (LAST_TETHER_WAIT). */
export const LAST_TETHER_RULE: Lines = ["After your third tether hits: wait in max melee, MT east, OT south."];

export const TRIPLE_RULE: Lines = ["Hide SW behind the row of three rocks.", "Stay until the third hit."];

export const LINE_STACK_RULE: Lines = [
  "Stack behind a rock to break it.",
  "The broken rock explodes: walk out.",
  "Keep the SW row of rocks whole.",
];

export const TWO_WAY_RULE: Lines = [
  "Two-way: north puddles = west, south puddles = east.",
  "The melee bait it under the boss: M1 west, M2 east.",
  "Tethered: your corner's side, farther out.",
];

export const FOUR_WAY_RULE: Lines = [
  "Four-way: north puddles = NW, south puddles = NE.",
  "M1 is always SW, M2 always SE.",
  "Tethered: your corner's intercardinal, farther out.",
];

export const VOID_2_START_RULE: Lines = [
  "Void Stardust (Second Time): the boss stays on the third weapon.",
  "Puddles start directly behind the boss, in max melee.",
];

export const AVALANCHE_RULE: Lines = ["Get knocked to the platform he does not face.", "Go to its far outer corner, away from his turn."];

export const massiveRule = (role: Role): Lines => [
  "Massive Meteor: all four stack.",
  byJobType(role, { Healer: "Mitigate and heal.", Melee: "Mitigate it.", Ranged: "Mitigate it.", Tank: "Mitigate it." }),
];

/** Heartbreak Kick: who soaks each set of hits (the owner's static, 2026-12-10). */
export const kickRule = (role: Role): Lines => [
  "5 hits: the MT soaks it alone, with an invuln.",
  "6 hits: the OT soaks it alone, with an invuln.",
  "7 hits: the party soaks it.",
  byJobType(role, {
    Healer: "When a tank soaks: stay out of the tower and heal them.",
    Melee: "When a tank soaks: stay in max melee, out of the tower.",
    Ranged: "When a tank soaks: stay anywhere out of the tower.",
    Tank: "When your co-tank soaks: stay in max melee, out of the tower.",
  }),
];

/** The second Void Stardust ends the other way from the first: a spread after a stack, a stack
    after a spread (the owner's wording, 2026-12-06). */
export const VOID_OPPOSITE = "The second Void Stardust is always the opposite of the first.";

/** Void Stardust (Second Time): the weapons are out before the puddles. */
export const VOID_LOOK_AHEAD = "Look Ahead: find the first weapon before the puddles.";

/** Where the party stacks when Void Stardust ends with a stack. */
export const VOID_STACK_RULE = "Stack one more step clockwise, just past the third puddle.";

/** What to do when the first weapon after Void Stardust is far (the owner, 2026-12-06: no
    Expedient, since not every party has a scholar). */
export const FAR_WEAPON_RULE = "If the first weapon is far: use Sprint or a movement ability.";

export const VOID_2_SPREAD_RULE: Lines = ["Spread: the first spread's spots, turned with the boss.", "His front is relative north."];

/** In the first Great Wall of Fire, the OT stays clear of the MT's two hits. */
export const WALL_OT_WAITS = "OT waits in front, off both lines.";

/** The first Great Wall of Fire: the MT takes both hits with an invuln (the owner, 2026-12-04).
    The drill, the Learn card and the timeline all show it. */
export const WALL_INVULN_RULE: Lines = [
  "First time: MT invulns both hits, north then 45 degrees clockwise.",
  WALL_OT_WAITS,
  "Then step off the line before its fire trail.",
];

/** Why the second Great Wall of Fire takes no invuln (the owner's wording, 2026-12-06). */
export const WALL_NO_INVULN = "No invuln: keep it for Heartbreak Kick.";

/** The second Great Wall of Fire: no invuln, so it is back for Heartbreak Kick. */
export const WALL_SHARED_RULE: Lines = [
  WALL_NO_INVULN,
  "First hit north: MT in front, OT behind.",
  "Second hit 45 degrees clockwise: OT in front, MT behind.",
  "Then step off the line before its fire trail.",
];

/** The Ecliptic tank towers: which way from A each tank counts. */
export const ECL_TANK_TOWER_RULE = `Tank towers: MT ${ECL_TOWER_WAY.MT}, OT ${ECL_TOWER_WAY.OT} from A.`;

/** The Ecliptic two-player towers: which way from A each melee counts. */
export const ECL_PAIR_TOWER_RULE = `Two-player towers: M1 ${ECL_TOWER_WAY.M1}, M2 ${ECL_TOWER_WAY.M2}.`;

/** The Ecliptic tethers: where each one goes, by its portal (the owner's wording, 2026-12-10). */
export const ECL_TETHER_RULE = "Tether: go to the wall opposite your portal, then clockwise to the corner.";

/** The Ecliptic two-player towers for the healers and ranged with no puddles (the owner's
    wording, 2026-12-10). */
export const ECL_PRIO_RULE = "Two-player tower: first in H1 > H2 > R1 > R2 goes clockwise from A.";

/** Where the healers and ranged stand in a two-player tower. */
export const ECL_CENTER_RULE = "Healers and ranged: dead center of the tower.";

/** Where the melee wait while the others take the tethers. */
export const ECL_MELEE_WAIT_RULE = `Melee: wait under the boss. M1 ${ECL_MELEE_WAIT.M1}, M2 ${ECL_MELEE_WAIT.M2}.`;
