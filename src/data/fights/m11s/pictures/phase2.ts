// The Learn pictures of Phase 2: Great Wall of Fire, Orbital Omen and Meteorain.

import { polar, zoneCenter } from "../../../../lib/geometry";
import { otherLightParty, partyOf } from "../../../../lib/party";
import { withSeed } from "../../../../lib/random";
import { byRole, bySlot } from "../../../../lib/slots";
import type { Overlay, Picture, Point, Preview, SlotName, Zone } from "../../../../types";
import { lineStack, meteorHit, WALL_SECOND_FACING, WALL_SPOTS, wallOfFire } from "../attacks";
import { BEHIND_ROCK, FIRST_STACK_TANKS, METEOR_ROCKS } from "../mechanics/meteorain";
import { BOSS } from "../mechanics/shared";
import { buildOrbital, FIRE_AND_FURY, otherHealer } from "../mechanics/void";
import { ALL, around, CENTER, circle, cluster, FAKE, fakeCircle, fakeDonut, fakeLine, fromDrill, guide, HEALER_METEORS, hit, mark, meteorMarks, NE_STACK, NO_HEALERS, NONTANK, orbitalSide, proteans, RAIDWIDE, ring, say, show, spreadHits, stackHit, TANKS, tag, target, type Who, you, youAt, youIn } from "./helpers";

/** Meteorain, second set: a healer drops their meteor. The drill reveals the second Line Stack
    after the drop. The next card asks where it goes, so this answer leaves it out. */
function healerMeteorDrop(s: SlotName): Picture { const drop = fromDrill("m-meteor-2", s, null, 1), d = {...drop, after:(drop.after ?? []).filter(o => !(o.t === "band" && o.stack))}, d2 = fromDrill("m-meteor-2", otherHealer(s), null, 1), stack = cluster(NE_STACK, NO_HEALERS.concat([[s, "H"]]));
    const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)), byRock = polar(70, 20);
    return {...d, options:[hit(youIn(s, d.zone), [meteor(d.zone)]), hit(youIn(s, d2.zone), [meteor(d2.zone)]),
      hit(youAt(s, byRock), [meteorHit(byRock)]), show([stackHit(stack), meteorHit(NE_STACK), ...stack], [circle(NE_STACK, 10)])]};
}
/** Meteorain, first set: a melee drops their meteor, NE (M1) or SW (M2). */
function meleeMeteorDrop(s: SlotName): Picture {
  const d = fromDrill("m-meteor-1", s, null, 1), d2 = fromDrill("m-meteor-1", otherLightParty(s), null, 1), stack = cluster(polar(315, 21), NONTANK, 3);
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)), nw = polar(315, 18);
  return {...d, options:[hit(youIn(s, d.zone), [meteor(d.zone)]), hit(youIn(s, d2.zone), [meteor(d2.zone)]),
    hit(youAt(s, nw), [meteorHit(nw)]), show([stackHit(stack), meteorHit(polar(315, 21)), ...stack], [circle(polar(315, 21), 10)])]};
}

/** Meteorain, third set: a ranged drops their meteor, far SW (R1) or NE (R2). */
function rangedMeteorDrop(s: SlotName): Picture {
  // The drill rolls the tank tethers; the seed keeps the picture the same every time.
  const d = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", s, null, 1)), d2 = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", otherLightParty(s), null, 1)), stackAt = polar(315, BEHIND_ROCK), stack = cluster(stackAt, NONTANK.filter(([l]) => l[0] !== "R"), 3);
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)), nw = polar(300, 18);
  // The broken NE rock exploded before the drop, so it is left out.
  return {...d, overlays:d.overlays.filter(o => o.until === undefined), options:[hit(youIn(s, d.zone), [meteor(d.zone)]), hit(youIn(s, d2.zone), [meteor(d2.zone)]),
    hit(youAt(s, nw), [meteorHit(nw)]), show([stackHit(stack), meteorHit(stackAt), ...stack], [circle(stackAt, 10)])]};
}

/** Meteorain, a tank's tether: the drill's second set, your tether to your rock. */
function tankTetherPic(s: SlotName): Picture {
  const d = withSeed("k-meteor-drop", () => fromDrill("m-meteor-2", s)), d2 = withSeed("k-meteor-drop", () => fromDrill("m-meteor-2", s === "MT" ? "OT" : "MT")), stack = cluster(NE_STACK, [...NO_HEALERS.filter(([l]) => l !== "MT" && l !== "OT"), [s, "T"]], 3);
  return {...d, options:[youIn(s, d.zone), youIn(s, d2.zone),
    show([stackHit(stack), ...stack], [circle(NE_STACK, 9)]), youAt(s, METEOR_ROCKS.ne, 4)]};
}

/** The Learn pictures of Phase 2, by question id. */
export const PHASE2_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  // The tanks for the first hit, as the drill has them: MT in front and OT behind on the north line,
  // a little east of its middle so waymark A stays readable (still inside the line).
  "k-gwof": s => { const lines: Overlay[] = [wallOfFire(CENTER, 0), wallOfFire(CENTER, WALL_SECOND_FACING)], tanks: Point = [56, 50 - (WALL_SPOTS.front + WALL_SPOTS.back) / 2], stack = cluster([30, 66], NONTANK, 3);
    const spread = ring(NONTANK, 26, 60, 48), tankMarks = [mark(56, 50 - WALL_SPOTS.front, "MT", "T"), mark(56, 50 - WALL_SPOTS.back, "OT", "T")];
    return {overlays:tankMarks, boss:BOSS, after:[...lines, say("2 TANK BUSTERS", 8)], answer:[circle(tanks, 9)],
      note:byRole(s, {Healer:"Heal the tanks (green).", Melee:"The tanks take it (green).", Ranged:"The tanks take it (green).", Tank:"You and the other tank take it (green)."}), options:[
        show([...lines, say("2 TANK BUSTERS", 8)], [circle(tanks, 7)]),
        show([RAIDWIDE, say("RAIDWIDE", 8)]),
        show([stackHit(stack), ...stack, target([30, 66]), say("STACK ON A HEALER", 94)]),
        show([...proteans(CENTER, [...tankMarks, ...spread]), ...spread])]}; },
  "k-orbital": s => { const sides = [{poly:[[50, 50], [0, 0], [0, 100]] as Point[]}, {poly:[[50, 50], [100, 0], [100, 100]] as Point[]}];
    return {overlays:[], boss:BOSS, after:[...FIRE_AND_FURY, you(s, orbitalSide(s))], answer:sides, options:[
      show([...FIRE_AND_FURY, you(s, orbitalSide(s))], sides),
      hit(youAt(s, [50, 64]), FIRE_AND_FURY), hit(youAt(s, [50, 36]), FIRE_AND_FURY), hit(youAt(s, [50, 94]), FIRE_AND_FURY)]}; },
  "k-orbital-move": s => {
    const O = withSeed("HECT", buildOrbital), [a, b] = O.steps.map(st => st.z);
    if(!a || !b || !("fn" in a) || !("fn" in b)) throw new Error("the Orbital Omen zones are rule zones");
    const route = [guide(a.label, b.label), tag(a.label[0], a.label[1], "START"), tag(b.label[0], b.label[1], "#2")];
    const first = O.steps[0].reveal ?? [];
    return {overlays:O.overlays, boss:BOSS, after:route, answer:[a, b],
      note:"One pattern. Start where the #2 lines cross. After #1, cross under the boss. After #2, cross back.", options:[
        show([...first, ...route], [a, b]), hit(youAt(s, [50, 96]), [fakeCircle(CENTER, FAKE.circle)]), youAt(s, [50, 36]), youAt(s, [50, 64])]}; },
  "k-meteor-order": s => {
    // Each set where its drill drops it: the melee NE and SW, the healers NW and SW, the ranged far SW
    // and NE. R2's rock lands about where M1's was, so here M1 stands a little east of its rock spot and
    // R2 a little north of its own, each still in its drill's area, so the two marks do not cover each
    // other (the app's choice).
    const SETS: Point[][] = [[polar(55, 20), METEOR_ROCKS.sw], HEALER_METEORS, [METEOR_ROCKS.sw3, polar(35, 18)]];
    const M: Who[] = [["M1", "D"], ["M2", "D"]], H: Who[] = [["H1", "H"], ["H2", "H"]], R: Who[] = [["R1", "D"], ["R2", "D"]];
    /** The marks when the groups bait the three sets in this order, a meteor marker on each, and your spot circled. */
    const order = (groups: Who[][], text?: string): Preview => {
      const pieces = groups.flatMap((g, i) => g.map(([l, r], j) => mark(...SETS[i][j], l, r)));
      const mine = groups.flatMap((g, i) => g.map(([l], j) => l === s ? SETS[i][j] : null)).find(p => p != null);
      return show([...pieces, ...meteorMarks(pieces), ...(text ? [say(text, 8)] : [])], mine ? [circle(mine, 6)] : []);
    };
    return {overlays:SETS.flat().map(target), boss:BOSS, after:[...order([M, H, R]).pieces, say("MELEE > HEALERS > RANGED", 8)],
      // A tank baits no meteor, so the answer circles the three sets.
      answer:partyOf(s).role === "Tank" ? SETS.flat().map(p => circle(p, 6)) : [circle(bySlot(s, {H1:SETS[1][0], H2:SETS[1][1], M1:SETS[0][0], M2:SETS[0][1], R1:SETS[2][0], R2:SETS[2][1], MT:CENTER, OT:CENTER}), 6)], options:[order([M, H, R]), order([H, R, M]), order([TANKS, TANKS, TANKS], "TANKS ONLY"), order([R, M, H])]}; },
  "k-meteor-drop": s => byRole(s, {Healer:() => healerMeteorDrop(s), Melee:() => meleeMeteorDrop(s), Ranged:() => rangedMeteorDrop(s), Tank:() => tankTetherPic(s)})(),
  "k-meteor-stack": () => { const ne = cluster(NE_STACK, NO_HEALERS, 3), sw = cluster([33, 67], NO_HEALERS, 3), under = ring(NO_HEALERS, 9, 0, 60), spread = ring(NO_HEALERS, 36, 30, 60);
    return {overlays:[...fromDrill("m-meteor-2", "H1").overlays, ...HEALER_METEORS.map(target)], boss:BOSS,
      after:[lineStack(CENTER, NE_STACK)], answer:[circle(NE_STACK, 7)], options:[
        show([lineStack(CENTER, NE_STACK), ...ne], [circle(NE_STACK, 9)]),
        show([lineStack(CENTER, [33, 67]), ...sw], [circle([33, 67], 9)]),
        show([stackHit(under), ...under], [circle(CENTER, 9)]),
        show([...spreadHits(spread), ...spread])]}; },
  // The correct answer draws no attack: the rocks block every Shockwave there.
  "k-triple": s => { const d = fromDrill("m-meteor-4", s, null, 1), spread = ring(ALL, 44, 22.5, 45);
    return {...d, overlays:d.overlays.filter(o => o.t === "rock"), options:[youAt(s, [6, 94], 6), hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.tripleDonut)]),
      hit(youAt(s, [67, 33], 6), [fakeLine([67, 33])]), show([fakeCircle(CENTER, FAKE.bigCircle), ...spread])]}; },
};

/** Where the other players stand on the answer pictures of Phase 2 (see PARTY_OF in index.ts). */
export const PHASE2_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-orbital": s => around(s, orbitalSide(s)),
  "k-orbital-move": s => { const z = withSeed("HECT", buildOrbital).steps[0].z; return z ? around(s, zoneCenter(z)) : {}; },
  "k-meteor-stack": s => fromDrill("m-meteor-2", s, null, byRole(s, {Healer:1, Melee:0, Ranged:0, Tank:0})).party ?? {},
  // The tanks stand in front for the first Line Stack, under the boss (wtfdig).
  "k-meteor-order": () => FIRST_STACK_TANKS,
};
