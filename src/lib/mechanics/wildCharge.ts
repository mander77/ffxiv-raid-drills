// The wild charge and line stack builders, from BossMod's WildCharge.cs: a line from a source
// through a player that a group of players stand in together. In a Wild Charge one of them must
// stand first, nearest the source (a tank in front); a Line Stack is the case where nobody has to.

import type { Point, Role } from "../../types";
import type { Band, BossmodShape } from "../attacks";
import { angOf, attackHits, dist, inArena } from "../geometry";
import { type Attacks, areaAround, type Common, checked, missedBy, type StepPart } from "./part";

/** One line: from its source (`from`, the boss) through `to`, the spot of the player it targets. */
export interface Charge {
  from: Point;
  to: Point;
  /** The players the strat puts in it, from the fight's plan.ts. */
  players: readonly Role[];
  /** The player it targets, when the strat names one: when that is you, the line runs through
      you, where you clicked. Left out, it runs through `to`. */
  on?: Role;
  /** A Wild Charge only: the player who must stand first, nearer the source than the others. */
  first?: Role;
}

/** What wildCharge and lineStack take. */
interface LinesGiven extends Common {
  /** A BossMod ability with a rect shape: the line's length and width. */
  ability: BossmodShape;
  role: Role;
  charges: readonly Charge[];
  /** Every player's spot, from the fight's plan.ts: those in a line stand in it, the others out
      of every line. */
  spots: Readonly<Partial<Record<Role, Point>>>;
}

/** The direction from a to b, in degrees clockwise from north. */
const toward = (a: Point, b: Point): number => angOf([b[0] - a[0], b[1] - a[1]]);

/** The lines of a step, and your zone: in your own line, out of the others; in no line, out of
    them all. A line on you follows your click. */
function lines(builder: "wildCharge" | "lineStack", attack: Attacks, given: LinesGiven): StepPart {
  const { ability, role, charges, spots, reach, also = [] } = given;
  if (ability.shape !== "rect") throw new Error(`${builder}: the ability is a ${ability.shape}, not a rect`);
  // A Wild Charge is a plain line; a Line Stack has arrows pointing in at its middle line.
  const draw = (from: Point, to: Point): Band =>
    builder === "wildCharge"
      ? attack.line(from, toward(from, to), ability.range, ability.width, ability.back)
      : attack.lineStack(from, toward(from, to), ability.range, ability.width);
  const spot = spots[role];
  if (!spot) throw new Error(`${builder}: no spot for ${role}`);
  const mine = charges.filter((c) => c.players.includes(role));
  if (mine.length > 1) throw new Error(`${builder}: ${role} is in ${mine.length} lines`);
  const [own] = mine;
  const lineOf = (c: Charge): Band => draw(c.from, c.to);
  for (const c of charges) {
    if (c.on && !c.players.includes(c.on)) throw new Error(`${builder}: ${c.on} is not in the line on them`);
    if (c.first && !c.players.includes(c.first)) throw new Error(`${builder}: ${c.first} is not in the line they stand first in`);
    for (const who of c.players) {
      const p = spots[who];
      if (p && !attackHits(lineOf(c), p)) throw new Error(`${builder}: ${who} stands out of their line`);
    }
  }
  const others = charges.filter((c) => c !== own);
  const hits = [...others.map(lineOf), ...also];
  const open = missedBy(hits);
  // Your own line: in it, and in front of or behind the one who stands first.
  const inOwn = (c: Charge) => {
    const line = lineOf(c),
      firstAt = c.first && c.first !== role ? spots[c.first] : undefined;
    // How near the source the nearest other player of the line stands.
    const nearest = Math.min(
      ...c.players
        .filter((who) => who !== role)
        .map((who) => {
          const p = spots[who];
          return p ? dist(p, c.from) : Number.POSITIVE_INFINITY;
        }),
    );
    return (p: Point): boolean =>
      inArena(p) &&
      attackHits(line, p) &&
      open(p) &&
      (c.first === role ? dist(p, c.from) < nearest : !firstAt || dist(p, c.from) > dist(firstAt, c.from));
  };
  const onYou = own?.on === role;
  const zone = areaAround(spot, own && !onYou ? inOwn(own) : open, reach);
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const party = Object.fromEntries((Object.entries(spots) as [Role, Point][]).filter(([who]) => who !== role));
  return checked(builder, {
    zone,
    reveal: [...(own && !onYou ? [lineOf(own)] : []), ...hits],
    ...(own && onYou ? { revealOnSpot: (p: Point) => [draw(own.from, p)] } : {}),
    hits,
    party,
  });
}

/** Wild Charges (BossMod's GenericWildCharge): a line from the source through its target, the
    length of the ability, that the players of the strat stand in together. One of them may have
    to stand first (`first`, a tank in front). The fight gives every line with its players and
    every player's spot, from its plan.ts. Your zone is the ground around your spot in your own
    line, on the correct side of the one who stands first, and out of every other line; with no
    line of your own, out of them all. It fails at build when a player stands out of their line,
    when you are in two lines, or when the ability is not a rect. */
export function wildCharge(attack: Attacks, given: LinesGiven): StepPart {
  return lines("wildCharge", attack, given);
}

/** Line Stacks (BossMod's line stacks, built on GenericWildCharge): a Wild Charge where nobody has
    to stand first, drawn with arrows pointing in. It fails at build when a line names a player
    who stands `first`. */
export function lineStack(attack: Attacks, given: LinesGiven): StepPart {
  const first = given.charges.find((c) => c.first);
  if (first) throw new Error(`lineStack: nobody stands first in a Line Stack (${first.first})`);
  return lines("lineStack", attack, given);
}
