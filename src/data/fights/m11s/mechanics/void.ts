// Void Stardust: the puddles, then Comet (the spread) or Crushing Comet (the stack). And Orbital Omen.

import { addVec, angOf, DEG, dist, inArena, polar } from "../../../../geometry";
import { random, shuffle } from "../../../../lib/random";
import { assertEveryKey, byHealer } from "../../../../lib/slots";
import { markRole, partyOf } from "../../../../party";
import type { Boss, Lines, Overlay, PartySpot, PartySpots, Point, RectZone, RuleZone, Scene, SlotName, Step, StepResult, Zone } from "../../../../types";
import { crushingComet, fireAndFury, HITBOX, MELEE_R, ORBITAL_LANE, PUDDLE_R, SPREAD_R, spreadHit, VOID_PUDDLE } from "../attacks";
import { VOID_2_SPREAD_RULE, VOID_2_START_RULE } from "../rules";
import { COMET_FIXED, COMET_FIXED_LIST } from "../spots";
import { crossCircle, cutOut, far, nearestTo, rayArea, type Stretch, toEdge } from "./areas";
import { CENTER, OUTSIDE, SLOT_NAMES } from "./shared";
import { type JumpSet, WHERE } from "./weapons";

/** The first Void Stardust puddle: north of the boss, just outside his hitbox. */
export const FIRST_PUDDLE: Point = [50, 50 - OUTSIDE];
/* Void Stardust: each puddle goes just outside the previous one, one small step clockwise
   around the boss at c, in his max melee range. The next spot is judged from where the last
   puddle actually dropped. The stack after the third puddle takes the same next spot. */

function puddleAfter(c: Point = CENTER): (results: StepResult[]) => Zone {
  const rel = (p: Point): Point => [p[0] - c[0], p[1] - c[1]];
  return results => {
    const q: Point = results[results.length - 1].drop ?? [c[0], c[1] - OUTSIDE];
    const rq = Math.min(MELEE_R - 2.5, Math.max(8, Math.hypot(...rel(q))));
    const step = 2 * Math.asin(Math.min(1, (PUDDLE_R + 2.5) / (2 * rq))) / DEG, ia = (angOf(rel(q)) + step) * DEG;
    const ideal: Point = [c[0] + rq * Math.sin(ia), c[1] - rq * Math.cos(ia)];
    const fn = (p: Point): boolean => {
      const dq = dist(p, q), r = Math.hypot(...rel(p)), cw = (angOf(rel(p)) - angOf(rel(q)) + 360) % 360;
      return inArena(p) && dq >= PUDDLE_R && dq <= PUDDLE_R + 6 && r >= 6 && r <= MELEE_R && cw > 3 && cw < 110;
    };
    // Next to a wall the ideal spot can be off the arena. Then the shown spot is the nearest correct one.
    const label = fn(ideal) ? ideal : nearestTo(ideal, fn) ?? ideal;
    return {fn, label, show:[{c:label, r:4.5}]};
  };
}
/** The next puddle around the arena center, as in the first Void Stardust. */
export const nextPuddle = puddleAfter();

/** The first puddle: within 9 units of `start`, and in the boss's max melee range. */
function firstPuddle(start: Point, c: Point): Zone {
  const fn = (p: Point): boolean => inArena(p) && dist(p, start) <= 9 && dist(p, c) <= MELEE_R;
  const part = (deg: number): Stretch | null => {
    const x = crossCircle(c, deg, start, 9);
    if(!x) return null;
    const f: Stretch = [Math.max(0, x[0]), Math.min(x[1], MELEE_R, toEdge(c, deg))];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  const degs = Array.from({length:361}, (_x, d) => d);
  // Start from a ray that misses, so the area is drawn as one piece.
  const from = degs.find(d => !part(d)) ?? 0;
  return {fn, label:start, show:rayArea(c, degs.map(d => d + from), part)};
}

/* Comet, the spread that can end Void Stardust. Only the tanks and melee have fixed spots,
   at the intercardinals just outside the hitbox. Healers and ranged take any open spot.
   The spots go by the boss's facing f (degrees clockwise from north): MT front left, OT front
   right, M1 back left, M2 back right. In the first Void Stardust he counts as facing north, so
   that is MT NW, OT NE, M1 SW, M2 SE. In the second the spots turn with him (owner, 2026-11-25).
   Each puddle goes off VOID_PUDDLE.life (3) seconds after it drops (BossMod: Cometite, 3.0 s
   cast) and then it is gone. The last one goes off 2 seconds before Comet, so by the spread
   every puddle is gone: the spread does not check them, and the map fades them (puddlesOff). */
const FIXED_SPREAD: {l: string; r: "T" | "D"; off: Point; dir: string}[] = [
  {l:"MT", r:"T", off:[-15, -15], dir:COMET_FIXED.MT}, {l:"OT", r:"T", off:[15, -15], dir:COMET_FIXED.OT},
  {l:"M1", r:"D", off:[-15, 15], dir:COMET_FIXED.M1}, {l:"M2", r:"D", off:[15, 15], dir:COMET_FIXED.M2}];
/** How far from a fixed Comet spot a click still counts: the app's choice. */
const COMET_SPOT_REACH = 6;
/** The offset o, turned f degrees clockwise. */
const turned = (o: Point, f: number): Point => {
  const a = f * DEG;
  return [o[0] * Math.cos(a) - o[1] * Math.sin(a), o[0] * Math.sin(a) + o[1] * Math.cos(a)];
};
/** p, moved onto the arena edge if it is past it. A turned spread spot can reach past the wall
    by a fraction of a unit; it stays on the edge, since nobody stands past the wall. */
const onArena = (p: Point): Point => [Math.min(100, Math.max(0, p[0])), Math.min(100, Math.max(0, p[1]))];
/** The tank and melee spread spots around a boss at c, facing f. */
const fixedAround = (c: Point, f = 0): Array<{l: string; r: "T" | "D"; p: Point; dir: string}> => FIXED_SPREAD.map(m => ({...m, p:onArena(addVec(c, turned(m.off, f)))}));
/** The tank and melee marks on their spread spots around a boss at c, facing f. */
export const spreadMarks = (c: Point = CENTER, f = 0): Overlay[] => fixedAround(c, f).map((m): Overlay => ({t:"mark", x:m.p[0], y:m.p[1], l:m.l, r:m.r}));
export const FIXED_SPREAD_MARKS = spreadMarks();
/** The open ground in front of, right of, behind and left of a boss at c facing f, between the fixed spots. */
const gapsAround = (c: Point, f = 0): Point[] => ([[0, -33], [33, 0], [0, 33], [-33, 0]] as Point[]).map(o => addVec(c, turned(o, f)));

/* The healers and ranged spread anywhere open: out of the hitbox and not on a tank or melee
   spot. A spread is 6 yalms (15 units), so a spot closer than that to a tank or
   melee spot hits them. The map draws the open ground as four slices, one for each side of the
   boss (front, right, back and left, between the fixed spots), out to the arena edge. The shown
   spot, where the moving marker runs, is H1's gap on his left or H2's on his right: west and
   east when he faces north. */
/** True when p is open ground for Comet's spread around a boss at c facing f: out of his hitbox
    and a spread away from every tank and melee spot. */
const cometOpen = (c: Point, f: number): (p: Point) => boolean => {
  const fixed = fixedAround(c, f);
  return p => inArena(p) && far(p, c, HITBOX + 2.5) && fixed.every(m => far(p, m.p, SPREAD_R));
};
/** An open spot near t: the first one on rings going out from it, half a unit apart. Quicker than
    nearestTo, for the other players' spots, which need no exact nearest. */
function nearOpen(t: Point, fn: (p: Point) => boolean): Point | null {
  for (let r = 0.5; r <= 60; r += 0.5)
    for (let a = 0; a < 360; a += 10) { const p = polar(a, r, t); if (fn(p)) return p; }
  return null;
}
/** Where the other players spread for Comet: the tanks and melee on their fixed spots, each
    healer in their own gap, R1 in the gap in front of him and R2 in the gap behind him (owner,
    2026-11-27). */
/** The other healer, for a healer's answer. A melee's answer needs its own value here before its
    role is ready (bySlot makes that a type error). */
export const otherHealer = (s: SlotName): SlotName => byHealer<SlotName>(s, {H1:"H2", H2:"H1"});

function cometParty(s: SlotName, c: Point, f: number): PartySpots {
  const spots: PartySpots = {...openSpots(c, f)};
  delete spots[s];
  for (const m of fixedAround(c, f)) if (m.l !== s) spots[m.l as SlotName] = m.p;
  return spots;
}
/** The players who spread to the open gaps, in the order they pick one. */
const OPEN_SLOTS = ["H1", "H2", "R1", "R2"] as const;
/** The Comet spots of the healers and ranged around a boss at c facing f: each in their first open
    gap that nobody before them took (H1, H2, R1, then R2), or the open spot nearest it. Next to a
    wall a gap can be off the arena, so two players could fall back to one gap: each takes a spot
    of their own, and a player's drill shows the same spot the others see them on. A gap next to a
    wall takes a search, so each pattern is found once. */
function openSpots(c: Point, f: number): Record<"H1" | "H2" | "R1" | "R2", Point> {
  const key = [c[0], c[1], f].join(), known = OPEN_SPOTS.get(key);
  if (known) return known;
  const open = cometOpen(c, f), gaps = gapsAround(c, f), spots: Partial<Record<"H1" | "H2" | "R1" | "R2", Point>> = {};
  // A mark a little in from the wall, so all of it shows: the app's choice.
  const free = (p: Point): boolean => open(p) && Math.min(p[0], p[1], 100 - p[0], 100 - p[1]) >= MARK_APART / 2 && Object.values(spots).every(q => !q || dist(p, q) >= MARK_APART);
  for (const x of OPEN_SLOTS) {
    const pref = OPEN_GAPS[x].map(i => gaps[i]);
    spots[x] = pref.find(free) ?? nearOpen(pref[0], free) ?? pref[0];
  }
  assertEveryKey(OPEN_SLOTS, spots);
  OPEN_SPOTS.set(key, spots);
  return spots;
}
const OPEN_SPOTS = new Map<string, Record<"H1" | "H2" | "R1" | "R2", Point>>();

/** How far apart two players' Comet spots are at least, so both marks show: a mark is 4.8 units
    across. The app's choice. */
const MARK_APART = 5;
/** The gaps each healer and ranged prefers for Comet, first choice first: H1 the one on his left,
    H2 on his right, R1 the one in front of him, R2 behind him (owner, 2026-11-27). */
const OPEN_GAPS = {H1:[3, 1, 0, 2], H2:[1, 3, 0, 2], R1:[0, 2, 3, 1], R2:[2, 0, 1, 3]} as const;
/** Your slot as one who spreads in the gaps for Comet: a healer or a ranged. */
const openSpotter = (s: SlotName): "H1" | "H2" | "R1" | "R2" => {
  if (s !== "H1" && s !== "H2" && s !== "R1" && s !== "R2") throw new Error(`${s} has a fixed Comet spot`);
  return s;
};

export function cometSpread(s: SlotName, c: Point = CENTER, f = 0): (results: StepResult[]) => RuleZone {
  const fixed = fixedAround(c, f);
  const fn = cometOpen(c, f);
  const holes = fixed.map(m => ({q:m.p, r:SPREAD_R}));
  const part = (deg: number): Stretch | null => cutOut([[HITBOX + 2.5, toEdge(c, deg)]], c, deg, holes)[0] ?? null;
  const slices = [0, 90, 180, 270].flatMap(a => rayArea(c, Array.from({length:91}, (_x, i) => f + a - 45 + i), part));
  // Your shown spot: the one the others see you on (openSpots).
  const label = openSpots(c, f)[openSpotter(s)];
  const zone: RuleZone = {fn, label, show:slices};
  return () => zone;
}

/** Fire and Fury: the boss, facing north, cleaves his front and back. */
export const FIRE_AND_FURY: Overlay[] = fireAndFury([50, 50], 0);

/* Orbital Omen, simplified to 4 lanes each way. Each set fires one north lane and one east lane,
   and each lane fires once. The #2 lines always cross in one of the four middle squares, at a
   corner of the boss's hitbox (the owner; Hector's video shows it). The other sets come in any order. */
export function buildOrbital(): {overlays: Overlay[]; steps: Step[]} {
  // V[i] is the column (0-3) the #(i+1) north portal fires down. H[i] is the row the #(i+1) east portal fires across.
  const order = (): number[] => { const n = shuffle([1, 2])[0], rest = shuffle([0, 1, 2, 3].filter(x => x !== n)); return [rest[0], n, rest[1], rest[2]]; };
  const V = order(), H = order();
  // Four lanes each way span the arena, so a lane is a quarter of it (BossMod OrbitalOmenRect).
  const W = ORBITAL_LANE;
  const lane = (n: number, vert: boolean): RectZone => vert ? {rect:[n * W, 0, (n + 1) * W, 100]} : {rect:[0, n * W, 100, (n + 1) * W]};
  const inV = (p: Point, n: number): boolean => p[0] >= n * W && p[0] <= (n + 1) * W;
  const inH = (p: Point, n: number): boolean => p[1] >= n * W && p[1] <= (n + 1) * W;
  /* Hector's dodge: stay in the four middle squares against the boss hitbox and cross it
     to whichever middle square the next lines miss. */
  const mid = (p: Point): boolean => p[0] >= W && p[0] <= 3 * W && p[1] >= W && p[1] <= 3 * W;
  const side = (p: Point): boolean => Math.abs(p[0] - 50) > Math.abs(p[1] - 50);
  const misses = (p: Point, sets: number[]): boolean => sets.every(i => !inV(p, V[i]) && !inH(p, H[i]));
  const cellRect = (c: number, r: number): RectZone => ({rect:[c * W, r * W, (c + 1) * W, (r + 1) * W]});
  const spot = (c: number, r: number): Point => [c === 1 ? 38 : 62, r === 1 ? 44 : 56];
  const c2 = V[1], r2 = H[1];
  /** The middle squares that the lines of these sets miss. */
  const safeSquares = (sets: number[]): RectZone[] =>
    [1, 2].flatMap(c => [1, 2].filter(r => sets.every(i => V[i] !== c && H[i] !== r)).map(r => cellRect(c, r)));
  const overlays: Overlay[] = [];
  V.forEach((n, i) => { overlays.push({t:"guide", x:n * W + W / 2, y:0, x2:n * W + W / 2, y2:100}, {t:"portal", x:n * W + W / 2, y:2.6, vert:true, n:i + 1}); });
  H.forEach((n, i) => { overlays.push({t:"guide", x:0, y:n * W + W / 2, x2:100, y2:n * W + W / 2}, {t:"portal", x:97.4, y:n * W + W / 2, vert:false, n:i + 1}); });
  const lanes = (sets: number[]): Overlay[] =>
    sets.flatMap((i): Overlay[] => [{t:"lane", rect:lane(V[i], true).rect}, {t:"lane", rect:lane(H[i], false).rect}]);
  // The last spot: back where the #2 lines crossed. The #3 and #4 lines both miss it.
  const last: Zone = {fn:p => mid(p) && misses(p, [2, 3]), label:spot(c2, r2), show:safeSquares([2, 3])};
  return {
    overlays,
    steps:[
      {q:"Before the #1 lines and Fire and Fury: where do you stand?",
        z:{fn:p => mid(p) && side(p) && misses(p, [0]), label:spot(c2, r2), show:safeSquares([0])},
        a:["At his side, in max melee.", "Pick a middle square the #1 lines miss.", "Best start: the square where the #2 lines cross."],
        reveal:[...FIRE_AND_FURY, ...lanes([0])]},
      {q:"The #1 lines and Fire and Fury went off. The #2 lines are next. Where do you go?",
        z:{fn:p => mid(p) && misses(p, [1]), label:spot(3 - c2, 3 - r2), show:safeSquares([1])},
        a:["Cross under the boss to the opposite middle square.", "The #2 lines miss it."],
        reveal:lanes([1])},
      {q:"The #2 lines went off. Where do you go now?", z:last,
        a:["Cross back to where the #2 lines crossed.", "The #3 and #4 lines miss it, so stay there."],
        reveal:lanes([2])},
      {q:"The #3 lines went off. The #4 lines are next. Where now?", z:last,
        a:["Stay there.", "The #4 lines miss it too."],
        reveal:lanes([3])}
    ]
  };
}

/* Void Stardust: three puddles, then the spread (Comet) or the stack (Crushing Comet). Every
   puddle and the stack go around the boss in his max melee range. The stack takes the next
   spot clockwise, where a fourth puddle would go, so it is clear of the third puddle. `c` is
   where the boss stands, `start` is the first puddle spot with its answer, and `f` is his
   facing, which turns the spread spots. `spreadMore` adds lines to the spread answer. */
const NORTH_START = {p:FIRST_PUDDLE, a:["North of the boss, in max melee."]};
function voidSteps(s: SlotName, spread: boolean, c: Point = CENTER, start = NORTH_START, f = 0, spreadMore: Lines = []): Step[] {
  const next = puddleAfter(c);
  const fixed = fixedAround(c, f), tankMeleeSpreads = fixed.map(m => spreadHit(m.p)), mine = fixed.find(m => m.l === s);
  // The whole party drops its puddles together and stacks together (the owner, 2026-11-27).
  const withYou = Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map((x): [SlotName, PartySpot] => [x, "you"]));
  return [
    // Until the first puddle drops, a puddle-sized circle is on every player (BossMod VoidStardustBait).
    {q:"Where do you drop the first puddle?", z:firstPuddle(start.p, c), a:start.a, drop:VOID_PUDDLE, bait:VOID_PUDDLE.r, party:withYou},
    {q:"Second puddle?", zf:next, a:["Just outside your first puddle, one small step clockwise.", "Stay in max melee."], drop:VOID_PUDDLE, party:withYou},
    {q:"Third puddle?", zf:next, a:["Just outside the second puddle, clockwise again.", "Stay in max melee."], drop:VOID_PUDDLE, party:withYou},
    spread && mine ? fixedCometStep(s, mine, c, f, spreadMore)
    : spread
      ? {q:"Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
          zf:cometSpread(s, c, f), puddlesOff:true,
          // The tanks and melee go to their fixed spots as soon as Comet is asked: those spots
          // give nothing away. The others spread once you have.
          party:cometParty(s, c, f), early:["MT", "OT", "M1", "M2"],
          // Comet's spread circles: yours, and the tanks' and melee's on their fixed spots, which must miss you.
          revealAt:p => [spreadHit(p), ...tankMeleeSpreads], hits:tankMeleeSpreads,
          a:["Any open spot. Healers and ranged have no fixed spread spot.", "Keep away from the tank and melee spots.", ...spreadMore]}
      : {q:"Puddles done. Where does the party stack?", zf:next, revealAt:p => [crushingComet(p)], party:withYou,
          a:["Stack one more step clockwise, just past the third puddle.", "Stay in max melee."]}];
}

/** Comet for a tank or a melee: your fixed spot (MT NW, OT NE, M1 SW, M2 SE, turned with the boss),
    with the others on theirs. Every other player's spread must miss you. */
function fixedCometStep(s: SlotName, mine: {p: Point; dir: string}, c: Point, f: number, spreadMore: Lines): Step {
  const party = cometParty(s, c, f);
  const spots = Object.values(party).flatMap(p => p === undefined || p === "you" ? [] : [p]), others = spots.map(spreadHit);
  // Near your spot, on the arena, and a spread away from every other player.
  const holes = spots.map(q => ({q, r:SPREAD_R}));
  const fn = (p: Point): boolean => dist(p, mine.p) <= COMET_SPOT_REACH && inArena(p) && holes.every(h => far(p, h.q, h.r));
  const part = (deg: number): Stretch | null => {
    const reach = Math.min(COMET_SPOT_REACH, toEdge(mine.p, deg));
    return reach > 0.3 ? cutOut([[0, reach]], mine.p, deg, holes)[0] ?? null : null;
  };
  return {q:"Puddles done. Comet: every player spreads. Tanks and melee go to fixed spots. Where do you go?",
    z:{fn, label:mine.p, show:rayArea(mine.p, Array.from({length:361}, (_x, d) => d), part)}, puddlesOff:true, party, early:(["MT", "OT", "M1", "M2"] as const).filter(x => x !== s),
    revealAt:p => [spreadHit(p), ...others], hits:others,
    a:[`Your fixed spot: ${f ? "relative " : ""}${mine.dir}, in max melee.`, "Tanks and melee have fixed spread spots.", ...spreadMore]};
}

/** Who has Crushing Comet's stack marker: one of the two healers, at random (cactbot's
    stackMarkerOn; the owner: always a healer). */
export const randomStackHealer = (s: SlotName): SlotName => {
  const yours = random() < 0.5;
  if (partyOf(s).role === "Healer") return yours ? s : otherHealer(s);
  return yours ? "H1" : "H2";
};

/** Crushing Comet's stack marker on the healer `on`, from the stack step (`at`) until the party
    stacks. The party drops its puddles together, so the healer stands with you. */
function cometMark(s: SlotName, on: SlotName, at: number): Scene["headMark"] {
  return {on:{t:"mark", x:50, y:50, l:on, r:"H"}, you:on === s, n:1, at, follow:true};
}

/** Comet's spread marker on you, from the spread step (`at`) until you spread. It shows on your
    last spot (cactbot's head marker 008B: a spread marker on every player). */
function spreadMarker(s: SlotName, at: number): Scene["headMark"] {
  return {on:{t:"mark", x:50, y:50, l:s, r:markRole(partyOf(s).role)}, you:true, at, follow:true, marker:"spread", all:true};
}

/* The first Void Stardust runs straight into the second weapon set: the weapons are already
   out, so the party finds the first one early, to know how far the run is after the stack or
   spread. Then the scene goes on through all three weapons of this second set, so one drill
   covers the whole stretch. */
export function voidIntoWeapons(s: SlotName, spread: boolean, A: JumpSet, stackOn: SlotName = s): Scene {
  const first = A.W[0], where = WHERE[Math.round(first.a / 45) % 8];
  const steps: Step[] = [
    // Look ahead: you spot the first weapon now, so you know where to run when the puddles are
    // done, but you go to A for the first puddle, not to the weapon.
    {q:"Look Ahead: which weapon goes first after Void Stardust? Click it.", z:{c:first.p, r:9}, lookAhead:true,
      a:["The " + first.type + ", " + where + ": its flat side is square to the boss.",
        "If it is far: use Sprint, a movement ability or Expedient."]},
    ...voidSteps(s, spread),
    // The weapons start here, and the puddles are gone.
    {...A.steps[0], clearDrops:true, q:"The " + (spread ? "spread" : "stack") + " went off. The boss goes to the first weapon. Click where you go.",
      a:[...A.steps[0].a, "Too far? Use Sprint or a movement ability.", "A scholar can use Expedient for the party."]}];
  steps.push(...A.steps.slice(1));
  return {
    setup:["The second set of weapons is out. Each one faces where he will jump from.",
      "Void Stardust: three puddles drop under every player, one after another.",
      spread ? "After the third: a spread marker on every player (Comet)." : "After the third: a Party Stack on a healer (Crushing Comet).",
      "The boss goes to the first weapon.",
      "Then clockwise to the other two."],
    ordered:true,
    overlays:A.overlays.map(o => ({...o, spawn:undefined})),   // no fading: these steps are not one per weapon
    // The boss stays in the middle for the pick, the puddles and the stack or spread (5 steps).
    // Then his cast starts and he faces the first weapon, as the fight shows from 1:26.7.
    bossAt:n => n === 5 ? {...A.states[0], f:first.a} : A.states[Math.max(0, Math.min(n - 5, A.states.length - 1))],
    headMark:spread ? spreadMarker(s, 4) : cometMark(s, stackOn, 4),
    steps, party:{slot:s},
    rule:["Look Ahead: find the first weapon before the puddles.", "Its flat side is square to the boss.",
      "Puddles: start north. Each one just outside the last, clockwise, in max melee.",
      spread ? `Comet spread fixed spots: ${COMET_FIXED_LIST}.` : "Stack one more step clockwise, just past the third puddle.",
      "If the first weapon is far: use Expedient, Sprint or a movement ability.",
      "Then the other two weapons, clockwise. Use the normal rule for each."]};
}

/* The second Void Stardust: the same puddles, ending the other way from the first one. The boss
   stays on the third weapon of the second set: he does not jump to the middle until Dance of
   Domination (cactbot's "--middle--"). The first puddle drops 2.3 seconds after the third weapon,
   so the group stands at his butt, directly behind him, and drops it there. The puddles then go
   clockwise around him. A spread uses the same tank and melee spots as the first time, turned
   with him: his front is relative north (owner, 2026-11-25). */
/** The spot directly behind the boss, at his butt, just outside his hitbox. */
export function behind(boss: Boss): Point {
  const f = (boss.f ?? 0) * DEG;
  return [boss.x - OUTSIDE * Math.sin(f), boss.y + OUTSIDE * Math.cos(f)];
}
export function voidAgain(s: SlotName, spread: boolean, boss: Boss, stackOn: SlotName = s): Scene {
  const c: Point = [boss.x, boss.y], butt = behind(boss);
  return {
    setup:["Void Stardust (Second Time). The boss stays on the third weapon.",
      "The party stands directly behind the boss.",
      "Drop the first puddle there. Then two more.",
      spread ? "Then a spread (Comet)." : "Then a Party Stack on a healer (Crushing Comet).",
      "It is always the opposite of the first."],
    ordered:true,
    boss, overlays:[], steps:voidSteps(s, spread, c, {p:butt, a:["Directly behind the boss, in max melee."]}, boss.f ?? 0, VOID_2_SPREAD_RULE),
    headMark:spread ? spreadMarker(s, 3) : cometMark(s, stackOn, 3), party:{slot:s},
    rule:[...VOID_2_START_RULE,
      "Each one just outside the last, clockwise around him.",
      ...(spread ? VOID_2_SPREAD_RULE : ["Stack one more step clockwise, just past the third puddle."]),
      "The second Void Stardust is always the opposite of the first."]};
}
