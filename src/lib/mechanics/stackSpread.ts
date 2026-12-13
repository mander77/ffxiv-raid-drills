// The stack and spread builders, from BossMod's StackSpread.cs. BossMod's variants only say how
// the game marks the players (a cast or a head icon), so each family is one builder here:
// `stack` (StackWithIcon, StackWithCastTargets) and `spread` (SpreadFromIcon,
// SpreadFromCastTargets); a component that holds both (GenericStackSpread, CastStackSpread) is
// one call of each.

import type { PartySpots, Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { dist } from "../geometry";
import { stackSpot } from "../partyRoute";
import { type Attacks, areaAround, type Common, checked, missedBy, radiusOf, type StepPart } from "./part";

/** One stack: where it is, and the players the strat puts in it. */
export interface Stack {
  at: Point;
  players: readonly Role[];
  /** The player the others stack on, when the strat names one: they stand on the spot itself and
      the rest around them. Left out, everyone stands around the spot. */
  on?: Role;
}

/** Stacks (BossMod's Stack: a target, a radius, a smallest and largest size). The fight gives
    every stack of the step with its players, from its plan.ts. A party stack is one stack of
    eight; pair stacks are four of two; light party, role and platform stacks are two of four.
    Your zone is your stack's circle, out of every other stack. A stack is on its players, so your
    own circle is drawn on you, where you clicked (`revealOnSpot`), and each other stack's on its
    spot. It fails at build when you are in no stack or in two, or
    when a stack is smaller than `min` or larger than `max`, or when its `on` is not one of its
    players. */
export function stack(
  attack: Attacks,
  given: Common & { ability: BossmodShape; role: Role; stacks: readonly Stack[]; min?: number; max?: number },
): StepPart {
  const { ability, role, stacks, min = 2, max = Number.POSITIVE_INFINITY, also = [] } = given;
  const r = radiusOf(attack, ability, "stack");
  const mine = stacks.filter((s) => s.players.includes(role));
  if (mine.length !== 1) throw new Error(`stack: ${role} is in ${mine.length} stacks, not 1`);
  const [own] = mine;
  for (const s of stacks) if (s.on && !s.players.includes(s.on)) throw new Error(`stack: ${s.on} is not in the stack they are on`);
  for (const s of stacks)
    if (s.players.length < min || s.players.length > max)
      throw new Error(`stack: a stack of ${s.players.length} (${s.players.join(", ")}), outside ${min} to ${max}`);
  const circle = (at: Point) => attack.circle(at, ability.shape === "circle" ? ability.range : 0);
  const hits = [...stacks.filter((s) => s !== own).map((s) => circle(s.at)), ...also];
  const party: PartySpots = {};
  for (const s of stacks)
    for (const who of s.players) if (who !== role) party[who] = s === own ? "you" : who === s.on ? s.at : stackSpot(who, s.at);
  return checked("stack", { zone: areaAround(own.at, missedBy(hits), r), reveal: hits, revealOnSpot: (p) => [circle(p)], hits, party });
}

/** A spread (BossMod's Spread: a target and a radius). The fight gives every player's spot, from
    its plan.ts, yours too. `on` are the players who carry a circle (everyone with a spot, when
    left out): the others, such as two tanks who share a buster, only stay out of the circles.
    Your zone is the ground around your spot where no other player's circle reaches you, and
    yours reaches none of them. */
export function spread(
  attack: Attacks,
  given: Common & { ability: BossmodShape; role: Role; spots: Readonly<Partial<Record<Role, Point>>>; on?: readonly Role[] },
): StepPart {
  const { ability, role, spots, on, reach, also = [] } = given;
  const r = radiusOf(attack, ability, "spread");
  const spot = spots[role];
  if (!spot) throw new Error(`spread: no spot for ${role}`);
  // TS note: Object.entries loses the key type, so the cast says the keys are roles again.
  const all = Object.entries(spots) as [Role, Point][];
  const carries = (who: Role): boolean => !on || on.includes(who);
  const others = all.filter(([who]) => who !== role);
  // A player is too close when their circle reaches you, or yours reaches them.
  const apart = others.filter(([who]) => carries(who) || carries(role)).map(([, p]) => p);
  const open = (p: Point): boolean => missedBy(also)(p) && apart.every((q) => dist(p, q) >= r);
  const circleOn = ([, p]: [Role, Point]) => attack.circle(p, ability.shape === "circle" ? ability.range : 0);
  const theirs = others.filter(([who]) => carries(who)).map(circleOn);
  const yours = carries(role) ? [circleOn([role, spot])] : [];
  return checked("spread", {
    zone: areaAround(spot, open, reach),
    reveal: [...theirs, ...yours, ...also],
    hits: [...theirs, ...also],
    party: Object.fromEntries(others),
    spread: { r, ...(on ? { on } : {}) },
  });
}
