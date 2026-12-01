// Meteorain: the rocks, the Fatality tethers and the line stacks. And Great Wall of Fire.

import { addVec, angOf, attackHits, DEG, dist, inArena, polar, unit } from "../../../../geometry";
import { stackedAt } from "../../../../lib/partyRoute";
import { shuffle } from "../../../../lib/random";
import { restSpot } from "../../../../lib/rest";
import { assertEveryKey, byHealer } from "../../../../lib/slots";
import { otherLightParty, partyOf } from "../../../../party";
import type { Overlay, PartySpot, Point, Scene, SlotName, Zone } from "../../../../types";
import { behindRock, HITBOX, lineStack, MELEE_R, meteorHit, REACH, ROCK_BLAST, ROCK_GAP, rockExplosion, rockShadow, shockwave, WALL_SECOND_FACING, WALL_SPOTS, wallOfFire, wallTrail } from "../attacks";
import { LINE_STACK_RULE, MELEE_METEOR_RULE, METEOR_ORDER_RULE, RANGED_METEOR_RULE } from "../rules";
import { bossmod } from "../sources";
import { asLine, METEOR_DROP } from "../spots";
import { crossCircle, cutOut, rayArea, type Stretch } from "./areas";
import { ECL_PORTAL, type Wall } from "./ecliptic";
import { BOSS, byTank, CENTER, otherTank, partyBy } from "./shared";

/* Meteorain: where each meteor lands, as a rock. The spots are the app's choice, on the intercard
   lines, at the distances measured in Hector's guide video (https://youtu.be/w1uuwzhyf5A, 9:02 to
   12:04) and close to wtfdig's picture of the second set: the rocks near the boss are in his max
   melee, not under him (the owner, November 25). The SW row runs out along one line, so the
   three rocks there block Triple Tyrannhilation together. */
export const METEOR_ROCKS = {
  /** M1's, the first set. */
  ne: polar(45, 20),
  /** M2's, the first set: the start of the SW row. */
  sw: polar(225, 15.5),
  /** The best spot for H1's, the second set. Any spot NW in max melee is correct. */
  nw: polar(315, 20),
  /** H2's, the second set: farther out on the SW row. */
  sw2: [26, 74] as Point,
  /** R1's, the third set: the end of the SW row. */
  sw3: [10, 90] as Point,
  /** R2's, the third set. */
  ne2: polar(45, 18),
} as const;
/** How far from the boss the party stacks behind a rock to break it. The app's choice, from the video. */
export const BEHIND_ROCK = 30;
/** A rock on the arena. */
export const rock = ([x, y]: Point): Overlay => ({t:"rock", x, y});
/** Where you hide from Triple Tyrannhilation: in the shadow of the last rock of the SW row. Each
    Shockwave breaks the nearest rock, so only the last one still blocks the third. */
export const TRIPLE_HIDE: Zone = {
  fn:p => inArena(p) && behindRock(CENTER, METEOR_ROCKS.sw3, p),
  label:[5, 96],
  show:[{poly:rockShadow(CENTER, METEOR_ROCKS.sw3)}]};
/** The SW row's rocks, nearest the boss first: the order the Shockwaves break them. */
const SW_ROW = [METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3] as const;
/** Shockwave n (from 1): it hits all but the shadow of the nearest rock still standing, then
    cracks that rock: it blocks no more hits. A rock cracked by the Shockwave before is gone, and so
    is the NE rock, which the fourth Line Stack broke and which exploded. */
export const tripleHit = (n: number): Overlay[] => [shockwave(CENTER, SW_ROW[n - 1]), {t:"rock", x:METEOR_ROCKS.ne2[0], y:METEOR_ROCKS.ne2[1], state:"gone"},
  ...SW_ROW.slice(0, n).map(([x, y], i): Overlay => ({t:"rock", x, y, state:i === n - 1 ? "broken" : "gone"}))];
/* Two rocks closer than ROCK_GAP explode. The melee drop the first set close to METEOR_ROCKS.ne
   (M1) and METEOR_ROCKS.sw (M2), within these radii; the healers' areas keep ROCK_GAP from every
   spot a melee may have dropped on (the owner, 2026-11-28). The radii are the app's choice. */
const M1_METEOR_R = 5, M2_METEOR_R = 2.5;
/** How far from the SW row's end R1 drops the third set (R1_METEOR). The app's choice. */
const R1_METEOR_R = 5;
/** True when a meteor dropped at p lands far enough from R1's rock at the SW row's end, wherever
    R1 dropped it (the owner, 2026-11-29: the ranged keep ROCK_GAP from the healers too). */
const clearOfRowEnd = (p: Point): boolean => dist(p, METEOR_ROCKS.sw3) >= ROCK_GAP + R1_METEOR_R;
/** True when a meteor dropped at p lands far enough from M2's SW rock, wherever M2 dropped it. */
const clearOfSwRock = (p: Point): boolean => dist(p, METEOR_ROCKS.sw) >= ROCK_GAP + M2_METEOR_R;
/** True when a meteor dropped at p lands far enough from M1's NE rock, wherever M1 dropped it. */
const clearOfNeRock = (p: Point): boolean => dist(p, METEOR_ROCKS.ne) >= ROCK_GAP + M1_METEOR_R;
/** The two melee rocks as holes, for the pictures of the healers' areas. */
const MELEE_ROCK_HOLES = [{q:METEOR_ROCKS.sw, r:ROCK_GAP + M2_METEOR_R}, {q:METEOR_ROCKS.ne, r:ROCK_GAP + M1_METEOR_R}];
/** H1's meteor: anywhere NW of the boss in his max melee, from 290 to 345 degrees, a ROCK_GAP
    from both melee rocks. The ends near west and near north lose the part too close to them. */
export const H1_METEOR: Zone = {
  fn:p => { const r = dist(p, CENTER), a = angOf([p[0] - 50, p[1] - 50]); return r >= HITBOX && r <= MELEE_R && a >= 290 && a <= 345 && clearOfSwRock(p) && clearOfNeRock(p); },
  label:METEOR_ROCKS.nw,
  show:rayArea(CENTER, Array.from({length:56}, (_x, i) => 290 + i), deg => cutOut([[HITBOX, MELEE_R]], CENTER, deg, MELEE_ROCK_HOLES)[0] ?? null)};
/** The size of H2's drop spot around METEOR_ROCKS.sw2. The app's choice. */
const H2_METEOR_R = 8;
/** H2's meteor: SW, around METEOR_ROCKS.sw2, but never too close to M2's SW rock. Its picture is
    the circle with the part too close to the rock cut off along the gap. */
export const H2_METEOR: Zone = {
  fn:p => dist(p, METEOR_ROCKS.sw2) <= H2_METEOR_R && clearOfSwRock(p) && clearOfRowEnd(p),
  label:METEOR_ROCKS.sw2,
  // The circle, with the parts too close to M2's rock and to R1's cut off along each gap.
  show:[{poly:Array.from({length:36}, (_, i): Point => {
    const q = polar(i * 10, H2_METEOR_R, METEOR_ROCKS.sw2), push = (c: Point, r: number): Point => addVec(c, unit([q[0] - c[0], q[1] - c[1]]), r);
    return !clearOfSwRock(q) ? push(METEOR_ROCKS.sw, ROCK_GAP + M2_METEOR_R) : !clearOfRowEnd(q) ? push(METEOR_ROCKS.sw3, ROCK_GAP + R1_METEOR_R) : q;
  })}]};
/** Foregone Fatality's tethers: two portals on random cardinals, each tethered to one of the two
    newest rocks. The MT picks up the tether to the northern rock and the OT the southern one
    (Hector's guide video, 9:51 to 11:40). Each tank stands TANK_ALONG of the way from the portal
    to the rock: the app's choice, clear of the rocks and of the party. When the tether runs past
    the boss, that spot can be inside his hitbox, where the tank would take a meteor marker from the
    players who bait under him; then the tank stands closer to the portal, out of the hitbox. The hits do not cleave, so the tanks' spots do not matter to the party. */
const TANK_ALONG = 0.7;
/** How far outside the boss's hitbox a tank on a tether stands at least: the app's choice. */
const TANK_CLEAR = 2.5;
/** The two tanks, who each pick up a tether. */
const TANKS = ["MT", "OT"] as const;
export function fatality(north: Point, south: Point): {overlays: Overlay[]; tanks: Record<"MT" | "OT", Point>; lines: Record<"MT" | "OT", {portal: Point; rock: Point}>} {
  const [a, b] = shuffle<Wall>(["north", "east", "south", "west"]);
  const tanks: Partial<Record<"MT" | "OT", Point>> = {}, lines: Partial<Record<"MT" | "OT", {portal: Point; rock: Point}>> = {};
  const overlays = ([[a, north, "MT"], [b, south, "OT"]] as const).flatMap(([w, rockAt, l]): Overlay[] => {
    const p = ECL_PORTAL[w], along = (k: number): Point => addVec(p, [rockAt[0] - p[0], rockAt[1] - p[1]], k);
    let k = TANK_ALONG;
    while (dist(along(k), CENTER) < HITBOX + TANK_CLEAR) k -= 0.05;
    const tank = along(k);
    tanks[l] = tank;
    lines[l] = {portal:p, rock:rockAt};
    return [{t:"portal", x:p[0], y:p[1], vert:w === "north" || w === "south"}, {t:"tether", x:p[0], y:p[1], x2:tank[0], y2:tank[1], fixed:true}];
  });
  assertEveryKey(TANKS, tanks);
  assertEveryKey(TANKS, lines);
  return {overlays, tanks, lines};
}
/** The tanks in front of the party for the first Line Stack, under the boss, so they are the
    first hit and clear of the party behind them (wtfdig puts them inside his hitbox). The spots
    are the app's choice. */
export const FIRST_STACK_TANKS: Record<"MT" | "OT", Point> = {MT:polar(300, 9), OT:polar(330, 9)};
/** Where the melee and ranged stand in the second set's Line Stack, behind the NE rock (wtfdig;
    Hector's video, 10:41: "everyone else is going to take the line stack in the northeast"). */
export const NE_STACK_AT = (x: SlotName): Point => stackedAt(x, stackBehind(45));
/** The meteor markers on two DPS of the party, `a` and `b`, while the first step is asked: they
    go when the meteors land. `at` is where `a` drops theirs. */
export const meteorBaiters = (a: SlotName, b: SlotName, [x, y]: Point): Scene["headMark"] =>
  ({on:{t:"mark", x, y, l:a, r:"D"}, also:[b], you:false, marker:"meteor"});
/** The two healers' meteors, for the one who is not you. */
export const otherHealerRock = (s: SlotName): Point => byHealer(s, {H1:METEOR_ROCKS.sw2, H2:METEOR_ROCKS.nw});
/** Where the party stands for a Line Stack behind the rock at angle `deg`, and the line through it. */
export const stackBehind = (deg: number): Point => polar(deg, BEHIND_ROCK);
export const lineThrough = (deg: number): Overlay => lineStack(CENTER, stackBehind(deg));

/** A meteor dropped in max melee (the melee's, and R2's): within `rad` of its rock spot, and in
    max melee. Its picture is that circle, cut to max melee. */
function meleeMeteor(rock: Point, rad: number): Zone {
  const inMelee = (p: Point): boolean => dist(p, CENTER) >= HITBOX && dist(p, CENTER) <= MELEE_R;
  const deg = angOf([rock[0] - 50, rock[1] - 50]), half = Math.ceil(Math.asin(rad / dist(rock, CENTER)) / DEG);
  const part = (d: number): Stretch | null => {
    const x = crossCircle(CENTER, d, rock, rad);
    if (!x) return null;
    const f: Stretch = [Math.max(x[0], HITBOX), Math.min(x[1], MELEE_R)];
    return f[1] - f[0] > 0.3 ? f : null;
  };
  return {fn:p => dist(p, rock) <= rad && inMelee(p), label:rock, show:rayArea(CENTER, Array.from({length:2 * half + 1}, (_x, i) => deg - half + i), part)};
}
/** M1's meteor: NE of the boss in his max melee (wtfdig), at METEOR_ROCKS.ne. */
const M1_METEOR = meleeMeteor(METEOR_ROCKS.ne, M1_METEOR_R);
/** M2's meteor: SW, next to his hitbox, at METEOR_ROCKS.sw: the start of the SW row. */
const M2_METEOR = meleeMeteor(METEOR_ROCKS.sw, M2_METEOR_R);
/** How far from the boss's middle the melee bait the first meteors: closer than the tanks in
    front of him (FIRST_STACK_TANKS, 9 units), so the markers go to the melee. The app's choice. */
const MELEE_BAIT_R = 7;
/** Where the party waits for the first Line Stack, NW behind the tanks, while the melee bait. */
const FIRST_STACK: Point = polar(315, MELEE_R);

/* Meteorain's first set, for a melee: you bait a meteor under the boss, then drop it NE (M1) or
   SW (M2) in max melee, as the first Line Stack goes off NW through the rest of the party (wtfdig:
   "Melees close to bait meteors, then go NE/SW"). */
export function meleeFirstMeteor(s: SlotName): Scene {
  const ne = partyOf(s).lp === 1, other = otherLightParty(s), otherRock = ne ? METEOR_ROCKS.sw : METEOR_ROCKS.ne;
  const party = (x: SlotName, with_: PartySpot): PartySpot => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === other ? with_ : stackedAt(x, FIRST_STACK);
  return {setup:["The melee bait the first two meteors.", "The markers go on the two players closest to the boss.", "The first Line Stack goes off NW, behind the tanks."], ordered:true,
    // The tanks go in front once you answer: their spot is a tank's answer.
    boss:BOSS, overlays:[], party:{slot:s},
    // Both melee carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 1--").
    headMark:{on:{t:"mark", x:50, y:50, l:s, r:"D"}, also:[other], you:true, at:1, follow:true, marker:"meteor"},
    steps:[
      {q:"The melee bait the first meteors. Where do you go?", z:{c:CENTER, r:MELEE_BAIT_R},
        a:["Under the boss.", "Be one of the two closest players, so the marker goes to you."], party:partyBy(s, x => party(x, "you"))},
      {q:"You have a meteor marker. Where do you drop it?", z:ne ? M1_METEOR : M2_METEOR,
        a:ne ? [asLine(METEOR_DROP.M1)] : [asLine(METEOR_DROP.M2), "It starts the SW row of rocks."],
        party:partyBy(s, x => party(x, otherRock)),
        revealAt:p => [meteorHit(p), rock(p)],
        // The first Line Stack goes NW through the party as the meteors land.
        reveal:[lineThrough(315), meteorHit(otherRock), rock(otherRock)], hits:[lineThrough(315), meteorHit(otherRock)]}],
    rule:[...METEOR_ORDER_RULE, ...MELEE_METEOR_RULE]};
}

/* Meteorain's second set, for a melee or a ranged: the healers bait and drop theirs, and you stack
   behind the NE rock with the others, so the Line Stack breaks it (wtfdig: "Stand in NE line stack
   behind meteor"). */
export function secondLineStack(s: SlotName): Scene {
  const tethers = fatality(METEOR_ROCKS.ne, METEOR_ROCKS.sw), healerRock = {H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2} as const;
  return {setup:["Healers bait the second set of meteors.", "Two rocks are already down in max melee: one NE and one SW.", "Everyone else takes the Line Stack NE."],
    boss:BOSS, overlays:[rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
    // The melee are still by the rocks they dropped, and the healers go in for the markers.
    party:{slot:s, start:Object.fromEntries(Object.entries({...FIRST_STACK_TANKS, M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw,
      H1:stackedAt("H1", CENTER), H2:stackedAt("H2", CENTER)}).filter(([x]) => x !== s))},
    // Both healers carry their meteor markers until they drop them.
    headMark:{on:{t:"mark", x:METEOR_ROCKS.nw[0], y:METEOR_ROCKS.nw[1], l:"H1", r:"H"}, also:["H2"], you:false, marker:"meteor"},
    steps:[{q:"Healers bait the second meteors. Where do you stand for the Line Stack?", z:{c:stackBehind(45), r:7},
      a:["NE, behind the NE rock.", "The Line Stack breaks the rock. Then walk out of its explosion."],
      cue:tethers.overlays,
      party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : x === "H1" || x === "H2" ? healerRock[x] : "you"),
      reveal:[lineThrough(45), meteorHit(healerRock.H1), rock(healerRock.H1), meteorHit(healerRock.H2), rock(healerRock.H2), rockExplosion(METEOR_ROCKS.ne)],
      hits:[meteorHit(healerRock.H1), meteorHit(healerRock.H2)]}],
    rule:LINE_STACK_RULE};
}

/** R1's meteor, the third set: far SW, at the end of the SW row, in line with the other two rocks
    (wtfdig: "drop SW far in line with other two meteors"). The radius is the app's choice. */
const R1_METEOR: Zone = {c:METEOR_ROCKS.sw3, r:R1_METEOR_R};
/** R2's meteor: NE, in max melee (wtfdig: "drop NE"), where the fourth Line Stack breaks it. */
const R2_METEOR = meleeMeteor(METEOR_ROCKS.ne2, 4);
/** Where a ranged baits the third meteors: under the boss, but out of the broken NE rock, which
    explodes (ExplosionComet) just after the markers come. Its 8 yalms reach the boss's middle. */
const THIRD_BAIT: Zone = {
  fn:p => dist(p, CENTER) <= HITBOX && dist(p, METEOR_ROCKS.ne) > ROCK_BLAST,
  // The shown spot is the app's choice: south of his middle, clear of a tank on a tether from the south portal.
  label:polar(180, 8),
  show:rayArea(CENTER, Array.from({length:361}, (_x, d) => d + 45), deg => cutOut([[0, HITBOX]], CENTER, deg, [{q:METEOR_ROCKS.ne, r:ROCK_BLAST}])[0] ?? null)};
/* Meteorain's third set, for a ranged: you bait a meteor under the boss, then drop it far SW (R1)
   or NE (R2), as the third Line Stack goes off NW through the rest of the party (wtfdig: "Ranged
   close to bait meteors, then go NE/SW"; Hector's video, 11:02 to 11:15). */
export function rangedThirdMeteor(s: SlotName): Scene {
  const sw = partyOf(s).lp === 1, other = otherLightParty(s), otherRock = sw ? METEOR_ROCKS.ne2 : METEOR_ROCKS.sw3;
  const tethers = fatality(METEOR_ROCKS.nw, METEOR_ROCKS.sw2);
  /** The others: the tanks on their tethers, the other ranged with you or on their rock, the rest
      in the Line Stack behind the NW rock. */
  const party = (x: SlotName, ranged: PartySpot): PartySpot => x === "MT" || x === "OT" ? tethers.tanks[x] : x === other ? ranged : stackedAt(x, stackBehind(315));
  return {setup:["The ranged bait the third set.", "Rocks: NW (from H1), and a row of two SW.", "The third Line Stack goes off NW, behind the NW rock."], ordered:true,
    // The NE rock, which the second Line Stack broke, is still there until it explodes.
    boss:BOSS, overlays:[{t:"rock", x:METEOR_ROCKS.ne[0], y:METEOR_ROCKS.ne[1], state:"broken", until:0}, rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), ...tethers.overlays],
    // The healers are by their rocks and the melee behind the NE rock, where the second set left them.
    party:{slot:s, start:{...tethers.tanks, H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2, M1:NE_STACK_AT("M1"), M2:NE_STACK_AT("M2")}},
    // Both ranged carry a meteor marker from the markers until the drop (cactbot's "--Meteor Markers 3--").
    headMark:{on:{t:"mark", x:50, y:50, l:s, r:"D"}, also:[other], you:true, at:1, follow:true, marker:"meteor"},
    steps:[
      {q:"The ranged bait the third meteors. Where do you go?", z:THIRD_BAIT,
        a:["Under the boss, away from the NE rock.", "Be one of the two closest players, so the marker goes to you.", "The broken NE rock explodes now: stay out of it."],
        party:partyBy(s, x => party(x, "you")), reveal:[rockExplosion(METEOR_ROCKS.ne)], hits:[rockExplosion(METEOR_ROCKS.ne)]},
      {q:"You have a meteor marker. Where do you drop it?", z:sw ? R1_METEOR : R2_METEOR,
        a:sw ? [asLine(METEOR_DROP.R1), "In line with the other two SW rocks."] : [asLine(METEOR_DROP.R2), "The last Line Stack breaks it."],
        party:partyBy(s, x => party(x, otherRock)),
        revealAt:p => [meteorHit(p), rock(p)],
        // The third Line Stack breaks the NW rock as the meteors land; it explodes 3 seconds later.
        reveal:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock), rock(otherRock)],
        hits:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(otherRock)]}],
    rule:[...METEOR_ORDER_RULE, ...RANGED_METEOR_RULE]};
}

/* Great Wall of Fire: two line busters the tanks share, one in front and one behind on the line
   (BossMod Firewall, a wild charge). The first goes north with the MT in front, the second 45
   degrees clockwise with the OT in front (the owner, 2026-11-29). Each line leaves a fire trail
   that goes off a few seconds later (WallExplosion). */
/** Where each tank stands at each step of Great Wall of Fire: in front and behind on the first line
    (north, MT in front), then on the second (45 degrees clockwise, OT in front), then off the line,
    back to his front (the owner, 2026-11-29). */
const WALL_TANKS: ReadonlyArray<Record<"MT" | "OT", Point>> = [
  {MT:polar(0, WALL_SPOTS.front), OT:polar(0, WALL_SPOTS.back)},
  {MT:polar(WALL_SECOND_FACING, WALL_SPOTS.back), OT:polar(WALL_SECOND_FACING, WALL_SPOTS.front)},
  {MT:polar(330, 17), OT:polar(300, 17)},
];
/** A tank, or a player who is not one. */
const isTank = (x: SlotName): x is "MT" | "OT" => x === "MT" || x === "OT";

export function wallOfFireScene(s: SlotName): Scene {
  const other = otherTank(s), spot = (j: number, x: SlotName): Point => isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH);
  return {setup:["Great Wall of Fire: two Shared Tank Busters, each a line from the boss.", "The tanks share each one: one in front, one behind on the line.", "Each line leaves a fire trail that goes off a few seconds later."],
    ordered:true, boss:BOSS, overlays:[], party:{slot:s},
    steps:[
      // The radius is the app's choice: well inside the line, clear of the boss's hitbox.
      {q:"The first Shared Tank Buster. Where do you stand?", z:{c:spot(0, s), r:4},
        a:byTank(s, {MT:["North of the boss, in front on the line.", "OT stands behind you: you share the hit."], OT:["North of the boss, behind MT on the line.", "You share the hit with MT."]}),
        reveal:[wallOfFire(CENTER, 0)], hits:[], party:partyBy(s, x => spot(0, x))},
      {q:"The second one turns 45 degrees clockwise. Where now?", z:{c:spot(1, s), r:4},
        a:byTank(s, {OT:["NE of the boss, in front on the line.", "MT stands behind you.", "Stay out of the first fire trail."], MT:["NE of the boss, behind OT on the line.", "Stay out of the first fire trail."]}),
        // The first line's fire trail goes off just after the second hit: it must miss you.
        reveal:[wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)], hits:[wallTrail(CENTER, 0)], party:partyBy(s, x => spot(1, x))},
      {q:"The second fire trail goes off on your line. Where do you go?", z:WALL_STEP_OFF, stand:spot(2, s),
        a:["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        reveal:[wallTrail(CENTER, WALL_SECOND_FACING)], hits:[wallTrail(CENTER, WALL_SECOND_FACING)], party:partyBy(s, x => x === other ? spot(2, x) : restSpot(x, BOSS, REACH))}],
    rule:["First hit north: MT in front, OT behind.", "Second hit 45 degrees clockwise: OT in front, MT behind.", "Then step off the line before its fire trail."]};
}

/** Great Wall of Fire for a player who is not a tank: nothing to answer, so the full fight only
    moves the party with it (Fight.crowd). The tanks take the line busters at their spots, and the
    rest of the party stays in the rest formation. */
export function wallOfFireCrowd(s: SlotName): Scene {
  const tanks = wallOfFireScene("MT");
  return {...tanks, party:{slot:s}, steps:tanks.steps.map((st, j) => ({...st, party:partyBy(s, x => isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH))}))};
}

/** After the second Great Wall of Fire: anywhere in max melee out of its line, which runs from
    the boss toward NE and leaves a fire trail (half its width each side of the line). */
const WALL_STEP_OFF: Zone = (() => {
  const half = bossmod("WallExplosion").width * 2.5 / 2, off = (deg: number): number => ((deg - WALL_SECOND_FACING + 540) % 360) - 180;
  const part = (deg: number): Stretch | null => {
    const a = off(deg) * DEG, lo = Math.abs(off(deg)) >= 90 ? HITBOX : Math.max(HITBOX, half / Math.abs(Math.sin(a)) + 0.01);
    return lo < MELEE_R ? [lo, MELEE_R] : null;
  };
  const fn = (p: Point): boolean => { const r = dist(p, CENTER), f = part(angOf([p[0] - 50, p[1] - 50])); return f !== null && r >= f[0] && r <= f[1]; };
  const degs = Array.from({length:361}, (_x, d) => d), from = degs.find(d => !part(d)) ?? 0;
  return {fn, label:polar(315, 17), show:rayArea(CENTER, degs.map(d => d + from), part)};
})();
/** Where a tank takes the first Line Stack: under the boss, in front of the NW line, farther out
    than the melee who bait the meteors (wtfdig: "Stand in front of NW line stack"; decisions). How
    far out and how wide it is, is the app's choice: from just past the melee's bait area to just
    inside the hitbox, 4 units each side of the line. */
const FIRST_STACK_FRONT: Zone = (() => {
  const u = unit(polar(315, 1, [0, 0])), n: Point = [-u[1], u[0]], lo = MELEE_BAIT_R + 1, hi = Math.sqrt(HITBOX * HITBOX - 16), W = 4;
  const at = (k: number, off: number): Point => addVec(addVec(CENTER, u, k), n, off);
  return {fn:(p: Point) => { const v: Point = [p[0] - 50, p[1] - 50], k = v[0] * u[0] + v[1] * u[1], off = v[0] * n[0] + v[1] * n[1]; return k >= lo && k <= hi && Math.abs(off) <= W; },
    label:polar(315, (lo + hi) / 2), show:[{poly:[at(lo, -W), at(hi, -W), at(hi, W), at(lo, W)]}]};
})();
/* Meteorain's first set, for a tank: the melee bait the meteors, and you and the other tank stand
   in front of the NW Line Stack, so you take its biggest hit (a wild charge). */
export function tankFirstStack(s: SlotName): Scene {
  const other = otherTank(s);
  return {setup:["The melee bait the first two meteors.", "The first Line Stack goes off NW.", "It is a Wild Charge: the first in line takes the most damage."], ordered:true,
    boss:BOSS, overlays:[], headMark:meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
    party:{slot:s, start:{M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
    steps:[{q:"Where do you stand for the first Line Stack?", z:FIRST_STACK_FRONT, stand:byTank(s, FIRST_STACK_TANKS),
      a:["NW, under the boss, in front of the Line Stack.", "Farther out than the melee who bait the meteors."],
      party:partyBy(s, x => x === other ? byTank(other, FIRST_STACK_TANKS) : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : stackedAt(x, FIRST_STACK)),
      // You take the Line Stack in front; the meteors land NE and SW and must miss you.
      reveal:[lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)], hits:[meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)]}],
    rule:["Tanks: in front of the first Line Stack.", "Then MT takes the northern tether, OT the southern one."]};
}

/** How far each side of a tether's line a tank may stand, and how far from its rock: the app's choice. */
const TETHER_HALF = 3, TETHER_ROCK_GAP = 5;
/** Where a tank takes a Meteorain tether: anywhere on its line from the portal to the rock (the
    owner, 2026-11-29), TETHER_HALF each side, clear of the rock and of what goes off (`away`). The
    longest clear stretch of the line counts. `best` is the spot to show when it is in it. */
function tetherLine(portal: Point, rockAt: Point, best: Point, away: readonly Overlay[]): Zone {
  const d: Point = [rockAt[0] - portal[0], rockAt[1] - portal[1]], len = Math.hypot(d[0], d[1]), u = unit(d), n: Point = [-u[1], u[0]];
  const at = (k: number, off: number): Point => addVec(addVec(portal, u, k), n, off);
  const clearAt = (p: Point): boolean => inArena(p) && away.every(a => !attackHits(a, p));
  const ok = (k: number): boolean => [-TETHER_HALF, -TETHER_HALF / 2, 0, TETHER_HALF / 2, TETHER_HALF].every(o => clearAt(at(k, o)));
  let lo = 0, hi = -1, start = -1;
  for (let k = 0; k <= len - TETHER_ROCK_GAP + 1e-9; k += 0.5) {
    if (ok(k)) { if (start < 0) start = k; if (k - start > hi - lo) { lo = start; hi = k; } } else start = -1;
  }
  if (hi < lo) throw new Error("no clear stretch on the tether");
  const fn = (p: Point): boolean => { const v: Point = [p[0] - portal[0], p[1] - portal[1]], k = v[0] * u[0] + v[1] * u[1], off = v[0] * n[0] + v[1] * n[1];
    // A little slack at the ends, so the shown spot at an end counts after rounding.
    return k >= lo - 1e-6 && k <= hi + 1e-6 && Math.abs(off) <= TETHER_HALF + 1e-6 && clearAt(p); };
  // On the half-unit steps the stretch was checked at, so the shown spot is surely clear.
  const k0 = Math.min(hi, Math.max(lo, Math.round(((best[0] - portal[0]) * u[0] + (best[1] - portal[1]) * u[1]) * 2) / 2));
  return {fn, label:at(k0, 0), show:[{poly:[at(lo, -TETHER_HALF), at(hi, -TETHER_HALF), at(hi, TETHER_HALF), at(lo, TETHER_HALF)]}]};
}
/* A tank's Meteorain tether: MT takes the tether to the northern rock, OT the southern one
   (Hector's video, 10:12; wtfdig). Set 2: NE and SW, while the healers bait and the rest stack NE.
   Set 3: NW and SW, while the ranged bait and the rest stack NW. Set 4: NE and the SW row's end,
   while the rest stack NE. Its hit does not cleave (Foregone Fatality, single-target). */
export function tankTetherScene(s: SlotName, set: 2 | 3 | 4, given?: ReturnType<typeof fatality>): Scene {
  const rocks = {2:[METEOR_ROCKS.ne, METEOR_ROCKS.sw], 3:[METEOR_ROCKS.nw, METEOR_ROCKS.sw2], 4:[METEOR_ROCKS.ne2, METEOR_ROCKS.sw3]}[set];
  const tethers = given ?? fatality(rocks[0], rocks[1]), other = otherTank(s), mine = byTank(s, tethers.lines), north = s === "MT";
  const stackDeg = set === 3 ? 315 : 45;
  // What goes off as the tethers hit, or soon after while you are still there: the Line Stack, the
  // meteors baited this set, and the rock this set's Line Stack breaks, which explodes (Explosion).
  const drops: Point[] = set === 2 ? [METEOR_ROCKS.nw, METEOR_ROCKS.sw2] : set === 3 ? [METEOR_ROCKS.sw3, METEOR_ROCKS.ne2] : [];
  // Each set, the rock the last set broke explodes while you stand on your tether (3 seconds after
  // the next tethers come), and this set's broken rock explodes once your tether hit: stay out of both.
  const broken: Point[] = set === 2 ? [METEOR_ROCKS.ne] : set === 3 ? [METEOR_ROCKS.ne, METEOR_ROCKS.nw] : [METEOR_ROCKS.nw, METEOR_ROCKS.ne2];
  const away = [lineThrough(stackDeg), ...drops.map(meteorHit), ...broken.map(rockExplosion)];
  const onFloor: Point[] = set === 2 ? [METEOR_ROCKS.ne, METEOR_ROCKS.sw] : set === 3 ? [METEOR_ROCKS.nw, METEOR_ROCKS.sw, METEOR_ROCKS.sw2] : [METEOR_ROCKS.ne2, METEOR_ROCKS.sw, METEOR_ROCKS.sw2, METEOR_ROCKS.sw3];
  // The portals, the other tank's tether to them, and yours to its rock until you take it. All go
  // once the tethers hit (Foregone Fatality), when your step is due.
  const portals = (["MT", "OT"] as const).map((l): Overlay => { const p = tethers.lines[l].portal; return {t:"portal", x:p[0], y:p[1], vert:Math.abs(p[0] - 50) < 1, until:0}; });
  const otherLine = tethers.lines[other], otherSpot = tethers.tanks[other];
  const where = (x: SlotName): PartySpot => x === other ? otherSpot
    : set === 2 && partyOf(x).role === "Healer" ? (x === "H1" ? METEOR_ROCKS.nw : METEOR_ROCKS.sw2)
    : set === 3 && x === "R1" ? METEOR_ROCKS.sw3 : set === 3 && x === "R2" ? METEOR_ROCKS.ne2
    : stackedAt(x, stackBehind(stackDeg));
  return {setup:["Two portals tether the two newest rocks.", "MT takes the tether to the northern rock, OT the southern one.", "The hits do not cleave."],
    boss:BOSS, overlays:[...onFloor.map(rock), ...portals], party:{slot:s},
    steps:[{q:"Take your tether. Where do you stand?", z:tetherLine(mine.portal, mine.rock, byTank(s, tethers.tanks), away),
      // Both tethers run to their rocks until you answer: the other tank's spot on theirs gives yours away.
      cue:[{t:"tether", x:mine.portal[0], y:mine.portal[1], x2:mine.rock[0], y2:mine.rock[1], fixed:true, until:0}, {t:"tether", x:otherLine.portal[0], y:otherLine.portal[1], x2:otherLine.rock[0], y2:otherLine.rock[1], fixed:true, until:0}],
      a:[north ? "On the tether to the northern rock." : "On the tether to the southern rock.", "Anywhere on its line, clear of the Line Stack.", "Stay out of the rock that will explode."],
      party:partyBy(s, where), reveal:away, hits:away}],
    rule:["Tethers: MT the northern rock, OT the southern one.", "Stand on its line, clear of the rock and the Line Stack."]};
}
