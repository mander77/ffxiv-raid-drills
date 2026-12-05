// The other players: where each one stands at each step of a mechanic, in Practice, and the route
// each one runs in the full fight, beside your own (route.ts).
//
// The rule: while a step is asked, the others stand where they were for the step before. They go
// to the step's spot once you answer it, so a mark never gives the answer away. A step's `early`
// players go as soon as it is asked.
import type { Fight, FightSeg, PartySpot, Point, Reach, Scene, SlotName, Step, StepResult, Zone } from "../types";
import { dist, inArena, inZone, polar, rot, zoneCenter } from "./geometry";
import { SLOT_NAMES } from "./party";
import { restSpot } from "./rest";
import { type Stop, showOf } from "./route";

/** How far from the middle of a stack another player stands, so every mark shows.
    The app's choice: a mark is 4.8 units across. */
const WITH_YOU = 6;

/** Where player `who` stands in a stack at `spot` (with you, or with another player there): on a
    small ring around it, each slot at its own angle, so the marks do not cover each other or the
    player in the middle. */
export const stackedAt = (who: SlotName, spot: Point): Point => polar(22.5 + 45 * SLOT_NAMES.indexOf(who), WITH_YOU, spot);

/** How far apart two players in a stack stand, at least: as far as on the ring of stackedAt. */
const APART = 4.6;
/** How close two players in a tight area may stand: their marks overlap a little, and both show. */
const TIGHT = 2.6;
/** The rings tried around a stack, in arena units, and the step between the spots on each, in degrees. */
const RINGS = [TIGHT, APART, WITH_YOU, 9, 12, 15, 18],
  ARC = 15;

/** Where the players `who` stand in a stack at `spot`: each on the free spot nearest to it, at
    least APART from the others and from the middle, and inside `inside` (the step's correct area)
    so they share the answer and stay out of what it dodges. `clear` is where they would rather
    stand (off the wall and the rocks): a player leaves it only when the area has no room there.
    Where the area has no room at all, a player stands on their own ring spot (stackedAt). */
export function packAround(
  who: readonly SlotName[],
  spot: Point,
  inside?: (p: Point) => boolean,
  clear: (p: Point) => boolean = () => true,
): Map<SlotName, Point> {
  // The plain ring around the stack, when it fits in the area.
  const plain = who.map((x): [SlotName, Point] => [x, stackedAt(x, spot)]);
  if (!inside || plain.every(([, p]) => inside(p) && clear(p))) return new Map(plain);
  // The spots on each ring, nearest ring first; those of them inside the area; and those clear too.
  const ring = RINGS.map((r) => Array.from({ length: 360 / ARC }, (_x, i) => polar(i * ARC, r, spot)));
  const free = ring.map((ps) => ps.filter((p) => inside(p))),
    best = free.map((ps) => ps.filter((p) => clear(p)));
  const taken: Point[] = [spot],
    out = new Map<SlotName, Point>();
  for (const x of who) {
    // Each slot looks from its own angle first, so the same stack looks the same every time.
    const own = stackedAt(x, spot);
    /** The open spot on the nearest ring that has one, the one nearest this slot's own angle. */
    const open = (rings: Point[][], gap: number): Point | undefined => {
      for (const ps of rings) {
        let best: Point | undefined;
        for (const p of ps) if (taken.every((q) => dist(p, q) >= gap) && (!best || dist(p, own) < dist(best, own))) best = p;
        if (best) return best;
      }
      return undefined;
    };
    // Inside the area and clear, closer together if it is tight (a rock's shadow); then anywhere in
    // the area: out of it is where the attack hits. Only an area with no room at all sends a
    // player around it.
    const p = open(best, APART) ?? open(best, TIGHT) ?? open(free, TIGHT) ?? open(ring, APART) ?? own;
    taken.push(p);
    out.set(x, p);
  }
  return out;
}

/** Where you went for a step, and its correct area, for the players who stand with you. */
export interface YouAt {
  p: Point;
  z?: Zone;
}

/** Where the party went for an answer: your click when it was correct, else the correct spot. */
export const partyWent = (r: StepResult): Point => (r.correct ? r.p : zoneCenter(r.z));

/** The players drawn with you: every slot but yours. */
const othersOf = (sc: Scene): SlotName[] => (sc.party ? SLOT_NAMES.filter((x) => x !== sc.party?.slot) : []);

/** How far a player who stands with you keeps from the wall and from a rock's edge, so their mark
    shows on the floor, not over the wall or on the rock. The owner's choice: a mark is 4.8 units
    across. */
const OFF_WALL = 2;
/** True when a player at p stands on the arena, OFF_WALL inside its wall. */
const offWall = ([x, y]: Point): boolean => x >= OFF_WALL && x <= 100 - OFF_WALL && y >= OFF_WALL && y <= 100 - OFF_WALL;

/** The rocks on the floor once step j of the scene is answered, turned `quarterTurns` quarter turns: the
    scene's own, and those the steps up to j drop, less those gone. */
export function rocksAt(sc: Scene, j: number, quarterTurns: number): Point[] {
  const rocks = [...sc.overlays, ...sc.steps.slice(0, j + 1).flatMap((st) => st.reveal ?? [])].filter((o) => o.t === "rock");
  const gone = (o: (typeof rocks)[number]): boolean => rocks.some((g) => g.state === "gone" && g.x === o.x && g.y === o.y);
  return rocks.filter((o) => !gone(o)).map((o) => rot([o.x, o.y], quarterTurns));
}

/** Where every player who stands with you at step `st` goes: packed around where you went,
    inside the step's correct area. They keep OFF_WALL from the wall and from every rock (`rocks`,
    each `rockR` from its middle to its edge) while the area has room for it. */
export const withYouAt = (st: Step, you: YouAt, rocks: readonly Point[] = [], rockR = 0): Map<SlotName, Point> => {
  const who = SLOT_NAMES.filter((x) => st.party?.[x] === "you");
  const z = you.z;
  const clear = (p: Point): boolean => offWall(p) && rocks.every((c) => dist(p, c) >= rockR + OFF_WALL);
  return packAround(who, you.p, z ? (p) => inArena(p) && inZone(p, z) : inArena, clear);
};

/** A party spot on the arena, turned `quarterTurns` quarter turns; "you" from the stack around you. */
const placed = (who: SlotName, spot: PartySpot, quarterTurns: number, stack: Map<SlotName, Point> | null): Point | null =>
  spot === "you" ? (stack?.get(who) ?? null) : rot(spot, quarterTurns);

/** Where each other player stands before the first step: the scene's start, or the rest formation
    around the boss, built from his `reach`. In arena units, turned `quarterTurns` quarter turns. */
export function partyStart(sc: Scene, quarterTurns: number, reach: Reach): Map<SlotName, Point> {
  return new Map(othersOf(sc).map((who) => [who, startOf(sc, who, quarterTurns, reach)]));
}

/** Where you stand before the first step, the same way as the others (partyStart): the scene's
    start for your slot, or your spot of the rest formation. Null when the scene does not draw the
    party. */
export const youStart = (sc: Scene, quarterTurns: number, reach: Reach): Point | null =>
  sc.party ? startOf(sc, sc.party.slot, quarterTurns, reach) : null;

/** One player's start: the scene's start for them, or their rest spot around the boss. */
function startOf(sc: Scene, who: SlotName, quarterTurns: number, reach: Reach): Point {
  const boss = sc.bossAt ? sc.bossAt(0) : (sc.boss ?? { x: 50, y: 50, f: 0 });
  return rot(sc.party?.start?.[who] ?? restSpot(who, boss, reach), quarterTurns);
}

/** Where each other player stands once `results` are in, in arena units: their spot for the last
    step answered, and the `early` players of the step asked already at theirs. Empty when the
    scene does not draw the party. `reach` builds the rest formation (restSpot); `rockR` is a
    rock's radius, which the players who stand with you keep off. */
export function partyNow(
  sc: Scene,
  quarterTurns: number,
  results: readonly StepResult[],
  reach: Reach,
  rockR: number,
): Map<SlotName, Point> {
  const at = partyStart(sc, quarterTurns, reach);
  const move = (j: number, only?: readonly SlotName[]): void => {
    const st = sc.steps[j],
      party = st?.party ?? {};
    const r = results[j],
      stack = st && r ? withYouAt(st, { p: partyWent(r), z: r.z }, rocksAt(sc, j, quarterTurns), rockR) : null;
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
    draws the party. `youAt` is where the party went for step j of mechanic si: the correct spot
    on the player, or your answer in the run. `answeredAt` is when you answered it in the run
    (undefined while it is not answered yet, so the players wait); the player leaves it out. */
export function partyRoutes(
  f: Fight,
  youAt: (si: number, j: number) => YouAt | null,
  answeredAt?: (si: number, j: number) => number | undefined,
): Map<SlotName, Stop[]> {
  const routes = new Map<SlotName, Stop[]>(SLOT_NAMES.map((who) => [who, []]));
  // Where the players who stand with you go at step j of mechanic si. Packing them takes a while,
  // and it is the same for each of them, so each step's is worked out once.
  const stacks = new Map<string, Map<SlotName, Point> | null>();
  const stackAt = (seg: FightSeg, si: number, j: number): Map<SlotName, Point> | null => {
    const key = `${si}:${j}`;
    if (stacks.has(key)) return stacks.get(key) ?? null;
    const at = youAt(si, j);
    const stack = at && withYouAt(seg.scene.steps[j], at, rocksAt(seg.scene, j, seg.quarterTurns), f.rock);
    stacks.set(key, stack);
    return stack;
  };
  f.segs.forEach((seg, si) => {
    if (!seg.scene.party) return;
    // A mechanic on the split arena right after another one there: everyone is on a platform already.
    const onSplit = !!seg.scene.platforms && !!f.segs[si - 1]?.scene.platforms;
    for (const who of othersOf(seg.scene))
      routes.get(who)?.push(...segStops(seg, si, who, (j) => stackAt(seg, si, j), answeredAt, onSplit));
  });
  // A mechanic you do not play: nothing waits for your answer. Its index follows the segments, so
  // each mechanic keeps its own.
  f.crowd?.forEach((seg, i) => {
    for (const who of othersOf(seg.scene)) routes.get(who)?.push(...segStops(seg, f.segs.length + i, who, () => null));
  });
  for (const r of routes.values()) r.sort((a, b) => a.hitAt - b.hitAt);
  return routes;
}

/** One player's stops in one mechanic. A start spot of the mechanic is a stop of its own: they go
    there once the mechanic appears, not before, since the spot can tell what the mechanic is (the
    tanks' spots for the scythe). A player the segment lists in `partyPre` goes to it just after
    their last hit instead, as you go to `pre`. `onSplit` is a mechanic on the split arena right after another
    one there: they go on from where the last one left them (or its knockback threw them), so its
    start spot, Practice's guess at that place, is no stop. `stackAt(j)` is where the players who
    stand with you go at step j (withYouAt), or null. */
function segStops(
  seg: FightSeg,
  si: number,
  who: SlotName,
  stackAt: (j: number) => Map<SlotName, Point> | null,
  answeredAt?: (si: number, j: number) => number | undefined,
  onSplit = false,
): Stop[] {
  const start = onSplit ? undefined : seg.scene.party?.start?.[who];
  // A player who takes a tether (Scene.takeTethers) goes to it only once it shows: before then,
  // nobody can know where it runs. The segment gives that time (FightSeg.tethers).
  const takes = seg.tethers && seg.scene.takeTethers?.lines.some((l) => l.by === who) ? seg.tethers.from : undefined;
  const notBefore = (t: number): number => (takes != null ? Math.max(t, takes) : t);
  // On the split arena the rest formation is the gap between the platforms, so there they go
  // straight to their start, or straight on, and never rest.
  const out: Stop[] = start
    ? [
        {
          p: rot(start, seg.quarterTurns),
          hitAt: seg.from,
          showAt: notBefore(seg.from),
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
    const answered = answeredAt && !early ? (answeredAt(si, j) ?? Number.POSITIVE_INFINITY) : undefined;
    const click = answered != null ? notBefore(answered) : undefined;
    // The pre-position of the whole party, known in advance, when they go with you first.
    const pre = out.length === 0 && spot === "you" ? seg.pre : undefined;
    // A knockback throws them too, from the step's source or from their own (each tower its soakers).
    const knock = st.knock ? { knock: { from: rot(st.partyKnock?.[who] ?? st.knock.from, seg.quarterTurns), dist: st.knock.dist } } : {};
    out.push({
      p,
      hitAt: seg.due[j],
      showAt: notBefore(showOf(seg, j)),
      si,
      j,
      ...(pre ? { pre } : {}),
      ...(click != null ? { clickAt: click } : {}),
      ...(onSplit ? { straight: true } : {}),
      ...knock,
    });
  });
  return out;
}
