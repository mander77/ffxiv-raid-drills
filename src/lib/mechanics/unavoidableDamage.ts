// The raidwide builders, from BossMod's UnavoidableDamage.cs: damage that hits the whole party,
// with nothing to dodge. A raidwide has no step: there is nothing to click. Its builder makes the
// row of the fight's ability list, in the raid damage category, and from that one row the engine
// draws it on the arena and the fight clock (buildHits), marks it on the timeline, and asks about
// it in the "which raidwide comes next" cards (timelineCards). So every fight's raidwides are
// drawn and listed by one piece of code.

import type { Ability, Category } from "../../types";
import type { BossmodAbility } from "./stackSpread";

/** What every raidwide builder takes: the row's name and note, and the BossMod ability (its
    components say it is a raidwide). `cats` adds other categories to the row, when the same
    ability also does something else. */
interface Raidwide {
  name: string;
  note: string;
  ability: BossmodAbility;
  cats?: readonly Category[];
}

/** One hit: when it goes off, in seconds into the fight (from the fight's cactbot timeline), and
    its name there. */
interface Hit {
  time: number;
  name: string;
}

/** The row, after a check that BossMod builds the ability with one of `components`. */
function row(builder: string, components: readonly string[], given: Raidwide, time: number, hits?: readonly Hit[]): Ability {
  const { name, note, ability, cats = [] } = given;
  if (!ability.components?.some((c) => components.includes(c)))
    throw new Error(`${builder}: BossMod does not build ${name} as a ${components.join(" or ")}`);
  return { time, name, cats: ["raid", ...cats.filter((c) => c !== "raid")], note, ...(hits ? { hit: { times: hits } } : {}) };
}

/** A raidwide at the end of the boss's cast (BossMod's RaidwideCast). `time` is when it hits. */
export const raidwideCast = (given: Raidwide & { time: number }): Ability => row("raidwideCast", ["RaidwideCast"], given, given.time);

/** A raidwide some time after the boss's cast (BossMod's RaidwideCastDelay). `time` is when it
    hits, not when the cast starts. */
export const raidwideCastDelay = (given: Raidwide & { time: number }): Ability =>
  row("raidwideCastDelay", ["RaidwideCastDelay"], given, given.time);

/** BossMod's components of raidwide hits with no cast of their own: one hit, several at a set
    interval, or one after an NPC speaks. */
const INSTANT = ["RaidwideInstant", "RaidwideMultiHit", "RaidwideAfterNPCYell"];

/** Raidwide hits with no cast of their own (BossMod's RaidwideInstant), one or several in a row:
    each at its own time and name on the fight's timeline. */
export function raidwideInstant(given: Raidwide & { hits: readonly Hit[] }): Ability {
  const [first] = given.hits;
  if (!first) throw new Error(`raidwideInstant: ${given.name} has no hit`);
  return row("raidwideInstant", INSTANT, given, first.time, given.hits.length > 1 ? given.hits : undefined);
}
