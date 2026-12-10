// The M11S fight timeline and the phase labels.
import { isTank } from "../../../lib/party";
import { byJobType, byRole } from "../../../lib/roles";
import { nearClock } from "../../../lib/time";
import type { Lines, Role, TimelineRow } from "../../../types";
import { TRAIL_DELAY } from "./attacks";
import {
  AXE_JUMP_RULE,
  FAR_WEAPON_RULE,
  kickRule,
  LAST_TETHER_RULE,
  TRIPLE_RULE,
  VOID_STACK_RULE,
  WALL_INVULN_RULE,
  WALL_SHARED_RULE,
} from "./rules";
import { cactbot, type LineName } from "./sources";
import { axeSpreadOf, cometFixed, ECL_MELEE_WAIT, ECL_START_AT, ECL_TOWER_WAY, meteorDropOf, spotOf, TWO_WAY_MELEE_SIDE } from "./spots";

/** The phases of the fight in order, by this app's names. Drills, cards and the ability list
    take their phase from here. */
const PHASE_NAMES = ["Phase 1: Trophy Weapons", "Phase 2: Meteorain", "Phase 3: Arena Split", "Phase 4: Ecliptic Stampede"] as const;
// TS note: `(typeof PHASE_NAMES)[number]` is the union of the list's values: "Phase 1: Trophy
// Weapons" | "Phase 2: Meteorain" | ... It works because `as const` keeps each exact text. A
// misspelt phase in a drill or card is then a type error. P1 to P4 keep their exact types too.
export type Phase = (typeof PHASE_NAMES)[number];
export const [P1, P2, P3, P4] = PHASE_NAMES;

/* ---------- timeline (cactbot r11s timeline, rounded to the second) ---------- */
/** When the cactbot line `name` comes for the `n`th time, to the nearest second: "0:11". */
const at = (name: LineName, n = 1): string => nearClock(cactbot(name, n));
/** Where you spread for Raw Steel Trophy's axe, and the scythe's stack. A tank has its own lines,
    so its values here are never shown. */
const SPREAD_JOB = (role: Role): Lines => [
  `Axe: tanks stack, you spread ${isTank(role) ? "in front" : axeSpreadOf(role)}.`,
  "Scythe: tanks spread, party stacks south.",
];
/** Where you spread for Comet: a tank's or melee's fixed spot, or any open spot. */
const cometJob = (role: Role): string => {
  const spot = cometFixed(role);
  return spot ? "Spread: your fixed spot, " + spot + ", in max melee." : "Spread: any open spot. Tanks and melee own NW, NE, SW, SE.";
};
/** Where you drop your meteor in Meteorain. */
const dropYours = (role: Role): string => "Drop yours " + meteorDropOf(role) + ".";
/** What a healer or a ranged does in Ecliptic Stampede, after their start spot. */
const ECL_BAITER_JOB = [
  `Marked: puddles ${at("Atomic Impact 1")} to ${at("Atomic Impact 6")}, along your wall.`,
  "Not marked: under the boss, then a two-player tower dead center.",
  "Tower: first in H1 > H2 > R1 > R2 goes clockwise from A.",
  "Then your tether: the wall opposite your portal, then clockwise to the corner.",
  "Fireball after puddles: north wall west or NW, south wall east or NE.",
];
export const TIMELINE: readonly TimelineRow[] = [
  {
    t: at("Crown of Arcadia"),
    n: "Crown of Arcadia",
    job: (role) => [
      "Physical raidwide.",
      byJobType(role, { Healer: "Mitigate it, then heal the party.", Melee: "Mitigate it.", Ranged: "Mitigate it.", Tank: "Mitigate it." }),
    ],
  },
  {
    t: at("Raw Steel Trophy (Scythe/Axe)"),
    n: "Raw Steel Trophy (Axe or Scythe)",
    job: (role) => [
      `Hits land at ${at("Raw Steel (Axe)")} to ${at("Heavy Hitter (Scythe)/Impact x6 (Axe)")}.`,
      ...byJobType(role, {
        Tank: [
          "Axe: stack with the other tank in front, for the Shared Tank Buster.",
          "Scythe: your tank cone, " + (role === "MT" ? "MT NW" : "OT NE") + ". The party stacks south.",
        ],
        Healer: SPREAD_JOB(role),
        Melee: SPREAD_JOB(role),
        Ranged: SPREAD_JOB(role),
      }),
    ],
  },
  {
    t: at("Trophy Weapons"),
    n: "Trophy Weapons, Then Assault Evolved",
    job: (role) => [
      `Weapon hits at ${at("Assault Evolved 1")}, ${at("Assault Evolved 2")} and ${at("Assault Evolved 3")}.`,
      "The weapon he faces goes first, then clockwise.",
      AXE_JUMP_RULE,
      ...byJobType(role, { Healer: ["Three hits in a row, so keep healing."], Melee: [], Ranged: [], Tank: [] }),
    ],
  },
  {
    t: at("Trophy Weapons", 2),
    n: "Trophy Weapons and Void Stardust",
    job: (role) => [
      "Bait 3 puddles from north, each just outside the last, clockwise, in max melee.",
      `At ${at("Comet/Crushing Comet?")}: a spread (Comet) or a Party Stack on a healer (Crushing Comet).`,
      VOID_STACK_RULE,
      cometJob(role),
      "Look Ahead: find the first weapon of the next set.",
      FAR_WEAPON_RULE,
    ],
  },
  {
    t: at("Assault Evolved", 2),
    n: "Assault Evolved (Second Set)",
    after: "Trophy Weapons, Then Assault Evolved",
    job: () => [
      "The weapon with its flat side square to the boss goes first, then clockwise.",
      `Weapon hits at ${at("Assault Evolved 1", 2)}, ${at("Assault Evolved 2", 2)} and ${at("Assault Evolved 3", 2)}.`,
    ],
  },
  {
    t: at("Cometite 1", 2),
    n: "Void Stardust (Second Time)",
    after: "Trophy Weapons and Void Stardust",
    job: () => [
      "Puddles start right after the third weapon, directly behind the boss.",
      "Each one just outside the last, clockwise, in max melee.",
      `The spread or stack at ${at("Comet", 2)} is the opposite of the first one.`,
      "Spread: the first spread's spots, turned with the boss.",
    ],
  },
  {
    t: at("Crown of Arcadia", 2),
    n: "Crown of Arcadia",
    job: (role) => [
      "Raidwide.",
      byJobType(role, {
        Healer: "Heal the party fast. Dance of Domination is next.",
        Melee: "Mitigate it. Dance of Domination is next.",
        Ranged: "Mitigate it. Dance of Domination is next.",
        Tank: "Mitigate it. Dance of Domination is next.",
      }),
    ],
  },
  {
    t: at("Dance of Domination Trophy"),
    n: "Dance of Domination Trophy",
    job: (role) => [
      `Seven raidwide hits from ${at("Dance of Domination 1")} to ${at("Dance of Domination 7")}. The last one is the biggest.`,
      `Pair Stacks at ${at("Eye of the Hurricane")}: you go relative ` +
        byRole(role, {
          H1: "SW with R1",
          H2: "SE with R2",
          M1: "west with MT",
          M2: "east with OT",
          R1: "SW with H1",
          R2: "SE with H2",
          MT: "west with M1",
          OT: "east with M2",
        }) +
        ".",
    ],
  },
  {
    t: at("Raw Steel Trophy Axe", 2),
    n: "Raw Steel Trophy (Second Time)",
    after: "Raw Steel Trophy (Axe or Scythe)",
    job: (role) => [
      "The opposite of the first one.",
      "Mitigate it.",
      ...byJobType(role, { Healer: ["You do not need to heal after it: Charybdistopia sets HP to 1."], Melee: [], Ranged: [], Tank: [] }),
    ],
  },
  {
    t: at("Charybdistopia"),
    n: "Charybdistopia",
    job: (role) => [
      "Every player goes to 1 HP.",
      byJobType(role, {
        Healer: "Heal the party immediately, yourself too.",
        Melee: "Take no damage until the healers heal you.",
        Ranged: "Take no damage until the healers heal you.",
        Tank: "Take no damage until the healers heal you.",
      }),
    ],
  },
  {
    t: at("Ultimate Trophy Weapons"),
    n: "Ultimate Trophy Weapons",
    job: (role) => [
      `Six weapons from ${at("Assault Evolved 1", 3)} to ${at("Assault Evolved 6")}.`,
      ...byJobType(role, { Healer: ["Use strong heals here."], Melee: [], Ranged: [], Tank: [] }),
    ],
  },
  {
    t: at("Powerful Gust"),
    n: "Powerful Gust (Tornadoes)",
    job: (role) => [
      "Bait your tornado: " +
        byRole(role, {
          H1: "west tornado, north side",
          H2: "east tornado, south side",
          M1: "west tornado, south side",
          M2: "south tornado, east side",
          R1: "north tornado, west side",
          R2: "east tornado, north side",
          MT: "north tornado, east side",
          OT: "south tornado, west side",
        }) +
        ".",
    ],
  },
  { t: at("One and Only"), n: "One and Only", job: () => ["Heavy raidwide.", "Mitigate it."] },
  {
    t: at("Great Wall of Fire (castbar)"),
    n: "Great Wall of Fire",
    job: (role) => [
      "Two Tank Busters. MT takes both with an invuln.",
      ...byJobType(role, { Healer: ["Shield and heal the MT."], Melee: [], Ranged: [], Tank: WALL_INVULN_RULE }),
      "Stay out of each fire trail.",
      `It goes off about ${TRAIL_DELAY} seconds later.`,
    ],
  },
  {
    t: at("Orbital Omen (castbar)"),
    n: "Orbital Omen and Fire and Fury",
    job: (role) => [
      role === "MT" ? "Keep the boss facing north." : "The boss faces north.",
      "Hector's dodge: stay under the boss, at his side.",
      "Cross under the boss to the middle square the next lines miss.",
    ],
  },
  {
    t: at("Meteorain"),
    n: "Meteorain",
    job: (role) => [
      `Line Stacks at ${at("Fearsome Fireball")}, ${at("Fearsome Fireball", 2)}, ${at("Fearsome Fireball", 3)} and ${at("Fearsome Fireball", 4)}.`,
      ...byJobType(role, {
        Healer: () => ["Healers bait the second meteors.", dropYours(role)],
        Melee: () => ["The melee bait the first meteors.", dropYours(role)],
        Ranged: () => ["The ranged bait the third meteors.", dropYours(role)],
        Tank: () => [
          "Stand in front of the first Line Stack, NW.",
          `Then your tether, ${role === "MT" ? "to the northern rock" : "to the southern rock"}, three times.`,
          ...LAST_TETHER_RULE,
        ],
      })(),
    ],
  },
  { t: at("Triple Tyrannhilation"), n: "Triple Tyrannhilation", job: () => ["Three hits.", ...TRIPLE_RULE] },
  {
    t: at("Flatliner (split)"),
    n: "Flatliner",
    job: (role) => [
      "Raidwide that splits the arena.",
      "Mitigate it.",
      "Go " +
        byRole(role, {
          H1: "west (light party 1), south end",
          H2: "east (light party 2), south end",
          M1: "west (light party 1), south end",
          M2: "east (light party 2), south end",
          R1: "west (light party 1), north end",
          R2: "east (light party 2), north end",
          MT: "west (light party 1), north end",
          OT: "east (light party 2), north end",
        }) +
        ".",
    ],
  },
  {
    t: at("Majestic Meteor"),
    n: "Majestic Meteor",
    job: (role) => [
      `Towers at ${at("Explosion", 6)} and ${at("Explosion", 7)}.`,
      `Fire Breath at ${at("Majestic Meteowrath/Majestic Meteorain/Fire Breath")} and ${at("Majestic Meteowrath/Majestic Meteorain/Fire Breath", 2)}.`,
      "Tether: stretch it across, to the end away from your portal.",
      "The tethers swap for the second set.",
      ...byJobType(role, { Healer: ["Heal the party in the middle between sets."], Melee: [], Ranged: [], Tank: [] }),
    ],
  },
  {
    t: at("Massive Meteor (castbar)"),
    n: "Massive Meteor",
    job: (role) => [
      "A five-hit stack on each platform.",
      "All four players stack.",
      byJobType(role, { Healer: "Mitigate and heal.", Melee: "Mitigate it.", Ranged: "Mitigate it.", Tank: "Mitigate it." }),
    ],
  },
  {
    t: at("Arcadion Avalanche (castbar)"),
    n: "Arcadion Avalanche",
    job: () => [
      "Towers again.",
      "Get knocked to the platform the boss is not facing.",
      `Then run away from the side he swings from (hit at ${at("Arcadion Avalanche")}).`,
    ],
  },
  {
    t: at("Crown of Arcadia", 3),
    n: "Crown of Arcadia",
    job: () => ["Raidwide.", "Stand inside the square: the outer strips are hit.", "The arena is whole again."],
  },
  {
    t: at("Great Wall of Fire (castbar)", 2),
    n: "Great Wall of Fire (Second Time)",
    after: "Great Wall of Fire",
    job: (role) => [
      "Two Shared Tank Busters. Tanks share them with smaller cooldowns.",
      ...byJobType(role, { Healer: ["Heal them."], Melee: [], Ranged: [], Tank: WALL_SHARED_RULE }),
      "Stay out of each fire trail.",
    ],
  },
  { t: at("Orbital Omen (castbar)", 2), n: "Orbital Omen and Fire and Fury", job: () => ["Same as before.", "Play it safe."] },
  {
    t: at("Crown of Arcadia", 4),
    n: "Crown of Arcadia",
    job: (role) => [
      "Raidwide.",
      byJobType(role, {
        Healer: "Heal the party before Ecliptic Stampede.",
        Melee: "Mitigate it. Ecliptic Stampede is next.",
        Ranged: "Mitigate it. Ecliptic Stampede is next.",
        Tank: "Mitigate it. Ecliptic Stampede is next.",
      }),
    ],
  },
  {
    t: at("Ecliptic Stampede"),
    n: "Ecliptic Stampede",
    job: (role) => [
      "Start " + ECL_START_AT[role] + ".",
      ...byJobType(role, {
        Healer: () => ECL_BAITER_JOB,
        Ranged: () => ECL_BAITER_JOB,
        Tank: () => [
          "Tower: the first tank tower " + spotOf(ECL_TOWER_WAY, role) + " from A.",
          "Then your tether: the wall opposite your portal, then clockwise to the corner.",
          "Two-way: your corner's side. Four-way: your corner's intercardinal. Behind the players by the boss.",
        ],
        Melee: () => [
          "Tower: the first two-player one " + spotOf(ECL_TOWER_WAY, role) + " from A, on its edge.",
          "Then wait " + spotOf(ECL_MELEE_WAIT, role) + ", under the boss.",
          "Fireball: bait " +
            spotOf(TWO_WAY_MELEE_SIDE, role) +
            " (Two-way) or " +
            spotOf(ECL_MELEE_WAIT, role) +
            " (Four-way), under the boss.",
        ],
      })(),
      `Towers ${at("Cosmic Kiss", 4)}.`,
      `Tethers ${at("--tethers--", 5)}.`,
      `Two-way or Four-way Fireball ${at("Two-way Fireball / Four-way Fireball")}.`,
    ],
  },
  { t: at("Crown of Arcadia", 5), n: "Crown of Arcadia", job: () => ["Raidwide.", "Then the enrage sequence starts."] },
  {
    t: at("Heartbreak Kick"),
    n: "Heartbreak Kick (Three Towers)",
    job: (role) => [
      `The tower hits 5, then 6, then 7 times (${at("Heartbreak Kick")}, ${at("Heartbreak Kick", 2)}, ${at("Heartbreak Kick", 3)}).`,
      ...kickRule(role),
    ],
  },
  { t: at("Heartbreaker (Enrage)"), n: "Heartbreaker (Enrage)", job: () => ["The boss must be dead before this."] },
];
