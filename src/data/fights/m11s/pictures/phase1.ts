// The Learn pictures of Phase 1: Raw Steel Trophy, the weapons, Void Stardust, Dance of
// Domination, Charybdistopia and Ultimate Trophy Weapons.

import { rotOverlay, stepZone, zoneCenter } from "../../../../lib/geometry";
import { markRole, otherLightParty, partyOf, slotName } from "../../../../lib/party";
import { byLp, byRole, bySlot } from "../../../../lib/slots";
import type { Overlay, Picture, Point, Preview, SlotName, ZoneShape } from "../../../../types";
import { axeHit, crushingComet, eyeOfTheHurricane, gust, PUDDLE_R, rawSteelBuster, rawSteelImpact, sharedCone, spreadHit, swordCross, tankCone } from "../attacks";
import { DANCE_PAIRS } from "../mechanics/dance";
import { BOSS } from "../mechanics/shared";
import { cometSpread, FIRST_PUDDLE, FIXED_SPREAD_MARKS, spreadMarks, voidAgain } from "../mechanics/void";
import { AXE_SPREAD_SPOTS, AXE_TANKS, buildJumpSet, faceApproach, HELD_TAG, heldWeapon, SCYTHE_CLEAVES, TORNADO_BAITS } from "../mechanics/weapons";
import { ALL, AXE_HITS, AXE_SPREAD, around, asDrops, at, CENTER, circle, clockRing, cluster, FAKE, fakeCircle, fakeDonut, fixedMarksBut, fromDrill, G1, G2, GAPS, guide, gustsFrom, hit, inOrder, inStack, jump, jumpParty, mark, NONTANK, numAt, numbered, PAIRED, PUDDLE_PIECES, PUDDLES, pairDrawn, pairsAt, path, proteans, puddle, puddlesOf, RAIDWIDE, rect, ring, STILL, say, sceneParty, show, spotTags, spreadHits, stackedMarks, stackHit, TANKS_APART, TANKS_TOGETHER, tag, target, ultPart, ultSet, VOID_2_AT, VOID_2_BOSS, VOID_2_FRONT, VOID_2_JUMP, VOID_2_NORTH, VOID_RESULTS, type Who, weapons, you, youAt, youIn } from "./helpers";

/** Raw Steel Trophy's axe, for the six who spread. */
function rawAxePic(s: SlotName): Picture { const d = fromDrill("m-raw-axe", s), co = AXE_SPREAD_SPOTS[otherLightParty(s)];
    // On the other light party's spot for your role, a step to its side: their spread and yours
    // both hit you both.
    const onThem = [...AXE_SPREAD.filter(o => !(o.t === "mark" && o.l === s)), you(s, [co[0] - 7, co[1]])];
    const south = cluster([50, 66], NONTANK, 3), front = cluster([50, 14], NONTANK, 3);
    return {...d, options:[
      hit(youIn(s, d.zone), d.hits), show([rawSteelBuster(AXE_TANKS), ...spreadHits(onThem, rawSteelImpact), ...onThem]),
      show([...spreadHits(south), ...south]), show([...spreadHits(front), ...front])]};
}
/** Raw Steel Trophy's axe, for a tank: you stack with the other tank in front for the Shared Tank Buster. */
function tankAxePic(s: SlotName): Picture {
  const d = fromDrill("m-raw-axe", s), far: Point = [50, 92], south = [...cluster([50, 66], NONTANK, 3), you(s, [61.5, 66])];
  const others = (marks: Overlay[]): Overlay[] => marks.filter(o => !(o.t === "mark" && o.l === s));
  const mine = s === "MT" ? TANKS_APART[0] : TANKS_APART[1], apart: Point = mine.t === "mark" ? [mine.x, mine.y] : CENTER;
  return {...d, options:[
    hit(youIn(s, d.zone), d.hits),
    // Spread far out like the party: the other tank takes the whole buster alone.
    show([rawSteelBuster(AXE_TANKS), rawSteelImpact(far), ...others(TANKS_TOGETHER), you(s, far)], [circle(far, 6)]),
    show([stackHit(south), ...south]),
    show([rawSteelBuster(apart), rawSteelBuster(TANK_SPOT_OTHER(s)), ...others(TANKS_APART), you(s, apart)])]};
}
/** The other tank's Raw Steel scythe spot, for a picture where the tanks stand apart. */
const TANK_SPOT_OTHER = (s: SlotName): Point => s === "MT" ? [63, 36] : [37, 36];

/** The Learn pictures of Phase 1, by question id. */
export const PHASE1_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  "k-raw-first": s => { const d = fromDrill("m-raw-scythe", s), north = cluster([50, 35], NONTANK, 3), all = clockRing(33);
    // The tanks' spots are part of the answer, so they show only after it.
    return {overlays:heldWeapon("scythe"), boss:d.boss, after:[...d.overlays.filter(o => o.t === "mark"), ...d.hits, ...cluster([50, 66], NONTANK, 3)], answer:d.answer, options:[
      show([...SCYTHE_CLEAVES, ...TANKS_APART, ...cluster([50, 66], NONTANK, 3)]),
      show([...AXE_HITS, ...TANKS_TOGETHER, ...AXE_SPREAD]),
      show([...proteans(CENTER, all), ...all]),
      show([tankCone(CENTER, 317), tankCone(CENTER, 43), sharedCone(CENTER, 0), ...TANKS_APART, ...north])]}; },
  "k-raw-axe": s => partyOf(s).role === "Tank" ? tankAxePic(s) : rawAxePic(s),
  "k-raw-second": s => { const d = fromDrill("m-raw-scythe", s);
    return {overlays:[tag(50, 8, "0:18 WAS AXE")], boss:d.boss, before:[tag(...HELD_TAG, "?")], after:[...d.overlays, ...d.hits, ...cluster([50, 66], NONTANK, 3)], answer:d.answer, options:[
      show([...SCYTHE_CLEAVES, ...heldWeapon("scythe"), ...TANKS_APART]),
      show([...AXE_HITS, ...heldWeapon("axe"), ...TANKS_TOGETHER, ...AXE_SPREAD]),
      show([tag(...HELD_TAG, "AXE OR SCYTHE")]),
      show([...swordCross(CENTER, [0, -1]), ...heldWeapon("sword")])]}; },
  // The reverse of k-raw-second: the first was a scythe, so the second is the axe.
  "k-raw-second-axe": s => { const d = fromDrill("m-raw-axe", s);
    return {overlays:[tag(50, 8, "0:18 WAS SCYTHE")], boss:d.boss, before:[tag(...HELD_TAG, "?")], after:[...d.overlays, ...(d.after ?? [])], answer:d.answer, options:[
      show([...AXE_HITS, ...heldWeapon("axe"), ...TANKS_TOGETHER, ...AXE_SPREAD]),
      show([...SCYTHE_CLEAVES, ...heldWeapon("scythe"), ...TANKS_APART]),
      show([tag(...HELD_TAG, "AXE OR SCYTHE")]),
      show([...swordCross(CENTER, [0, -1]), ...heldWeapon("sword")])]}; },
  "k-first-weapon": s => { const R = buildJumpSet(s, faceApproach(weapons([[315, "scythe"], [90, "axe"], [180, "sword"]]))), W = R.W;
    return {overlays:R.overlays, boss:R.states[0], after:inOrder(W, [0, 1, 2]), answer:[circle(W[0].p, 9)], options:[
      show(inOrder(W, [0, 1, 2]), [circle(W[0].p, 9)]),
      show([...path([W[2].p]), numAt(W[2], "1"), say("ALWAYS THE SWORD FIRST", 8)], [circle(W[2].p, 9)]),
      show([mark(66, 42, "MT", "T"), ...inOrder(W, [1, 0, 2])], [circle(W[1].p, 9)]),
      show(W.map(w => numAt(w, "?")))]}; },
  "k-sword": s => { const j = jump(s, "sword", 270), around = clockRing(14, j.at, j.b.f ?? 0), mid = cluster(CENTER);
    return {...j.fig, options:[hit(youIn(s, j.zone, j.stand), j.hits), hit(youIn(s, j.zoneOther, j.standOther), j.hits),
      show([...proteans(j.at, around), ...around]), show([axeHit(j.at), stackHit(mid), ...mid])]}; },
  "k-axe": s => { const j = jump(s, "axe", 90), mid = cluster(zoneCenter(j.zone)), spread = clockRing(14, j.at, j.b.f ?? 0);
    const lp = [cluster([62, 30], G1, 2), cluster([62, 70], G2, 2)], close = cluster([66, 50], ALL, 2);
    return {...j.fig, options:[
      // The drill's own hits: the axe's circle and its Party Stack in the middle.
      show([...j.hits, ...mid], [j.zone]), show([...spreadHits(spread), ...spread]),
      show([...lp.map(g => stackHit(g)), ...lp.flat()]), show([fakeDonut(j.at, FAKE.axeDonut), stackHit(close), ...close])]}; },
  "k-scythe": s => { const j = jump(s, "scythe", 180), lp = cluster([30, 66], byLp(s, G1, G2), 2);
    return {...j.fig, options:[hit(youIn(s, j.zone), j.hits), hit(youIn(s, j.zoneOther), j.hits),
      hit(youAt(s, [50, 8]), [fakeCircle(j.at, FAKE.circle)]), show([stackHit(lp), ...lp])]}; },
  "k-void": s => { const mine = ALL.findIndex(w => w[0] === s), edge = at(22.5 + mine * 45, 40), spread = ring(ALL, 40, 22.5, 45), stack = cluster([50, 36]);
    return {overlays:[], boss:BOSS, after:PUDDLES.map((p, i) => tag(p[0], p[1], String(i + 1))), answer:PUDDLES.map(p => circle(p, PUDDLE_R)), options:[
      show([...PUDDLE_PIECES, ...PUDDLES.map((p, i) => tag(p[0], p[1], String(i + 1)))]),
      show([...spreadHits(spread), puddle(edge), ...spread, say("3 PUDDLES ON ONE SPOT", 8)]),
      show([puddle([50, 36]), stackHit(stack), ...stack, say("3 PUDDLES UNDER THE STACK", 94)]),
      show([...([[50, 30], [68, 50], [50, 70]] as Point[]).flatMap((p, i) => [puddle(p), tag(p[0], p[1], String(i + 1))])])]}; },
  "k-void-target": s => { const me = inStack(slotName({lp:partyOf(s).lp, role:"Healer"})), stackOn = (l: string): Overlay[] => [crushingComet(inStack(l)), target(inStack(l))];
    return {overlays:[...PUDDLE_PIECES, ...stackedMarks], boss:BOSS, after:[...stackOn(slotName({lp:partyOf(s).lp, role:"Healer"})), tag(68, 83, "STACK ON A HEALER")], answer:[circle(me, 5)], options:[
      show([...stackOn(slotName({lp:partyOf(s).lp, role:"Healer"})), tag(68, 83, "STACK")]),
      show([...stackOn("MT"), tag(68, 83, "STACK")]),
      show([...stackOn("R1"), tag(68, 83, "STACK, RANDOM DPS")]),
      show([...spreadHits(stackedMarks), ...ALL.map(([l]) => target(inStack(l))), tag(68, 83, "8 STACKS")])]}; },
  "k-void-spread": s => { const open = (): Picture => { const gaps = cometSpread(s)(VOID_RESULTS), spreadWith = (p: Point): Overlay[] => spreadHits([...FIXED_SPREAD_MARKS, you(s, p)]);
      // Every puddle went off before Comet, so none is drawn.
      return {overlays:FIXED_SPREAD_MARKS, boss:BOSS, after:[...spreadWith(zoneCenter(gaps)), you(s, zoneCenter(gaps))], answer:[gaps], options:[
        hit(youIn(s, gaps), spreadWith(zoneCenter(gaps))), hit(youAt(s, [37, 71]), spreadWith([37, 71])),
        show([stackHit(stackedMarks), ...stackedMarks]), hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)])]}; };
    // A tank's or a melee's spot is fixed. The other fixed spots show without yours; an open gap is the wrong answer.
    const fixed = (): Picture => { const mine = fromDrill("m-void", s, "spread", 4), gap = cometSpread("H1")(VOID_RESULTS), others = FIXED_SPREAD_MARKS.filter(o => !(o.t === "mark" && o.l === s));
      const spreadWith = (p: Point): Overlay[] => spreadHits([...others, you(s, p)]), me = zoneCenter(mine.zone);
      return {overlays:others, boss:BOSS, after:[...spreadWith(me), you(s, me)], answer:[mine.zone], options:[
        hit(youIn(s, mine.zone), spreadWith(me)), hit(youIn(s, gap), spreadWith(zoneCenter(gap))),
        show([stackHit(stackedMarks), ...stackedMarks]), hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.voidDonut)])]}; };
    return byRole(s, {Healer:open, Ranged:open, Melee:fixed, Tank:fixed})(); },
  "k-void-sprint": s => { const R = buildJumpSet(s, faceApproach(weapons([[180, "scythe"]])));
    const open = byRole(s, {Healer:() => cometSpread(s)(VOID_RESULTS), Ranged:() => cometSpread(s)(VOID_RESULTS), Melee:() => fromDrill("m-void", s, "spread", 4).zone, Tank:() => fromDrill("m-void", s, "spread", 4).zone})(), lb = zoneCenter(open);
    const waitAt = bySlot<Point>(s, {H1:[83, 50], H2:[50, 17], M1:[17, 50], M2:[83, 50], R1:[50, 83], R2:[50, 17], MT:[17, 50], OT:[83, 50]});
    return {overlays:[...R.overlays, ...fixedMarksBut(s, FIXED_SPREAD_MARKS)], boss:STILL, after:[spreadHit(lb), you(s, lb), guide(lb, R.W[0].p)], answer:[open],
      note:"Example: the first weapon of the second set is a scythe in the south.", options:[
        show([spreadHit(lb), you(s, lb), guide(lb, R.W[0].p)], [open]),
        show([spreadHit(waitAt), you(s, waitAt), say("WAIT FOR HIS FACING", 8)], [open]),
        youAt(s, [70, 44]),
        show([RAIDWIDE, ...stackedMarks, say("MITIGATE, STAY PUT", 8)])]}; },
  "k-assault-2": s => { const R = buildJumpSet(s, faceApproach(weapons([[135, "scythe"], [270, "axe"], [0, "sword"]]))), W = R.W;
    return {overlays:R.overlays, boss:STILL, after:inOrder(W, [0, 1, 2]), answer:[circle(W[0].p, 9)], options:[
      show(inOrder(W, [0, 1, 2]), [circle(W[0].p, 9)]),
      show([...inOrder(W, [1, 2, 0]), say("THE ONE HE FACED IN SET 1", 94)], [circle(W[1].p, 9)]),
      show(inOrder(W, [2, 1, 0]), [circle(W[2].p, 9)]),
      show([you(s, [24, 33]), ...path([W[1].p]), numAt(W[1], "1")], [circle(W[1].p, 9)])]}; },
  "k-void-2-start": s => { const sc = voidAgain(s, true, VOID_2_BOSS), first = sc.steps[0].z, ps = puddlesOf(sc);
    if(!first) throw new Error("the first puddle step has no zone");
    return {overlays:[VOID_2_JUMP, tag(50, 8, "BOSS ON THE THIRD WEAPON")], boss:VOID_2_BOSS, after:numbered(ps), answer:[first], options:[
      show(numbered(ps), [first]),
      youAt(s, VOID_2_NORTH, 5, [puddle(VOID_2_NORTH)]),
      youAt(s, FIRST_PUDDLE, 5, [puddle(FIRST_PUDDLE)]),
      youAt(s, VOID_2_FRONT, 5, [puddle(VOID_2_FRONT)])]}; },
  // Every puddle went off before Comet, so the spread draws none. The stack still shows them, as
  // a guide to its spot.
  "k-void-2": s => { const sc = voidAgain(s, true, VOID_2_BOSS), spread = sc.steps[3], gaps = stepZone(spread, VOID_RESULTS), marks = fixedMarksBut(s, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if(!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(s, false, VOID_2_BOSS), ps = puddlesOf(stackSc), stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if(!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)), pairs = pairsAt(GAPS), me = you(s, zoneCenter(gaps));
    return {overlays:[VOID_2_JUMP, tag(50, 8, "FIRST ENDED: STACK")], boss:VOID_2_BOSS, after:[tag(50, 94, "SECOND ENDS: SPREAD"), ...spreadHits([...marks, me]), ...marks, me], answer:[gaps], options:[
      show([...spreadHits([...marks, me]), ...marks, me], [gaps]),
      show([...ps.map(p => puddle(p)), stackHit(stacked), ...stacked]),
      show([...pairs.map(p => stackHit(p)), ...pairs.flat()]),
      show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT", "T"), target(VOID_2_FRONT), say("TANK BUSTER", 94)])]}; },
  // The reverse of k-void-2: the first ended with a spread, so the second ends with the stack.
  "k-void-2-stack": s => { const sc = voidAgain(s, true, VOID_2_BOSS), spread = sc.steps[3], gaps = stepZone(spread, VOID_RESULTS), marks = fixedMarksBut(s, spreadMarks(VOID_2_AT, VOID_2_BOSS.f ?? 0));
    if(!gaps) throw new Error("the spread step has no zone");
    const stackSc = voidAgain(s, false, VOID_2_BOSS), ps = puddlesOf(stackSc), stackZone = stepZone(stackSc.steps[3], asDrops(ps));
    if(!stackZone) throw new Error("the stack step has no zone");
    const stacked = cluster(zoneCenter(stackZone)), pairs = pairsAt(GAPS), me = you(s, zoneCenter(gaps)), stack = [...ps.map(p => puddle(p)), stackHit(stacked), ...stacked];
    return {overlays:[VOID_2_JUMP, tag(50, 8, "FIRST ENDED: SPREAD")], boss:VOID_2_BOSS, after:[tag(50, 94, "SECOND ENDS: STACK"), ...stack], answer:[stackZone], options:[
      show(stack, [stackZone]),
      show([...spreadHits([...marks, me]), ...marks, me]),
      show([...pairs.map(p => stackHit(p)), ...pairs.flat()]),
      show([fakeCircle(VOID_2_FRONT, FAKE.buster), mark(...VOID_2_FRONT, "MT", "T"), target(VOID_2_FRONT), say("TANK BUSTER", 94)])]}; },
  // The pairs at their wtfdig spots. The tank and melee pairs stand on waymarks D and B, so they
  // show as their stack only, and the waymarks stay readable.
  "k-dance": s => { const d = fromDrill("m-dance", s), pairs = [cluster(DANCE_PAIRS.H1, PAIRED.slice(4, 6), 2), cluster(DANCE_PAIRS.H2, PAIRED.slice(6, 8), 2)];
    const tankPairs = [eyeOfTheHurricane(DANCE_PAIRS.MT), eyeOfTheHurricane(DANCE_PAIRS.OT)];
    return {overlays:[tag(50, 8, "DANCE OF DOMINATION")], boss:d.boss, after:[RAIDWIDE, ...d.overlays, ...bySlot(s, {H1:pairs[0], H2:pairs[1], M1:cluster(pairDrawn(DANCE_PAIRS.MT), PAIRED.slice(0, 2), 1), M2:cluster(pairDrawn(DANCE_PAIRS.OT), PAIRED.slice(2, 4), 1), R1:pairs[0], R2:pairs[1],
      MT:cluster(pairDrawn(DANCE_PAIRS.MT), PAIRED.slice(0, 2), 1), OT:cluster(pairDrawn(DANCE_PAIRS.OT), PAIRED.slice(2, 4), 1)}), tag(50, 16, "7 HITS, THEN PAIRS")], answer:d.answer, options:[
      show([RAIDWIDE, ...d.hits, ...tankPairs, ...pairs.map(p => stackHit(p)), ...pairs.flat(), tag(50, 16, "7 RAIDWIDES, THEN PAIRS")]),
      show([fakeCircle([50, 36], FAKE.buster), mark(50, 36, "MT", "T"), target([50, 36]), tag(50, 16, "ONE TANK BUSTER")]),
      show([RAIDWIDE, tag(50, 16, "PARTY TO 1 HP")]),
      show([...d.overlays, tag(50, 16, "NO DAMAGE")])]}; },
  // The lines are turned so the open side is east. Then "new north" lands on a different side for each answer.
  "k-dance-north": s => { const lines = fromDrill("m-dance", s).overlays.map(o => rotOverlay(o, 3)), open = rect(88, 12, 100, 88);
    const north = (p: Point): Overlay => tag(p[0], p[1], "NEW NORTH"), south = (p: Point): Overlay => tag(p[0], p[1], "NEW SOUTH");
    return {overlays:lines, boss:{x:50, y:50, f:180}, after:[north([11, 50]), south([89, 50])], answer:[open], options:[
      show([north([11, 50]), south([89, 50])], [open]),
      show([north([50, 6]), south([50, 94])]),
      show([north([50, 94]), south([50, 6])]),
      show([north([17, 6])])]}; },
  "k-dance-pair": s => { const d = fromDrill("m-dance", s), d2 = fromDrill("m-dance", otherLightParty(s));
    const partner: Who = bySlot<Who>(s, {H1:["R1", "D"], H2:["R2", "D"], M1:["MT", "T"], M2:["OT", "T"], R1:["H1", "H"], R2:["H2", "H"], MT:["M1", "D"], OT:["M2", "D"]});
    /** You and your pair partner at spot p, with the pair stack on you both. */
    const pair = (p: Point, z: ZoneShape, who: Who = partner): Preview => { const q = pairDrawn(p), two = cluster(q, [[s, markRole(partyOf(s).role)], who], q === p ? 2 : 1); return show([stackHit(two), ...two], [z]); };
    const own = zoneCenter(d.zone), oth = zoneCenter(d2.zone), all = ring(ALL, 9, 0, 45);
    // The third answer: a healer's goes to the tank's spot, a melee's to the healer's outer spot, a
    // ranged's to the tank's inner spot.
    const third = bySlot<[Point, Who]>(s, {H1:[[62, 50], ["MT", "T"]], H2:[[62, 50], ["MT", "T"]], M1:[DANCE_PAIRS.H1, ["R1", "D"]], M2:[DANCE_PAIRS.H2, ["R2", "D"]],
      R1:[DANCE_PAIRS.MT, ["MT", "T"]], R2:[DANCE_PAIRS.OT, ["OT", "T"]], MT:[DANCE_PAIRS.H1, ["H1", "H"]], OT:[DANCE_PAIRS.H2, ["H2", "H"]]});
    return {...d, after:[...d.hits, you(s, pairDrawn(own))], options:[pair(own, d.zone), pair(oth, d2.zone), pair(third[0], circle(third[0], 6), third[1]), show([stackHit(all), ...all], [circle(CENTER, 13)])]}; },
  "k-charyb": () => { const mt = at(22.5, 20);
    return {overlays:ring(ALL, 20, 22.5, 45), boss:BOSS, after:[say("EVERYONE AT 1 HP", 8)], options:[
      show([say("EVERYONE AT 1 HP", 8)]), show([fakeCircle(mt, FAKE.buster), target(mt), say("THE TANK DIES", 8)]),
      show([fakeCircle(mt, FAKE.buster), target(mt), say("TANK BUSTER", 8)]), show([say("NOTHING HAPPENS", 8)])]}; },
  "k-ult-spawn": s => { const R = ultSet(s), cw: Array<[number, string]> = [[315, "2"], [90, "3"], [180, "4"], [270, "5"], [0, "6"]];
    return {overlays:ultPart(s, i => i === 0), boss:STILL, after:ultPart(s, i => i > 0), answer:[circle(R.W[1].p, 9)], options:[
      show(spotTags(cw), [circle(at(315, 29), 7)]),
      show(spotTags([[45, "2"], [270, "3"], [180, "4"], [90, "5"], [0, "6"]]), [circle(at(45, 29), 7)]),
      show(spotTags([[60, "?"], [110, "?"], [250, "?"], [300, "?"], [20, "?"]], false)),
      show([...spotTags(cw, false), say("ALL SIX AT ONCE", 8)])]}; },
  // Each tornado cones its two closest players, so a bait draws a cone from that tornado to you.
  "k-ult-tornado": s => { const d = fromDrill("m-tornado", s), d2 = fromDrill("m-tornado", otherLightParty(s));
    const own = bySlot<Point>(s, {H1:[20, 50], H2:[80, 50], M1:[20, 50], M2:[50, 84], R1:[50, 16], R2:[80, 50], MT:[50, 16], OT:[50, 84]}), oth = bySlot<Point>(s, {H1:[80, 50], H2:[20, 50], M1:[50, 84], M2:[20, 50], R1:[80, 50], R2:[50, 16], MT:[50, 84], OT:[50, 16]});
    // The third answer: the north tornado's west side, or for a ranged the south one's west side.
    const [third, from] = byRole<[Point, Point]>(s, {Healer:[[40, 16], [50, 16]], Melee:[[40, 16], [50, 16]], Ranged:[[40, 84], [50, 84]], Tank:[[40, 16], [50, 16]]});
    return {...d, options:[hit(youIn(s, d.zone), gustsFrom(own)), hit(youIn(s, d2.zone), gustsFrom(oth)),
      hit(youAt(s, third, 6.5), gust(from, third)), youAt(s, [57, 57], 9)]}; },
  "k-ult-touch": s => { const d = fromDrill("m-tornado", s), me = zoneCenter(d.zone);
    // Your tornado: the one you bait.
    const into = TORNADO_BAITS.find(b => [b.support, b.dps].some(q => q[0] === me[0] && q[1] === me[1]))?.tornado;
    if(!into) throw new Error("no tornado has its bait at " + me.join(","));
    // The words go on the side of the tornado away from your mark and from the waymarks: below it
    // for H1 and R2, above it for H2 and M1, west of it for M2 (waymark C is above the south
    // tornado), east of it for R1 (waymark A is below the north one).
    const [first, second] = bySlot<[Point, Point]>(s, {H1:[[0, 9], [0, 14]], H2:[[0, -9], [0, -14]], M1:[[0, -9], [0, -14]], M2:[[-17, -2.5], [-17, 2.5]], R1:[[17, -2.5], [17, 2.5]], R2:[[0, 9], [0, 14]], MT:[[-17, -2.5], [-17, 2.5]], OT:[[17, -2.5], [17, 2.5]]});
    const near = (a: string, b?: string): Overlay[] => [tag(into[0] + first[0], into[1] + first[1], a), ...(b ? [tag(into[0] + second[0], into[1] + second[1], b)] : [])];
    // After the answer, your tornado's cones on its two baits show what the green spot is for.
    return {overlays:[...d.overlays, you(s, me), guide(me, into)], boss:d.boss, after:[...gustsFrom(into), ...near("KNOCKBACK", "DAMAGE DOWN")], answer:d.answer,
      note:"The green spot is where you bait: at the edge of your tornado, not in it.", options:[
        show(near("KNOCKBACK", "DAMAGE DOWN")), show(near("NOTHING HAPPENS")), show(near("YOU DIE")), show(near("YOU GET HEALED"))]}; },
};

/** Where the other players stand on the answer pictures of Phase 1 (see PARTY_OF in index.ts). */
export const PHASE1_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-dance": s => fromDrill("m-dance", s).party ?? {},
  "k-sword": s => jumpParty(s, "sword", 270),
  "k-axe": s => jumpParty(s, "axe", 90),
  "k-scythe": s => jumpParty(s, "scythe", 180),
  "k-void": s => around(s, PUDDLES[2]),
  "k-void-spread": s => sceneParty(voidAgain(s, true, BOSS), 3),
  "k-void-sprint": s => sceneParty(voidAgain(s, true, BOSS), 3),
  "k-void-2": s => sceneParty(voidAgain(s, true, VOID_2_BOSS), 3),
  "k-void-2-start": s => sceneParty(voidAgain(s, true, VOID_2_BOSS), 0),
  "k-ult-touch": s => fromDrill("m-tornado", s).party ?? {},
};
