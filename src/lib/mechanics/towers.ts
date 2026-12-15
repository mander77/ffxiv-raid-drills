// The towers builder, from BossMod's Towers.cs. BossMod's variants only say how the game shows a
// tower (a cast, or the module's own code), so CastTowers and GenericTowers are one builder here.

import type { JobType, PartySpots, Point, Role } from "../../types";
import type { BossmodShape } from "../attacks";
import { dist } from "../geometry";
import { partyOf } from "../party";
import { stackSpot } from "../partyRoute";
import { type Attacks, areaAround, type Common, checked, missedBy, radiusOf, type StepPart } from "./part";

/** One tower (BossMod's Tower: a position, a radius, how many soak it and who may not). */
export interface Tower {
  at: Point;
  /** The players the strat sends to soak it, from the fight's plan.ts. */
  soakers: readonly Role[];
  /** How many players it needs. Left out: as many as the strat sends. */
  soak?: number;
  /** A role tower: only this job type may soak it. A tanks' tower is drawn as a tank tower. */
  role?: JobType;
  /** Its own BossMod ability, when the towers of one step are not all one ability (BossMod's
      Tower has its own radius). Left out: the step's ability. */
  ability?: BossmodShape;
}

/** Towers to soak. The fight gives every tower of the step with its soakers. Your zone is the
    tower you were given. The players with no tower stand on their `spots`; when you are one of
    them, your zone is the ground around your spot outside every tower. It draws the towers while the step is asked (`cue`). A soaked tower shows no attack
    on the click; the towers that are not yours must still miss you (`hits`). It
    fails at build when a tower has the wrong number of soakers or one who may not soak it, or
    when you are sent to two towers. */
export function towers(
  attack: Attacks,
  given: Common & { ability: BossmodShape; role: Role; towers: readonly Tower[]; spots?: Readonly<Partial<Record<Role, Point>>> },
): StepPart {
  const { ability, role, towers: list, spots = {}, reach, also = [] } = given;
  // Each tower's size: its own ability's, or the step's. In yalms to draw it, in units to measure.
  const sized = list.map((t) => {
    const own = t.ability ?? ability;
    return { r: radiusOf(attack, own, "towers"), range: own.shape === "circle" ? own.range : 0 };
  });
  for (const t of list) {
    const need = t.soak ?? t.soakers.length;
    if (t.soakers.length !== need) throw new Error(`towers: a tower for ${need} has ${t.soakers.length} soakers (${t.soakers.join(", ")})`);
    const barred = t.soakers.find((who) => t.role && partyOf(who).jobType !== t.role);
    if (barred) throw new Error(`towers: ${barred} may not soak a ${t.role} tower`);
  }
  const mine = list.filter((t) => t.soakers.includes(role));
  if (mine.length > 1) throw new Error(`towers: ${role} soaks ${mine.length} towers`);
  const [own] = mine;
  const going = list.map((t, i) => attack.circle(t.at, sized[i].range));
  const hits = [...going.filter((_g, i) => list[i] !== own), ...also];
  const spot = spots[role];
  const party: PartySpots = { ...spots };
  delete party[role];
  for (const t of list)
    for (const who of t.soakers) if (who !== role) party[who] = t === own ? "you" : t.soakers.length === 1 ? t.at : stackSpot(who, t.at);
  const safe = missedBy(also);
  const outside = (p: Point): boolean => safe(p) && list.every((t, i) => dist(p, t.at) >= sized[i].r);
  if (!own && !spot) throw new Error(`towers: ${role} soaks no tower and has no spot`);
  const zone = own ? areaAround(own.at, missedBy(hits), sized[list.indexOf(own)].r) : areaAround(spot ?? [0, 0], outside, reach);
  return checked("towers", {
    zone,
    cue: list.map((t, i) => attack.tower(t.at, sized[i].range, t.soak ?? t.soakers.length, t.role === "Tank")),
    reveal: [...also],
    hits,
    party,
  });
}
