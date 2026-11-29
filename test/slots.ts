// The slots each part of M11S is tested for.
import { READY_SLOTS } from "../src/party";
import type { SlotName } from "../src/types";

/** The parts of M11S that have melee answers already, while Melee is not a role you can pick yet
    (issue #225): drills and Learn cards by id, Timeline rows by name, and Timeline cards by id
    ("n-3" asks for the row after row 3). The tests run them for M1 and M2 too. When Melee is
    ready, READY_SLOTS has M1 and M2, and this list goes. */
const MELEE_DONE: ReadonlySet<string> = new Set([
  // Phase 1: drills
  "m-raw-axe",
  "m-raw-scythe",
  "m-assault",
  "m-void",
  "m-void-2",
  "m-dance",
  "m-ultimate",
  "m-tornado",
  // Phase 2: drills
  "m-orbital",
  "m-meteor-1",
  "m-meteor-2",
  "m-meteor-3",
  "m-meteor-4",
  // Phase 3: drills
  "m-split-line",
  "m-split-tower",
  "m-split-fire",
  "m-split-towers2",
  "m-massive",
  "m-avalanche",
  // Phase 4: drills (a melee never plays m-ecl-start)
  "m-ecl-towers",
  "m-ecl-two",
  "m-ecl-four",
  "m-hb",
  // Phase 1: Learn cards
  "k-raw-first",
  "k-raw-axe",
  "k-raw-second",
  "k-raw-second-axe",
  "k-first-weapon",
  "k-sword",
  "k-axe",
  "k-scythe",
  "k-void",
  "k-void-target",
  "k-void-spread",
  "k-void-sprint",
  "k-assault-2",
  "k-void-2-start",
  "k-void-2",
  "k-void-2-stack",
  "k-dance",
  "k-dance-north",
  "k-dance-pair",
  "k-charyb",
  "k-ult-spawn",
  "k-ult-tornado",
  "k-ult-touch",
  // Phase 2: Learn cards
  "k-gwof",
  "k-orbital",
  "k-orbital-move",
  "k-meteor-order",
  "k-meteor-drop",
  "k-meteor-stack",
  "k-triple",
  // Phase 2: Timeline rows
  "Great Wall of Fire",
  "Orbital Omen and Fire and Fury",
  "Meteorain",
  "Triple Tyrannhilation",
  // Phase 3: Learn cards
  "k-split-side",
  "k-split-kb",
  "k-split-fb",
  "k-split-corner",
  "k-split-towers23",
  "k-massive",
  "k-slab",
  // Phase 3: Timeline rows
  "Flatliner",
  "Majestic Meteor",
  "Massive Meteor",
  "Arcadion Avalanche",
  // Phase 4: Learn cards
  "k-ecl-start",
  "k-ecl-adjust",
  "k-ecl-prio",
  "k-ecl-center",
  "k-ecl-tether",
  "k-ecl-two",
  "k-ecl-four",
  "k-hb",
  // Phase 4: Timeline rows
  "Ecliptic Stampede",
  "Heartbreak Kick (Three Towers)",
  "Heartbreaker (Enrage)",
  // Phase 1: Timeline rows, and the Timeline cards that ask for them
  "Crown of Arcadia",
  "Raw Steel Trophy (Axe or Scythe)",
  "Trophy Weapons, Then Assault Evolved",
  "Trophy Weapons and Void Stardust",
  "Assault Evolved (Second Set)",
  "Void Stardust (Second Time)",
  "Dance of Domination Trophy",
  "Raw Steel Trophy (Second Time)",
  "Charybdistopia",
  "Ultimate Trophy Weapons",
  "Powerful Gust (Tornadoes)",
  "One and Only",
  ...Array.from({ length: 30 }, (_x, i) => `n-${i}`),
]);

/** The slots a part is tested for: every slot you can pick, and M1 and M2 when it has their answers. */
export const slotsOf = (id: string): readonly SlotName[] => (MELEE_DONE.has(id) ? [...READY_SLOTS, "M1", "M2"] : READY_SLOTS);
