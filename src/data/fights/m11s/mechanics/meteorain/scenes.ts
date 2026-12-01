// Meteorain and Great Wall of Fire: the scenes, with their text and what they draw.

import { stackedAt } from "../../../../../lib/partyRoute";
import { restSpot } from "../../../../../lib/rest";
import { otherLightParty, partyOf } from "../../../../../party";
import type { Overlay, PartySpot, Point, Scene, SlotName } from "../../../../../types";
import { lineStack, meteorHit, REACH, rockExplosion, shockwave, WALL_SECOND_FACING, wallOfFire, wallTrail } from "../../attacks";
import { LINE_STACK_RULE, MELEE_METEOR_RULE, METEOR_ORDER_RULE, RANGED_METEOR_RULE } from "../../rules";
import { asLine, METEOR_DROP } from "../../spots";
import { BOSS, byTank, CENTER, otherTank, partyBy } from "../shared";
import { FIRST_STACK, FIRST_STACK_TANKS, fatality, isTank, MELEE_BAIT_R, METEOR_ROCKS, NE_STACK_AT, SW_ROW, stackBehind, WALL_TANKS } from "./plan";
import { FIRST_STACK_FRONT, M1_METEOR, M2_METEOR, R1_METEOR, R2_METEOR, THIRD_BAIT, tetherLine, WALL_STEP_OFF } from "./zones";

/** A rock on the arena. */
export const rock = ([x, y]: Point): Overlay => ({t:"rock", x, y});
/** Shockwave n (from 1): it hits all but the shadow of the nearest rock still standing, then
    cracks that rock: it blocks no more hits. A rock cracked by the Shockwave before is gone, and so
    is the NE rock, which the fourth Line Stack broke and which exploded. */
export const tripleHit = (n: number): Overlay[] => [shockwave(CENTER, SW_ROW[n - 1]), {t:"rock", x:METEOR_ROCKS.ne2[0], y:METEOR_ROCKS.ne2[1], state:"gone"},
  ...SW_ROW.slice(0, n).map(([x, y], i): Overlay => ({t:"rock", x, y, state:i === n - 1 ? "broken" : "gone"}))];
/** The meteor markers on two DPS of the party, `a` and `b`, while the first step is asked: they
    go when the meteors land. `at` is where `a` drops theirs. */
export const meteorBaiters = (a: SlotName, b: SlotName, [x, y]: Point): Scene["headMark"] =>
  ({on:{t:"mark", x, y, l:a, r:"D"}, also:[b], you:false, marker:"meteor"});
export const lineThrough = (deg: number): Overlay => lineStack(CENTER, stackBehind(deg));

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
