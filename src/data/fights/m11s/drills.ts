// The Practice drills (DRILLS): each mechanic's scene and the rules that decide each answer zone.
// The pieces each drill builds from are in mechanics/, one file per area of the fight.

import { polar } from "../../../geometry";
import { stackedAt } from "../../../lib/partyRoute";
import { random } from "../../../lib/random";
import { byHealer, byRole, bySlot } from "../../../lib/slots";
import { partyOf } from "../../../party";
import type { Drill, Overlay, Point, Scene, SlotName } from "../../../types";
import { eyeOfTheHurricane, FLATLINER_KNOCKBACK, flatlinerThrow, HITBOX, hurricaneLine, MELEE_R, meteorHit, rockExplosion } from "./attacks";
import { DANCE_LINES, DANCE_MELEE_RULE, DANCE_PAIRS, DANCE_SUPPORT_RULE, dancePairZone, danceParty, danceSupport } from "./mechanics/dance";
import { ECL_METEORS, eclBaiter, eclFireTry, eclFourWayScene, eclipticFreeScene, eclipticScene, eclTwoWayScene, kickScene, meleeEclScene, meleeFourWayScene, meleeTwoWayScene, randomCorner, randomStart, tankEclScene, tankFireTry } from "./mechanics/ecliptic";
import { FIRST_STACK_TANKS, fatality, H1_METEOR, H2_METEOR, lineThrough, METEOR_ROCKS, meleeFirstMeteor, meteorBaiters, NE_STACK_AT, otherHealerRock, rangedThirdMeteor, rock, secondLineStack, stackBehind, TRIPLE_HIDE, tankFirstStack, tankTetherScene, tripleHit, wallOfFireScene } from "./mechanics/meteorain";
import { BOSS, CENTER, partyBy } from "./mechanics/shared";
import { avalancheScene, FLATLINER_EAST, FLATLINER_NE, FLATLINER_NW, FLATLINER_WEST, firstTower, firstTowerEnd, firstTowersScene, flatlinerSpot, flatlinerSpotOf, homeSide, LINEUP_EAST, LINEUP_NE, LINEUP_NW, LINEUP_WEST, lineupSpot, lineupZone, massiveScene, otherSide, randomEnd, randomEndsSide, randomHalf, randomSide, randomSplit, randomStackWearer, roundPair, SPLIT_SOAK, splitRound, splitTowers, towerPortal } from "./mechanics/split";
import { buildOrbital, otherHealer, randomStackHealer, voidAgain, voidIntoWeapons } from "./mechanics/void";
import { AXE_TANK_SPOTS, assaultScene, axeHits, axeParty, axeSpread, buildAssault, buildAssault2, buildUltimate, GUST_CONES, gustsBut, heldWeapon, orderFrom, SCYTHE_CLEAVES, SCYTHE_STACK, SCYTHE_TANK_SPOTS, scytheParty, TORNADO_BAIT_OF, TORNADO_BAITS, tankRawAxe, tankRawScythe, tornadoBait, tornadoOf, ultimateScene } from "./mechanics/weapons";
import { DANCE_NORTH_RULE, FLATLINER_RULE, LINE_STACK_RULE, METEOR_ORDER_RULE, ORBITAL_RULE, RAW_STEEL_RULE, SCYTHE_RULE, TORNADO_RULE, TRIPLE_RULE } from "./rules";
import { asLine, H2_METEOR_OUT, METEOR_DROP } from "./spots";
import { P1, P2, P3, P4 } from "./timeline";

// TS note: the `Drill[]` annotation is what checks every drill below. Each build function
// must return a Scene, so a missing field or a misspelled one is a compile error.

export const DRILLS: readonly Drill[] = [
  {id:"m-raw-axe", order:2, phase:P1, time:"0:18 or 2:36", title:"Raw Steel Trophy: Axe", kind:"spread",
    build:s=>partyOf(s).role === "Tank" ? tankRawAxe(s) : ({setup:["The boss pulls out an axe.", "The two tanks stack for a Shared Tank Buster.", "The other six players each get an AoE, so they spread."],
      boss:BOSS, overlays:heldWeapon("axe"),
      // The tanks stand together in front from the start: their spot gives nothing away.
      party:{slot:s, start:AXE_TANK_SPOTS},
      steps:[{q:"Click your spread spot.", z:axeSpread(s), a:bySlot(s, {H1:["SSW, far out."], H2:["SSE, far out."], M1:["SW, in max melee."], M2:["SE, in max melee."], R1:["WSW, at the west wall."], R2:["ESE, at the east wall."],
        // A tank plays tankRawAxe; these are the same lines.
        MT:["In front of the boss, stacked with OT."], OT:["In front of the boss, stacked with MT."]}), ...axeHits(s), party:axeParty(s)}],
      rule:RAW_STEEL_RULE})},
  {id:"m-raw-scythe", order:2.1, phase:P1, time:"0:18 or 2:36", title:"Raw Steel Trophy: Scythe", kind:"roleStack",
    build:s=>partyOf(s).role === "Tank" ? tankRawScythe(s) : ({setup:["The boss pulls out a scythe.", "He cleaves three times.", "One cone on each tank, and one cone the rest of the party shares.", "So the tanks spread, and the rest of the party stacks."],
      boss:BOSS, overlays:heldWeapon("scythe"),
      // The tanks stand on their cones from the start: their spots give nothing away.
      party:{slot:s, start:SCYTHE_TANK_SPOTS},
      // The party takes the shared cone (the third), so only the two tank cones must miss it.
      steps:[{q:"Click where the party stacks.", z:SCYTHE_STACK, a:["South, directly behind the boss, inside the shared cone."], reveal:SCYTHE_CLEAVES, hits:SCYTHE_CLEAVES.slice(0, 2), party:scytheParty(s)}],
      rule:SCYTHE_RULE})},
  {id:"m-assault", order:3, random:true, follows:{pick:"set1"}, phase:P1, time:"0:48", title:"Assault Evolved: Three Weapons", kind:["stack", "protean", "lightPartyStack"],
    build:(s, _v, pick)=>assaultScene(buildAssault(s, orderFrom(pick)), s)},
  // One drill for the whole stretch: the weapons spawn at 1:13, Void Stardust runs, then the boss
  // takes the same three weapons. A separate drill for the weapons would show a different set.
  {id:"m-void", order:4, random:true, variants:["stack","spread"], follows:{variant:"void", pick:"set2"}, phase:P1, time:"1:13 to 1:45", title:"Void Stardust into the Second Weapons", kind:"puddles",
    build:(s, v, pick)=>voidIntoWeapons(s, v === "spread", buildAssault2(s, orderFrom(pick)), randomStackHealer(s))},
  // The boss stands where the second set left him. Its variant is how this one ends, the
  // opposite of the first Void Stardust, so it follows only the weapon order.
  {id:"m-void-2", order:6, random:true, variants:["stack","spread"], follows:{pick:"set2"}, phase:P1, time:"1:50 to 1:56", title:"Void Stardust (Second Time)", kind:"puddles",
    build:(s, v, pick)=>{ const A = buildAssault2(s, orderFrom(pick)); return voidAgain(s, v === "spread", A.states[A.states.length - 1], randomStackHealer(s)); }},
  {id:"m-dance", order:8.1, rotate:true, phase:P1, time:"2:31", title:"Dance of Domination: Pairs", kind:"pairStack",
    build:s=>({setup:["The seven hits are over. The lines are on the floor.", "Find the side with no outer line.", "That open side is new south."], ordered:true,
      boss:{x:50, y:50, f:null}, overlays:DANCE_LINES.map((l): Overlay => ({t:"lineaoe", ...l})), party:{slot:s},
      steps:[{q:"Click your pair spot.", z:dancePairZone(DANCE_PAIRS[danceSupport(s)]), party:danceParty(s),
        a:bySlot(s, {H1:["Relative SW, the outer spot, with R1."], H2:["Relative SE, the outer spot, with R2."],
          M1:["Relative west, the inner spot, with MT."], M2:["Relative east, the inner spot, with OT."],
          R1:["Relative SW, the outer spot, with H1."], R2:["Relative SE, the outer spot, with H2."],
          MT:["Relative west, the inner spot, with M1."], OT:["Relative east, the inner spot, with M2."]}),
        // The lines explode as the pairs land (Hurricane Explosion, 10 yalms wide), and the pair
        // shares its stack where it stands.
        reveal:DANCE_LINES.map(l => hurricaneLine([l.x, l.y], [l.x2, l.y2])), revealAt:p => [eyeOfTheHurricane(p)]}],
      rule:[...DANCE_NORTH_RULE, ...byRole(s, {Healer:DANCE_SUPPORT_RULE, Melee:DANCE_MELEE_RULE, Ranged:DANCE_SUPPORT_RULE, Tank:DANCE_MELEE_RULE})]})},
  {id:"m-ultimate", order:11.5, random:true, follows:{pick:"ult"}, phase:P1, time:"3:05 to 3:40", title:"Ultimate Trophy Weapons: Six Weapons", kind:["stack", "protean", "lightPartyStack"],
    build:(s, _v, pick)=>ultimateScene(buildUltimate(s, pick ? pick === "cw" : undefined))},
  {id:"m-tornado", order:12, phase:P1, time:"3:46", title:"Ultimate Trophy Weapons: Tornadoes", kind:"bait",
    build:s=>({setup:["The sixth weapon resolved.", "Four tornadoes sit on the cardinals.", "Each one cones its two closest players."],
      boss:BOSS, overlays:TORNADO_BAITS.map(({tornado:[x, y]}): Overlay => ({t:"tornado", x, y})), party:{slot:s},
      steps:[{q:"Click your tornado bait spot.", party:partyBy(s, x => TORNADO_BAIT_OF[x]), z:tornadoBait(TORNADO_BAIT_OF[s], tornadoOf(s)),
        a:bySlot(s, {H1:["West tornado, on its north side."], H2:["East tornado, on its south side."], M1:["West tornado, on its south side."], M2:["South tornado, on its east side."],
          R1:["North tornado, on its west side."], R2:["East tornado, on its north side."],
          MT:["North tornado, on its east side."], OT:["South tornado, on its west side."]}),
        // You bait the cone of your own tornado; the other seven must miss you.
        reveal:GUST_CONES, hits:gustsBut(TORNADO_BAIT_OF[s])}],
      rule:TORNADO_RULE})},
  {id:"m-gwof", order:14, roles:["Tank"], phase:P2, time:"4:13 and 8:11", title:"Great Wall of Fire", kind:"sharedTankBuster",
    build:s=>wallOfFireScene(s)},
  {id:"m-orbital", order:15, random:true, phase:P2, time:"4:26 and 8:24", title:"Orbital Omen", kind:"sequence",
    build:s=>{ const O = buildOrbital(); return {
      setup:["The main tank points the boss north.",
        "Portals on the north and east edges fire lines across the arena.", "They fire in the order shown, 1 to 4.",
        "Fire and Fury cleaves his front and back just after the #1 lines.",
        "Hector's dodge: stay in max melee.", "Cross under the boss to the middle square the next lines miss."],
      // The whole party does the dodge together (Hector's video, 8:00: "everyone's going to go into the same quadrant").
      // The MT does the same dodge, and keeps the boss facing north (the owner, 2026-11-29; Hector's video, 8:15).
      boss:BOSS, overlays:O.overlays, steps:O.steps.map((st, i) => ({...st, party:partyBy(s, () => "you"),
        ...(i === 0 && s === "MT" ? {a:[...st.a, "Keep the boss facing north while you dodge."]} : {})})), party:{slot:s},
      rule:ORBITAL_RULE}; }},
  // Each of the first two sets is a meteor bait for one role and a Line Stack for the rest: the melee
  // bait the first and the healers the second, so both kinds show on each.
  {id:"m-meteor-1", order:16, phase:P2, time:"4:53 to 5:01", title:"Meteorain: First Set", kind:["bait", "wildCharge"],
    build:s=>{ const lineStack = (): Scene => ({setup:["The melee bait the first two meteors.", "They drop them in max melee, NE and SW.", "The first Line Stack goes off next."], ordered:true,
      boss:BOSS, overlays:[],
      // M1 and M2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 1--").
      headMark:meteorBaiters("M1", "M2", METEOR_ROCKS.ne),
      // The melee stand on their meteors from the start (wtfdig). The tanks go in front once you
      // answer: their spot is a tank's answer.
      party:{slot:s, start:{M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
      // The tanks take this first hit in front, at his hitbox, so the party stands past them, out of
      // the hitbox. The healers stay close: they bait the next meteors 3 seconds later.
      steps:[{q:"Where do you stand for the first Line Stack?", z:{c:polar(315, MELEE_R), r:7},
        party:partyBy(s, x => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : x === "M1" ? METEOR_ROCKS.ne : x === "M2" ? METEOR_ROCKS.sw : "you"), a:["NW, in the Line Stack, behind the tanks.", "The tanks stand in front for this first one."],
        reveal:[lineThrough(315), meteorHit(METEOR_ROCKS.ne), meteorHit(METEOR_ROCKS.sw)], hits:[]}],
      rule:METEOR_ORDER_RULE});
      return byRole(s, {Melee:() => meleeFirstMeteor(s), Healer:lineStack, Ranged:lineStack, Tank:() => tankFirstStack(s)})(); }},
  {id:"m-meteor-2", order:16.1, random:true, phase:P2, time:"5:03 to 5:11", title:"Meteorain: Second Set", kind:["bait", "wildCharge"],
    build:s=>byRole(s, {Melee:() => secondLineStack(s), Ranged:() => secondLineStack(s), Tank:() => tankTetherScene(s, 2), Healer:(): Scene => { const tethers = fatality(METEOR_ROCKS.ne, METEOR_ROCKS.sw);
      // The tanks still stand where they took the first Line Stack, and the melee by their rocks.
      return {setup:["Healers bait the second set of meteors.", "The markers go on the two players closest to the boss.", "Two rocks are already down in max melee: one NE and one SW."],
      boss:BOSS, overlays:[rock(METEOR_ROCKS.ne), rock(METEOR_ROCKS.sw)],
      party:{slot:s, start:{...FIRST_STACK_TANKS, M1:METEOR_ROCKS.ne, M2:METEOR_ROCKS.sw}},
      // Both healers carry a meteor marker from the markers until the drop: you, and the other
      // healer, who stands with you, then runs to their drop.
      headMark:{on:{t:"mark", x:50, y:50, l:s, r:"H"}, also:[otherHealer(s)], you:true, at:1, follow:true, marker:"meteor"},
      steps:[
        // The markers come at cactbot's "--Meteor Markers 2--": the healers must be the two closest
        // then (Hector's guide video, 9:43 to 9:59; wtfdig: "Bait meteor close").
        {q:"Healers bait the next meteors. Where do you go?", z:{c:CENTER, r:HITBOX},
          a:["Under the boss.", "Be one of the two closest players, so the marker goes to you."],
          // Both healers go in (Hector's video, 9:43). The melee and ranged get ready behind the NE
          // rock for the Line Stack; the tanks wait for the tethers.
          party:partyBy(s, x => x === "MT" || x === "OT" ? FIRST_STACK_TANKS[x] : partyOf(x).role === "Healer" ? "you" : NE_STACK_AT(x))},
        {q:"You have a meteor marker. Where do you drop it?",
        z:byHealer(s, {H1:H1_METEOR, H2:H2_METEOR}),
        a:byHealer(s, {H1:[asLine(METEOR_DROP.H1)], H2:[asLine(METEOR_DROP.H2), asLine(H2_METEOR_OUT)]}),
        // The tank tethers to M1's and M2's rocks come just after the markers. The second Line
        // Stack goes off NE, through the party, just before the meteors land, so it shows only
        // once you answer: drawn early, it would give away where the Line Stacks go. The NE rock
        // it breaks explodes 3 seconds later, once you have dropped yours.
        cue:tethers.overlays,
        // The other healer drops theirs; MT takes the tether to the northern rock, OT the southern (Hector's video, 10:12).
        party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : partyOf(x).role === "Healer" ? otherHealerRock(s) : NE_STACK_AT(x)),
        revealAt:p => [meteorHit(p), rock(p)],
        reveal:[lineThrough(45), meteorHit(otherHealerRock(s)), rock(otherHealerRock(s)), rockExplosion(METEOR_ROCKS.ne)],
        hits:[lineThrough(45), meteorHit(otherHealerRock(s))]}],
      rule:[...byHealer(s, {H1:["H1 drops NW, in max melee."],
          H2:["H2 drops SW, in a row with the first rock.", "That rock is in max melee.", "Two rocks too close together explode, so yours goes farther out."]}),
        "Icy Veins swaps H1 and H2 here, so do not mix guides."]}; }})()},
  {id:"m-meteor-3", order:16.2, random:true, phase:P2, time:"5:20", title:"Meteorain: Third Set", kind:["bait", "wildCharge"],
    build:s=>partyOf(s).role === "Ranged" ? rangedThirdMeteor(s) : partyOf(s).role === "Tank" ? tankTetherScene(s, 3) : (() => { const tethers = fatality(METEOR_ROCKS.nw, METEOR_ROCKS.sw2);
      return {setup:["The ranged bait the third set.", "Rocks: NW (from H1), and a row of two SW.", "Each stack breaks the rock in front of it."],
      boss:BOSS, overlays:[rock(METEOR_ROCKS.nw), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), ...tethers.overlays],
      // R1 and R2 carry their meteor markers until the meteors land (cactbot's "--Meteor Markers 3--").
      headMark:meteorBaiters("R1", "R2", METEOR_ROCKS.sw3),
      // The tanks are on their tethers, and the ranged in close for the meteor markers (Hector's
      // video, 11:02). The others are still where the second set left them: the other healer by
      // their rock, the melee behind the NE rock.
      party:{slot:s, start:Object.fromEntries(Object.entries({...tethers.tanks, R1:stackedAt("R1", CENTER), R2:stackedAt("R2", CENTER),
        H1:METEOR_ROCKS.nw, H2:METEOR_ROCKS.sw2, M1:NE_STACK_AT("M1"), M2:NE_STACK_AT("M2")}).filter(([x]) => x !== s))},
      // The stack breaks the NW rock, which explodes 3 seconds later. The ranged's meteors land
      // SW and NE as it does.
      steps:[{q:"Where do you stand for this Line Stack?", z:{c:stackBehind(315),r:7}, a:["NW, behind the NW rock.", "Farther from the boss than the rock."],
        // R1 drops far SW, R2 NE in max melee (Hector's video, 11:15; wtfdig).
        party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : x === "R1" ? METEOR_ROCKS.sw3 : x === "R2" ? METEOR_ROCKS.ne2 : "you"),
        reveal:[lineThrough(315), rockExplosion(METEOR_ROCKS.nw), meteorHit(METEOR_ROCKS.sw3), meteorHit(METEOR_ROCKS.ne2)], hits:[]}],
      rule:LINE_STACK_RULE}; })()},
  {id:"m-meteor-4", order:16.3, random:true, phase:P2, time:"5:30 to 5:43", title:"Meteorain: Last Line Stack", kind:"wildCharge",
    build:s=>{ const tethers = fatality(METEOR_ROCKS.ne2, METEOR_ROCKS.sw3);
      // The tanks take the last tethers; the rest stack behind the NE rock. Then everybody hides
      // behind the SW row (Hector's video, 11:35 to 12:02).
      const hide = partyBy(s, () => "you");
      const scene: Scene = {setup:["The last stack has no meteor baits.", "Rocks: NE (from R2), and a row of three SW."],
      // The tethers hit at the third Foregone Fatality, before the first step is due: they and their
      // portals go once you answer it (BossMod turns ForegoneFatality off with that Line Stack).
      boss:BOSS, overlays:[rock(METEOR_ROCKS.ne2), rock(METEOR_ROCKS.sw), rock(METEOR_ROCKS.sw2), rock(METEOR_ROCKS.sw3), ...tethers.overlays.map(o => ({...o, until:0}))],
      // The ranged are on the rocks they dropped, the others where the third Line Stack was.
      party:{slot:s, start:{...partyBy(s, x => stackedAt(x, stackBehind(315))) as Record<SlotName, Point>, R1:METEOR_ROCKS.sw3, R2:METEOR_ROCKS.ne2, ...tethers.tanks}},
      steps:[
        // The broken NE rock explodes while you run SW.
        {q:"Where do you stand for the fourth Line Stack?", z:{c:stackBehind(45),r:7}, a:["Behind the NE rock, to break it."],
          party:partyBy(s, x => x === "MT" || x === "OT" ? tethers.tanks[x] : "you"),
          reveal:[lineThrough(45), rockExplosion(METEOR_ROCKS.ne2)], hits:[]},
        // Three Shockwaves, one step each: each breaks the nearest rock of the SW row.
        {q:"Triple Tyrannhilation is next. Where do you hide?", z:TRIPLE_HIDE, a:["SW, behind the row of three rocks.", "Stay until the third hit."], reveal:tripleHit(1), party:hide},
        {q:"The first Shockwave broke the nearest rock. Where now?", z:TRIPLE_HIDE, a:["Stay behind the row of rocks.", "Each Shockwave breaks the nearest rock."], reveal:tripleHit(2), party:hide},
        {q:"Only the last rock is left. Where now?", z:TRIPLE_HIDE, a:["Stay behind the last rock.", "It blocks the third and last Shockwave."], reveal:tripleHit(3), party:hide}],
      rule:TRIPLE_RULE};
      // A tank takes the last tether instead of the Line Stack, then hides with everyone.
      if (partyOf(s).role !== "Tank") return scene;
      const tank = tankTetherScene(s, 4, tethers);
      return {...scene, setup:tank.setup, overlays:tank.overlays, party:tank.party, steps:[tank.steps[0], ...scene.steps.slice(1)], rule:[...tank.rule, ...scene.rule]}; }},
  {id:"m-split-line", order:18, phase:P3, time:"6:02", title:"Arena Split: Lineup", kind:"knockback",
    build:s=>{ const home = homeSide(s), end = firstTower(s).end;
      // Your lineup pair: healer and melee, or tank and ranged (Hector No Buddies).
      const pair = bySlot<SlotName>(s, {H1:"M1", H2:"M2", M1:"H1", M2:"H2", R1:"MT", R2:"OT", MT:"R1", OT:"R2"});
      return {setup:["Flatliner knocks the party back from the middle.", "It splits the arena into two platforms."], ordered:true,
      split:true, splitAfter:0, boss:BOSS, overlays:[], party:{slot:s},
      steps:[
        // Light party 1 goes west and light party 2 east; your melee goes with you (Hector's video, 12:05).
        {q:"Flatliner is coming. Where do you stand?", z:flatlinerSpot(home, end), knock:{from:CENTER, dist:FLATLINER_KNOCKBACK}, revealAt:flatlinerThrow,
          party:partyBy(s, x => x === pair ? "you" : flatlinerSpotOf(x)),
          a:bySlot(s, {H1:FLATLINER_WEST, H2:FLATLINER_EAST, M1:FLATLINER_WEST, M2:FLATLINER_EAST, R1:FLATLINER_NW, R2:FLATLINER_NE, MT:FLATLINER_NW, OT:FLATLINER_NE})},
        {q:"Click your lineup spot.", z:lineupZone(home, end), party:partyBy(s, x => x === pair ? "you" : lineupSpot(x)),
          a:bySlot(s, {H1:LINEUP_WEST, H2:LINEUP_EAST, M1:LINEUP_WEST, M2:LINEUP_EAST, R1:LINEUP_NW, R2:LINEUP_NE, MT:LINEUP_NW, OT:LINEUP_NE})}],
      rule:["Before Flatliner: stand close to the boss, on your side.", ...FLATLINER_RULE]}; }},
  {id:"m-split-tower", order:19, phase:P3, time:"6:29", title:"Arena Split: First Towers", kind:"towerKnockback", soak:SPLIT_SOAK,
    variants:["tether", "marker"], random:true,
    // A tether's portal is on either side, so the tether may need the knockback across or not.
    build:(s, v)=>{ const t = v === "tether", {you1, plans} = randomSplit(s, t), home = homeSide(s);
      // Your portal: on your side to send you across, across to keep you on your platform.
      return firstTowersScene(s, t ? {portal:towerPortal(home, firstTowerEnd(s), you1.side === home ? otherSide(home) : home)} : null, plans); }},
  // A round of tethers and markers: a tether ends on either platform, across from its portal.
  {id:"m-split-fire", order:19.1, variants:["tether", "marker"], random:true, phase:P3, time:"6:35", title:"Arena Split: Fire Breath", kind:["bait", "chains"],
    build:(s, v)=>{ const tether = v === "tether";
      const {you1, plans} = randomSplit(s, tether);
      return splitRound(s, {tether, side:you1.side, end:you1.end, covered:randomHalf(), endsSide:randomEndsSide(), plan:plans.r1, lineEnd:randomEnd(), pair:roundPair(s, plans)}); }},
  // The second towers: you start in the quadrant where the first round ended, on either platform.
  {id:"m-split-towers2", order:19.2, variants:["tether", "marker"], random:true, phase:P3, time:"7:01", title:"Arena Split: Second Towers", kind:"towerKnockback", soak:SPLIT_SOAK,
    build:(s, v)=>{ const t2 = v === "tether", {you1, you2, plans} = randomSplit(s, !t2), {side, end} = you1;
      return splitTowers(s, side, end, t2 ? {portal:towerPortal(side, end, you2.side !== side ? side : otherSide(side))} : null, plans); }},
  {id:"m-massive", order:20, phase:P3, time:"7:25", title:"Massive Meteor", kind:"platformStack", random:true,
    build:s=>{ const {you2, plans} = randomSplit(s); return massiveScene(s, you2.side, randomStackWearer(s, plans.r2), plans.r2); }},
  {id:"m-avalanche", order:21, random:true, phase:P3, time:"7:39", title:"Arcadion Avalanche", kind:"towerKnockback", soak:SPLIT_SOAK,
    // Your platform is random, as it is after the two rounds of tethers. It is drawn last, so the
    // codes from before keep their tower end, facing and turn.
    build:s=>{ const face = randomSide(), swing = randomEnd(), {you2, plans} = randomSplit(s); return avalancheScene(s, you2.side, you2.end, face, swing, plans.r2); }},
  // The variants are your puddles' wall. With no puddles, it is the next drill.
  {id:"m-ecl-start", order:26, variants:["south", "north"], roles:["Healer", "Ranged"], phase:P4, time:"8:54 to 9:27", title:"Ecliptic Stampede: Puddles", kind:"puddles",
    // With no variant (a Learn picture), the example start: proximity AoEs NW and SE, marked with R2
    // (with R1 when you are R2).
    build:(s, v)=>{ const b = eclBaiter(s); return eclipticScene(b, v === "north" || v === "south" ? randomStart(b, v) : {meteors:"nw-se", partner:b === "R2" ? "R1" : "R2"}); }},
  // Not marked: the towers, then your tether to a random corner.
  {id:"m-ecl-towers", order:26.2, random:true, phase:P4, time:"8:54 to 9:27", title:"Ecliptic Stampede: Towers and Tether", kind:"tower", soak:2,
    build:s=>{ const baiter = () => { const b = eclBaiter(s); return eclipticFreeScene(b, randomCorner(), randomStart(b, "none").meteors); };
      return byRole(s, {Melee:() => meleeEclScene(s), Healer:baiter, Ranged:baiter, Tank:() => tankEclScene(s, randomCorner(), ECL_METEORS[Math.floor(random() * ECL_METEORS.length)])})(); }},
  {id:"m-ecl-two", order:26.5, variants:["north", "south", "none"], follows:{variant:"wall"}, phase:P4, time:"9:31", title:"Ecliptic Stampede: Two-way Fireball", kind:"lineStack",
    build:(s, v)=>{ const baiter = () => eclTwoWayScene(...eclFireTry(eclBaiter(s), v));
      return byRole(s, {Melee:() => meleeTwoWayScene(s), Healer:baiter, Ranged:baiter, Tank:() => eclTwoWayScene(...tankFireTry(s))})(); }},
  {id:"m-ecl-four", order:26.6, variants:["north", "south", "none"], follows:{variant:"wall"}, phase:P4, time:"9:31", title:"Ecliptic Stampede: Four-way Fireball", kind:"pairStack",
    build:(s, v)=>{ const baiter = () => eclFourWayScene(...eclFireTry(eclBaiter(s), v));
      return byRole(s, {Melee:() => meleeFourWayScene(s), Healer:baiter, Ranged:baiter, Tank:() => eclFourWayScene(...tankFireTry(s))})(); }},
  {id:"m-hb", order:28, variants:["party", "tanks"], follows:{variant:"kick"}, phase:P4, time:"9:53 to 10:47", title:"Heartbreak Kick", kind:"tower", soak:8,
    build:(s, v)=>kickScene(s, v === "tanks" ? "tanks" : "party")}
];
