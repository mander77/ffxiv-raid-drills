// The other players: where each one stands at each step of a mechanic, in Practice, and the route
// each one runs in the full fight, beside your own (route.ts).
//
// The rule: while a step is asked, the others stand where they were for the step before. They go
// to the step's spot once you answer it, so a mark never gives the answer away. A step's `early`
// players go as soon as it is asked.

import type { Fight, FightSeg, PartySpot, Point, Reach, Role, Scene, Step, StepResult, Zone } from "../types";
import { FAN_APART } from "./fanMarks";
import { dist, inArena, inZone, polar, rot, zoneCenter } from "./geometry";
import { ROLE_NAMES } from "./party";
import { restSpot } from "./rest";
import { sceneRocksAt } from "./rocks";
import { type Stop, showOf } from "./route";

/** How far from the middle of a stack another player stands. The app's choice (owner, issue
    #486): a tight cluster that reads as a stack, the same as marks fanned out on one point
    (fanMarks). On this ring the eight roles' neighbours stand FAN_APART apart, so the
    drawing leaves them where they are. */
const WITH_YOU = 4;

/** How far apart two players in a stack stand, at least: as far as the drawing keeps two marks. */
const APART = FAN_APART;
/** How close two players in a tight area may stand: their marks overlap a little, and both show. */
const TIGHT = 2.6;
/** The rings tried around a stack, in arena units, and the step between the spots on each, in degrees. */
const RINGS = [TIGHT, APART, WITH_YOU, 6, 9, 12, 15, 18],
  ARC = 15;

/** What a stack's spot keeps to, when there is something to keep to. */
export interface StackOptions {
  /** The correct area: the player stands in it, so they share the answer and stay out of what it
      dodges. Left out, nothing is in the way and the player stands on their own ring spot. */
  inside?: (p: Point) => boolean;
  /** Where they would rather stand (off the wall and the rocks): they leave it only when the area
      has no room there. */
  clear?: (p: Point) => boolean;
  /** Where the others in the stack already stand: the player keeps apart from them, and from the
      stack's middle. */
  taken?: readonly Point[];
}

/** Where player `who` stands in a stack at `spot` (with you, or with another player there): their
    own spot on a small ring around it, each role at its own angle, so the stack looks the same
    every time and no mark covers another or the player in the middle. With an area (`inside`), a
    player whose own spot is outside it, off `clear`, or too close to someone (`taken`) takes the
    free spot nearest their own: inside and clear, closer together if it is tight (a rock's
    shadow), then anywhere in the area. Only an area with no room at all leaves them on their own
    spot. To place a group, place each player in turn, with those before them in `taken`. */
export function stackSpot(who: Role, spot: Point, { inside, clear = () => true, taken = [] }: StackOptions = {}): Point {
  const own = polar(22.5 + 45 * ROLE_NAMES.indexOf(who), WITH_YOU, spot);
  if (!inside) return own;
  const near = [spot, ...taken];
  const apart = (p: Point, gap: number): boolean => near.every((q) => dist(p, q) >= gap);
  if (inside(own) && clear(own) && apart(own, APART)) return own;
  /** The open spot on the nearest ring that has one, the one nearest this role's own spot. */
  const open = (fits: (p: Point) => boolean, gap: number): Point | undefined => {
    for (const r of RINGS) {
      let best: Point | undefined;
      for (let i = 0; i < 360 / ARC; i++) {
        const p = polar(i * ARC, r, spot);
        if (fits(p) && apart(p, gap) && (!best || dist(p, own) < dist(best, own))) best = p;
      }
      if (best) return best;
    }
    return undefined;
  };
  const inClear = (p: Point): boolean => inside(p) && clear(p);
  return open(inClear, APART) ?? open(inClear, TIGHT) ?? open(inside, TIGHT) ?? open(() => true, APART) ?? own;
}

/** Where you went for a step, and its correct area, for the players who stand with you. */
export interface YourSpot {
  spot: Point;
  zone?: Zone;
}

/** Where the party went for an answer: your click when it was correct, else the correct spot. */
export const partyWent = (r: StepResult): Point => (r.correct ? r.spot : zoneCenter(r.zone));

/** The players drawn with you: every role but yours. */
const othersOf = (sc: Scene): Role[] => (sc.party ? ROLE_NAMES.filter((x) => x !== sc.party?.role) : []);

/** How far a player who stands with you keeps from the wall and from a rock's edge, so their mark
    shows on the floor, not over the wall or on the rock. The owner's choice: a mark is 4.8 units
    across. */
const OFF_WALL = 2;
/** True when a player at p stands on the arena, OFF_WALL inside its wall. */
const offWall = ([x, y]: Point): boolean => x >= OFF_WALL && x <= 100 - OFF_WALL && y >= OFF_WALL && y <= 100 - OFF_WALL;

/** Where every player who stands with you at step `st` goes: in a stack on where you went
    (stackSpot), inside the step's correct area. They keep OFF_WALL from the wall and from every
    rock (`rocks`, each `rockR` from its middle to its edge) while the area has room for it. */
export const withYourSpot = (st: Step, you: YourSpot, rocks: readonly Point[] = [], rockR = 0): Map<Role, Point> => {
  const z = you.zone;
  const inside = z ? (p: Point): boolean => inArena(p) && inZone(p, z) : inArena;
  const clear = (p: Point): boolean => offWall(p) && rocks.every((c) => dist(p, c) >= rockR + OFF_WALL);
  const taken: Point[] = [];
  const out = new Map<Role, Point>();
  for (const who of ROLE_NAMES.filter((x) => st.party?.[x] === "you")) {
    const p = stackSpot(who, you.spot, { inside, clear, taken });
    taken.push(p);
    out.set(who, p);
  }
  return out;
};

/** A party spot on the arena, turned `quarterTurns` quarter turns; "you" from the stack around you. */
const placed = (who: Role, spot: PartySpot, quarterTurns: number, stack: Map<Role, Point> | null): Point | null =>
  spot === "you" ? (stack?.get(who) ?? null) : rot(spot, quarterTurns);

/** Where each other player stands before the first step: the scene's start, or the rest formation
    around the boss, built from his `reach`. In arena units, turned `quarterTurns` quarter turns. */
export function partyStart(sc: Scene, quarterTurns: number, reach: Reach): Map<Role, Point> {
  return new Map(othersOf(sc).map((who) => [who, startOf(sc, who, quarterTurns, reach)]));
}

/** Where you stand before the first step, the same way as the others (partyStart): the scene's
    start for your role, or your spot of the rest formation. Null when the scene does not draw the
    party. */
export const youStart = (sc: Scene, quarterTurns: number, reach: Reach): Point | null =>
  sc.party ? startOf(sc, sc.party.role, quarterTurns, reach) : null;

/** One player's start: the scene's start for them, or their rest spot around the boss. */
function startOf(sc: Scene, who: Role, quarterTurns: number, reach: Reach): Point {
  const boss = sc.bossByStep ? sc.bossByStep(0) : (sc.boss ?? { x: 50, y: 50, f: 0 });
  return rot(sc.party?.start?.[who] ?? restSpot(who, boss, reach), quarterTurns);
}

/** Where each other player stands once `results` are in, in arena units: their spot for the last
    step answered, and the `early` players of the step asked already at theirs. Empty when the
    scene does not draw the party. `reach` builds the rest formation (restSpot); `rockR` is a
    rock's radius, which the players who stand with you keep off. */
export function partyNow(sc: Scene, quarterTurns: number, results: readonly StepResult[], reach: Reach, rockR: number): Map<Role, Point> {
  const at = partyStart(sc, quarterTurns, reach);
  const move = (j: number, only?: readonly Role[]): void => {
    const st = sc.steps[j],
      party = st?.party ?? {};
    const r = results[j],
      stack = st && r ? withYourSpot(st, { spot: partyWent(r), zone: r.zone }, sceneRocksAt(sc, j, quarterTurns), rockR) : null;
    for (const who of at.keys()) {
      const spot = party[who];
      if (spot == null || (only && !only.includes(who))) continue;
      const p = placed(who, spot, quarterTurns, stack);
      if (p) at.set(who, p);
    }
  };
  results.forEach((_r, j) => {
    move(j);
  });
  const asked = sc.steps[results.length];
  if (asked?.early) move(results.length, asked.early);
  return at;
}

/** Each other player's route through the full fight, from the party spots of every mechanic that
    draws the party. `yourSpot` is where the party went for step j of mechanic si: the correct spot
    on the player, or your answer in the run. `answeredTime` is when you answered it in the run
    (undefined while it is not answered yet, so the players wait); the player leaves it out. */
export function partyRoutes(
  f: Fight,
  yourSpot: (si: number, j: number) => YourSpot | null,
  answeredTime?: (si: number, j: number) => number | undefined,
): Map<Role, Stop[]> {
  const routes = new Map<Role, Stop[]>(ROLE_NAMES.map((who) => [who, []]));
  // Where the players who stand with you go at step j of mechanic si. Packing them takes a while,
  // and it is the same for each of them, so each step's is worked out once.
  const stacks = new Map<string, Map<Role, Point> | null>();
  const stackAt = (seg: FightSeg, si: number, j: number): Map<Role, Point> | null => {
    const key = `${si}:${j}`;
    if (stacks.has(key)) return stacks.get(key) ?? null;
    const at = yourSpot(si, j);
    const stack = at && withYourSpot(seg.scene.steps[j], at, sceneRocksAt(seg.scene, j, seg.quarterTurns), f.rockR ?? 0);
    stacks.set(key, stack);
    return stack;
  };
  f.segs.forEach((seg, si) => {
    if (!seg.scene.party) return;
    // A mechanic on the split arena right after another one there: everyone is on a platform already.
    const onSplit = !!seg.scene.platforms && !!f.segs[si - 1]?.scene.platforms;
    for (const who of othersOf(seg.scene))
      routes.get(who)?.push(...segStops(seg, si, who, { stackAt: (j) => stackAt(seg, si, j), answeredTime, onSplit }));
  });
  // A mechanic you do not play: nothing waits for your answer. Its index follows the segments, so
  // each mechanic keeps its own.
  f.crowd?.forEach((seg, i) => {
    for (const who of othersOf(seg.scene)) routes.get(who)?.push(...segStops(seg, f.segs.length + i, who, { stackAt: () => null }));
  });
  for (const r of routes.values()) r.sort((a, b) => a.hitTime - b.hitTime);
  return routes;
}

/** How a player's stops in a mechanic depend on you and on the mechanic before it. */
interface SegStopsOptions {
  /** Where the players who stand with you go at step j (withYourSpot), or null. */
  stackAt: (j: number) => Map<Role, Point> | null;
  /** The run: when you answered step j of mechanic si (partyRoutes). */
  answeredTime?: (si: number, j: number) => number | undefined;
  /** A mechanic on the split arena right after another one there (see below). */
  onSplit?: boolean;
}

/** One player's stops in one mechanic. A start spot of the mechanic is a stop of its own: they go
    there once the mechanic appears, not before, since the spot can tell what the mechanic is (the
    tanks' spots for the scythe). A player the segment lists in `partyPre` goes to it just after
    their last hit instead, as you go to `pre`. `onSplit` is a mechanic on the split arena right after another
    one there: they go on from where the last one left them (or its knockback threw them), so its
    start spot, Practice's guess at that place, is no stop. */
function segStops(seg: FightSeg, si: number, who: Role, { stackAt, answeredTime, onSplit = false }: SegStopsOptions): Stop[] {
  const start = onSplit ? undefined : seg.scene.party?.start?.[who];
  // A player who takes a tether (Scene.tethers.take) goes to it only once it shows: before then,
  // nobody can know where it runs. The segment gives that time (FightSeg.tethers).
  const takes = seg.tethers && seg.scene.tethers?.take?.lines.some((l) => l.by === who) ? seg.tethers.from : undefined;
  const notBefore = (t: number): number => (takes != null ? Math.max(t, takes) : t);
  // On the split arena the rest formation is the gap between the platforms, so there they go
  // straight to their start, or straight on, and never rest.
  const out: Stop[] = start
    ? [
        {
          spot: rot(start, seg.quarterTurns),
          hitTime: seg.from,
          showTime: notBefore(seg.from),
          si,
          j: -1,
          ...(seg.scene.platforms || seg.partyPre?.includes(who) ? { pre: rot(start, seg.quarterTurns) } : {}),
        },
      ]
    : [];
  seg.scene.steps.forEach((st, j) => {
    const spot = st.party?.[who];
    if (spot == null) return;
    const p = placed(who, spot, seg.quarterTurns, spot === "you" ? stackAt(j) : null);
    if (!p) return;
    const early = st.early?.includes(who) ?? false;
    // In the run a player goes only once you answered the step; until then they wait.
    const answered = answeredTime && !early ? (answeredTime(si, j) ?? Number.POSITIVE_INFINITY) : undefined;
    const click = answered != null ? notBefore(answered) : undefined;
    // The pre-position of the whole party, known in advance, when they go with you first. They
    // wait there in a stack with you, each on their own stack spot, as they stand once the
    // mechanic starts: so the stack moves as one, and nobody steps out when it starts.
    const pre = out.length === 0 && spot === "you" && seg.pre ? stackSpot(who, seg.pre) : undefined;
    // A knockback throws them too, from the step's source or from their own (each tower its soakers).
    const knock = st.knock ? { knock: { from: rot(st.partyKnock?.[who] ?? st.knock.from, seg.quarterTurns), dist: st.knock.dist } } : {};
    out.push({
      spot: p,
      hitTime: seg.due[j],
      showTime: notBefore(showOf(seg, j)),
      si,
      j,
      ...(pre ? { pre } : {}),
      ...(click != null ? { clickTime: click } : {}),
      ...(onSplit ? { straight: true } : {}),
      ...knock,
    });
  });
  return out;
}
