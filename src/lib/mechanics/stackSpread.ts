// The stack and spread builders, from BossMod's StackSpread.cs. BossMod's variants only say how
// the game marks the players (a cast or a head icon), so each family is one builder here:
// `stack` (StackWithIcon, StackWithCastTargets) and `spread` (SpreadFromIcon,
// SpreadFromCastTargets); a component that holds both (GenericStackSpread, CastStackSpread) is
// one call of each.

import type { Overlay, PartySpots, Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { dist } from "../geometry";
import { stackSpot } from "../partyRoute";
import { type Attacks, areaAround, type Common, checked, missedBy, radiusOf, type StepPart } from "./part";

/** A BossMod ability as a fight's source.gen.ts lists it: its shape, and the components that
    use it. */
// TS note: the `&` adds an optional field to every shape of the union.
export type BossmodAbility = BossmodShape & { components?: readonly string[] };

/** BossMod's components that put a head icon on each player a stack or a spread goes on: the
    stack marker, or the spread marker. A stack or spread on cast targets (StackWithCastTargets,
    SpreadFromCastTargets) has no marker. */
const ICONS = { stack: ["StackWithIcon", "IconStackSpread"], spread: ["SpreadFromIcon", "IconStackSpread"] } as const;

/** What a stack or a spread puts on a player, as the arena shows it: its circle, and its marker
    when the ability's component gives one (`n`: how many times a stack hits). Both builders draw
    it on the player: yours where you clicked (`revealOnSpot`), the others' on their spots. */
function onPlayer(attack: Attacks, ability: BossmodAbility, kind: keyof typeof ICONS, n?: number): (at: Point) => Overlay[] {
  const icons: readonly string[] = ICONS[kind];
  const marked = ability.components?.some((c) => icons.includes(c)) ?? false;
  const range = ability.shape === "circle" ? ability.range : 0;
  return (at) => [
    attack.circle(at, range),
    ...(!marked
      ? []
      : kind === "stack"
        ? [{ t: "stackMark" as const, x: at[0], y: at[1], ...(n ? { n } : {}) }]
        : [{ t: "target" as const, x: at[0], y: at[1] }]),
  ];
}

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
    spot. When the ability's component puts a head icon on the player (StackWithIcon), each stack
    also shows its stack marker, yours on you; `hits` is how many times it hits, when more than
    once. It fails at build when you are in no stack or in two, or
    when a stack is smaller than `min` or larger than `max`, or when its `on` is not one of its
    players. */
export function stack(
  attack: Attacks,
  given: Common & { ability: BossmodAbility; role: Role; stacks: readonly Stack[]; min?: number; max?: number; hits?: number },
): StepPart {
  const { ability, role, stacks, min = 2, max = Number.POSITIVE_INFINITY, hits: n, also = [] } = given;
  const r = radiusOf(attack, ability, "stack");
  const mine = stacks.filter((s) => s.players.includes(role));
  if (mine.length !== 1) throw new Error(`stack: ${role} is in ${mine.length} stacks, not 1`);
  const [own] = mine;
  for (const s of stacks) if (s.on && !s.players.includes(s.on)) throw new Error(`stack: ${s.on} is not in the stack they are on`);
  for (const s of stacks)
    if (s.players.length < min || s.players.length > max)
      throw new Error(`stack: a stack of ${s.players.length} (${s.players.join(", ")}), outside ${min} to ${max}`);
  const drawnAt = onPlayer(attack, ability, "stack", n);
  const circle = (at: Point) => drawnAt(at)[0];
  const others = stacks.filter((s) => s !== own);
  const hits = [...others.map((s) => circle(s.at)), ...also];
  const party: PartySpots = {};
  for (const s of stacks)
    for (const who of s.players) if (who !== role) party[who] = s === own ? "you" : who === s.on ? s.at : stackSpot(who, s.at);
  return checked("stack", {
    zone: areaAround(own.at, missedBy(hits), r),
    reveal: [...others.flatMap((s) => drawnAt(s.at)), ...also],
    revealOnSpot: drawnAt,
    hits,
    party,
  });
}

/** A spread (BossMod's Spread: a target and a radius). The fight gives every player's spot, from
    its plan.ts, yours too. `on` are the players who carry a circle (everyone with a spot, when
    left out): the others, such as two tanks who share a buster, only stay out of the circles.
    Your zone is the ground around your spot where no other player's circle reaches you, and
    yours reaches none of them. A spread is on its players, so your own circle is drawn on you,
    where you clicked (`revealOnSpot`), and each other player's on their spot. When the ability's
    component puts a head icon on the players (SpreadFromIcon), each circle also shows its spread
    marker. */
export function spread(
  attack: Attacks,
  given: Common & { ability: BossmodAbility; role: Role; spots: Readonly<Partial<Record<Role, Point>>>; on?: readonly Role[] },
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
  const safe = missedBy(also);
  const open = (p: Point): boolean => safe(p) && apart.every((q) => dist(p, q) >= r);
  const drawnAt = onPlayer(attack, ability, "spread");
  const carriers = others.filter(([who]) => carries(who)).map(([, p]) => p);
  return checked("spread", {
    zone: areaAround(spot, open, reach),
    reveal: [...carriers.flatMap(drawnAt), ...also],
    ...(carries(role) ? { revealOnSpot: drawnAt } : {}),
    hits: [...carriers.map((p) => drawnAt(p)[0]), ...also],
    party: Object.fromEntries(others),
    spread: { r, ...(on ? { on } : {}) },
  });
}
