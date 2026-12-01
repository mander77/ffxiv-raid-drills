// Arena pictures for the Mechanics questions. Each one shows the setup. Before you lock in an
// answer, you can see each answer drawn on it, correct or incorrect, in one neutral colour, together
// with the boss attack that answer assumes: a spread draws one AoE on each player, a stack one
// shared AoE, clock spots draw protean cones, and so on. So the quiz also asks what the boss
// does, not only where you go. After you answer, the picture shows what the mechanic really
// does and the correct spot in green. Where a map drill already draws the same moment, the
// picture is built from that drill, so the two always agree.

import { addVec, angOf, dist, polar, rotOverlay, stepZone, unit, zoneCenter } from "../../../geometry";
import { partyNow, stackedAt, withYouAt } from "../../../lib/partyRoute";
import { withSeed } from "../../../lib/random";
import { restSpot } from "../../../lib/rest";
import { byLp, byRole, bySlot } from "../../../lib/slots";
import { markRole, otherLightParty, partyOf, SLOT_NAMES, slotName } from "../../../party";
import type { Boss, MarkRole, Overlay, Picture, Point, Preview, RectZone, Scene, SlotName, StepResult, Zone, ZoneShape } from "../../../types";
import { ATTACK, axeHit, COMET_R, crushingComet, eyeOfTheHurricane, FLATLINER_KNOCKBACK, fireBreath, flatlinerThrow, fourWayFireball, gust, inYalms, kickTower, lineStack, meteorHit, PLATFORM_X, PUDDLE_R, pairTower, proteanCone, proximityDot, REACH, raidwide, rawSteelBuster, rawSteelImpact, SPREAD_R, sharedCone, soloTower, spreadHit, swordCross, TANK_TOWER_R, TOWER_KNOCKBACK, TOWER_R, tankCone, towerHit, twoWayFireball, voidPuddle, WALL_SECOND_FACING, WALL_SPOTS, wallOfFire } from "./attacks";
import { DRILLS } from "./drills";
import { DANCE_PAIRS } from "./mechanics/dance";
import { CORNER_STAND, ECL_PORTAL, ECL_START, ECL_TOWER_AT, wallSpots } from "./mechanics/ecliptic";
import { BEHIND_ROCK, FIRST_STACK_TANKS, METEOR_ROCKS } from "./mechanics/meteorain";
import { BOSS } from "./mechanics/shared";
import { avalancheScene, firstTowerEnd, firstTowersScene, homeSide, lineupPlan, markerCorner, otherEnd, otherSide, platformZone, portalAt, portalLinePortals, portalLines, portalsOf, SPLIT_INNER, SPLIT_TOWER, type SplitEnd, type SplitSide, splitRound, splitTowers } from "./mechanics/split";
import { behind, buildOrbital, cometSpread, FIRE_AND_FURY, FIRST_PUDDLE, FIXED_SPREAD_MARKS, nextPuddle, otherHealer, spreadMarks, voidAgain } from "./mechanics/void";
import { AXE_SPREAD_SPOTS, AXE_TANKS, atAngle, buildJumpSet, CLOCK, faceApproach, HELD_TAG, heldWeapon, type JumpWeapon, type JumpWeaponType, SCYTHE_CLEAVES, TORNADO_BAITS } from "./mechanics/weapons";

type Who = [string, MarkRole];
const tag = (x: number, y: number, s: string): Overlay => ({t:"tag", x, y, s});
const mark = (x: number, y: number, l: string, r: MarkRole): Overlay => ({t:"mark", x, y, l, r});
const target = (p: Point): Overlay => ({t:"target", x:p[0], y:p[1]});
const guide = (a: Point, b: Point): Overlay => ({t:"guide", x:a[0], y:a[1], x2:b[0], y2:b[1]});
/** A tether from its portal to a player. */
const tether = (portal: Point, p: Point): Overlay => ({t:"tether", x:portal[0], y:portal[1], x2:p[0], y2:p[1]});
/** An Ecliptic Stampede tether: no source gives its stretch distance, so it never shows as stretched. */
const eclTether = (portal: Point, p: Point): Overlay => ({t:"tether", x:portal[0], y:portal[1], x2:p[0], y2:p[1], fixed:true});
/** The four Ecliptic Stampede tether portals, in the middle of each wall. */
const eclPortals = (): Overlay[] => Object.entries(ECL_PORTAL).map(([w, [x, y]]): Overlay => ({t:"portal", x, y, vert:w === "north" || w === "south"}));
const puddle = voidPuddle;
const circle = (c: Point, r: number): ZoneShape => ({c, r});
// TS note: the return type is RectZone, not the wider ZoneShape, so a rectangle can also go
// where only a Zone fits (youIn takes a Zone, and a polygon is not one).
const rect = (x0: number, y0: number, x1: number, y1: number): RectZone => ({rect:[x0, y0, x1, y1]});
/** The point r units from c, a degrees clockwise from north. */
const at = polar;
/** A throw whose distance no source gives: one knockback arrow to the spot the picture chooses. */
const thrown = ATTACK.thrown;
/** A line of text on the map, for answers that are not a place. */
const say = (text: string, y = 94): Overlay => tag(50, y, text);
/** The boss with no facing arrow. */
const STILL: Boss = {x:50, y:50, f:null};
const CENTER: Point = [50, 50];

/* ---------- the party ---------- */
const ALL: Who[] = [["MT", "T"], ["OT", "T"], ["M1", "D"], ["M2", "D"], ["H1", "H"], ["H2", "H"], ["R1", "D"], ["R2", "D"]];
const TANKS = ALL.slice(0, 2), NONTANK = ALL.slice(2);
const G1: Who[] = [["MT", "T"], ["H1", "H"], ["M1", "D"], ["R1", "D"]], G2: Who[] = [["OT", "T"], ["H2", "H"], ["M2", "D"], ["R2", "D"]];
/** Everyone but the healers, who are busy with their own markers. */
const NO_HEALERS: Who[] = ALL.filter(([l]) => l[0] !== "H");
/** Pairs: a support with a DPS. */
const PAIRED: Who[] = [["MT", "T"], ["M1", "D"], ["OT", "T"], ["M2", "D"], ["H1", "H"], ["R1", "D"], ["H2", "H"], ["R2", "D"]];
/** Role marks packed in rows of `cols` around c: a stack. */
function cluster(c: Point, who: Who[] = ALL, cols = 4): Overlay[] {
  const rows = Math.ceil(who.length / cols), gap = 5.6;
  return who.map(([l, r], i) => {
    const row = Math.floor(i / cols), n = Math.min(cols, who.length - row * cols);
    return mark(c[0] + (i % cols - (n - 1) / 2) * gap, c[1] + (row - (rows - 1) / 2) * gap, l, r);
  });
}
// TS note: `mark(...at(a, r, c), l, role)` spreads the Point tuple into the x and y parameters.
// TypeScript allows it because it knows a Point has exactly two numbers.
/** Role marks on a ring of radius r around c, from angle a0, `step` degrees apart. */
const ring = (who: Who[], r: number, a0 = 0, step = 360 / who.length, c: Point = CENTER): Overlay[] =>
  who.map(([l, role], i) => mark(...at(a0 + i * step, r, c), l, role));
/** Everyone on their clock spot, r units from c, for a boss facing f (degrees clockwise from north). */
const clockRing = (r: number, c: Point = CENTER, f = 0): Overlay[] => ALL.map(([l, role]) => mark(...at(f + CLOCK[l], r, c), l, role));
/** The pairs, two marks side by side at each spot. */
const pairsAt = (spots: Point[]): Overlay[][] => spots.map((p, i) => cluster(p, PAIRED.slice(i * 2, i * 2 + 2), 2));

/* ---------- the boss attacks an answer assumes ---------- */
const RAIDWIDE = raidwide();
/* Made-up attacks, drawn only in incorrect answers. They are not in the fight, so BossMod has no
   size for them: these sizes, in yalms, are the app's choice. The real sizes are in attacks.ts.
   `reach` is how far a made-up line or donut runs: past the arena's edge. */
const FAKE = {buster:2.8, platformBuster:2.4, circle:14, bigCircle:16, smallCircle:3.6, axeDonut:7.2, voidDonut:4.4, tripleDonut:4.8, line:4, reach:60};
/** A made-up circle, r yalms. */
const fakeCircle = (c: Point, r: number): Overlay => ATTACK.circle(c, r);
/** A made-up donut, safe within `inner` yalms of c. */
const fakeDonut = (c: Point, inner: number): Overlay => ATTACK.donut(c, inner, FAKE.reach);
/** A made-up line from the boss in the middle through `to`. */
const fakeLine = (to: Point): Overlay => ATTACK.line(CENTER, angOf([to[0] - CENTER[0], to[1] - CENTER[1]]), FAKE.reach, FAKE.line);
/** Where the role marks in a list stand. */
const spotsOf = (os: Overlay[]): Point[] => os.flatMap((o): Point[] => o.t === "mark" ? [[o.x, o.y]] : []);
/** A spread: one AoE on every player, a spread's size unless `hit` draws another. */
const spreadHits = (os: Overlay[], hit = spreadHit): Overlay[] => spotsOf(os).map(p => hit(p));
/** A stack: one AoE that the whole group shares, centered on the group, never smaller than the
    6-yalm stack. It grows to cover the group, `pad` units past the farthest player. */
function stackHit(os: Overlay[], pad = 4.5): Overlay {
  const ps = spotsOf(os), c: Point = [ps.reduce((n, p) => n + p[0], 0) / ps.length, ps.reduce((n, p) => n + p[1], 0) / ps.length];
  return ATTACK.circle(c, inYalms(Math.max(SPREAD_R, Math.max(0, ...ps.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))) + pad)));
}
/** Proteans: a cone from `from` toward every player. */
const proteans = (from: Point, os: Overlay[]): Overlay[] => spotsOf(os).map(p => proteanCone(from, angOf([p[0] - from[0], p[1] - from[1]])));

/** Powerful Gust from one tornado: its cones on its two baits. */
function gustsFrom(t: Point): Overlay[] {
  const b = TORNADO_BAITS.find(x => x.tornado[0] === t[0] && x.tornado[1] === t[1]);
  if(!b) throw new Error("no tornado at " + t.join(","));
  return [...gust(t, b.support), ...gust(t, b.dps)];
}

/* ---------- answer previews ---------- */
const show = (pieces: Overlay[], zones: ZoneShape[] = []): Preview => ({pieces, zones});
/** A preview with the attack it assumes drawn under it. */
const hit = (p: Preview, attack: Overlay[]): Preview => ({pieces:[...attack, ...p.pieces], zones:p.zones});
/** The fixed Comet spread marks, less your own: a melee's own mark is you. */
const fixedMarksBut = (s: SlotName, marks: Overlay[]): Overlay[] => marks.filter(o => !(o.t === "mark" && o.l === s));
/** Where a pair on a tank's Dance of Domination spot shows: a little in from waymark D or B, so
    the marks do not cover it. The app's choice; the correct area stays on the spot. */
const pairDrawn = (p: Point): Point => p[1] === 50 && p[0] < 30 ? [p[0] + 4.5, p[1]] : p[1] === 50 && p[0] > 70 ? [p[0] - 4.5, p[1]] : p;
/** Your spot at the boss's side on the Orbital Omen card: light party 1 west, light party 2 east. */
const orbitalSide = (s: SlotName): Point => byLp(s, [36, 52], [64, 52]);
/** The example quadrant of the card on towers 2 and 3: your first tower's platform, at its other end. */
const towers23Example = (s: SlotName): {side: SplitSide; end: SplitEnd} => ({side:homeSide(s), end:otherEnd(firstTowerEnd(s))});
/** The tethered player on an Arena Split example: your light party's tank, or for a tank, its ranged. */
const tetheredMark = (s: SlotName, p: Point): Overlay => partyOf(s).role === "Tank" ? mark(...p, byLp(s, "R1", "R2"), "D") : mark(...p, byLp(s, "MT", "OT"), "T");
/** Your own mark. */
const you = (s: SlotName, p: Point): Overlay => mark(p[0], p[1], s, markRole(partyOf(s).role));
/** You at p, with that spot circled. */
const youAt = (s: SlotName, p: Point, r = 5, more: Overlay[] = []): Preview => show([you(s, p), ...more], [circle(p, r)]);
/** You in zone z: at `p` when the zone has a best spot (see Step.stand), else at its shown spot. */
const youIn = (s: SlotName, z: Zone, p?: Point): Preview => show([you(s, p ?? zoneCenter(z))], [z]);

/** The drills whose pictures still draw the players the drill drew before (see fromDrill): from
    the start, and for some after the answer too. */
const LEGACY_MARKS: Record<string, {after: boolean}> = {"m-raw-axe":{after:true}, "m-raw-scythe":{after:true}};

/** One step of a map drill as a picture: its floor, boss and pieces, then what it hits and its
    answer zone, with you on your spot (on top of the boss's ring, which can cover a close spot). */
function fromDrill(id: string, s: SlotName, v: string | null = null, k = 0): Picture & {zone: Zone; hits: Overlay[]} {
  const m = DRILLS.find(x => x.id === id);
  if(!m) throw new Error("missing drill " + id);
  const sc = m.build(s, v), st = sc.steps[k];
  if(!st.z) throw new Error(id + " step " + k + " has no fixed zone");
  // `hits` is what the step hits, without you, for previews that draw their own players.
  const hits = st.reveal ?? [];
  // Raw Steel Trophy's pictures keep the players its drill drew before the whole party came in:
  // the players with a start spot from the start, and those with a spot of their own after the
  // answer. The other pictures draw their own players.
  const legacy = LEGACY_MARKS[id];
  const start = !legacy ? [] : Object.entries(sc.party?.start ?? {}).map(([l, p]) => mark(p[0], p[1], l, markRole(partyOf(l as SlotName).role)));
  const placed = !legacy?.after ? [] : Object.entries(st.party ?? {}).flatMap(([l, p]) => p === "you" || l in (sc.party?.start ?? {}) ? [] : [mark(p[0], p[1], l, markRole(partyOf(l as SlotName).role))]);
  // The other players after the step, from a build of its own with a fixed seed, so the picture is
  // the same every time. A drill's random parts move only the others.
  const party = sceneParty(withSeed("picture " + id, () => m.build(s, v)), k);
  return {overlays:[...sc.overlays, ...start], boss:sc.boss ?? sc.bossAt?.(k), split:sc.split, after:[...hits, ...placed, you(s, st.stand ?? zoneCenter(st.z))], answer:[st.z], zone:st.z, hits, party};
}

/** Where the other players stand once steps 0 to k of a scene are answered at their correct spots
    (`youAt` instead for step k, where a picture puts you somewhere else in the zone). */
function sceneParty(sc: Scene, k: number, youAt?: Point): Partial<Record<SlotName, Point>> {
  const results: StepResult[] = [];
  sc.steps.slice(0, k + 1).forEach((st, j) => {
    const z = stepZone(st, results);
    if (!z) return;
    const p = j === k && youAt ? youAt : st.stand ?? zoneCenter(z);
    results.push({p, ok:true, z, drop:st.drop ? p : null});
  });
  return Object.fromEntries(partyNow(sc, 0, results, REACH, COMET_R));
}
/** Everyone else stacked with you at p. */
const around = (s: SlotName, p: Point): Partial<Record<SlotName, Point>> =>
  Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, stackedAt(x, p)]));
/** The other players for one weapon, from the jump set's own step. */
function jumpParty(s: SlotName, type: JumpWeaponType, a: number): Partial<Record<SlotName, Point>> {
  const st = buildJumpSet(s, [{a, p:atAngle(a), type}]).steps[0], me = st.stand ?? (st.z ? zoneCenter(st.z) : CENTER);
  const stack = withYouAt(st, {p:me, z:st.z});
  return Object.fromEntries(Object.entries(st.party ?? {}).map(([x, p]) => [x, p === "you" ? stack.get(x as SlotName) ?? me : p]));
}

/** The boss jumps from the middle to one weapon. `zone` is your spot, `zoneOther` the spot of the
    same role in the other light party,
    and `hits` what the weapon really does. The question names the weapon, so its name tag is
    left out: the boss stands on it anyway. */
function jump(s: SlotName, type: JumpWeaponType, a: number) {
  const W: JumpWeapon[] = [{a, p:atAngle(a), type}], R = buildJumpSet(s, W), st = R.steps[0], b = R.states[1], st2 = buildJumpSet(otherLightParty(s), W).steps[0];
  if(!st.z || !st2.z) throw new Error("a weapon step has no zone");
  // The answer shows you on your spot, on top of the boss's ring: a close spot is under it.
  const fig: Picture = {overlays:[guide(CENTER, [b.x, b.y]), ...R.overlays.filter(o => o.t !== "tag")], boss:b,
    after:[...(st.reveal ?? []), you(s, st.stand ?? zoneCenter(st.z))], answer:[st.z]};
  return {fig, b, at:[b.x, b.y] as Point, zone:st.z, zoneOther:st2.z, hits:st.reveal ?? [], stand:st.stand, standOther:st2.stand};
}

// TS note: Array<[number, JumpWeaponType]> is an array of pairs. Each `[a, type]` in map() unpacks
// one pair, so the code reads like the data.
const weapons = (list: Array<[number, JumpWeaponType]>): JumpWeapon[] => list.map(([a, type]): JumpWeapon => ({a, p:atAngle(a), type}));
/** A second-set weapon, turned `turn` degrees away from lying square across the line to the boss. */
/** A label between weapon w and the boss: its place in the order, or "?". */
const numAt = (w: JumpWeapon, l: string): Overlay => tag(...at(w.a, 16), l);
/** The boss's jumps, from the middle through the given spots in turn. */
const path = (spots: Point[]): Overlay[] => spots.map((p, i) => guide(i ? spots[i - 1] : CENTER, p));
/** Order labels on weapons, given as places in W (order[0] goes first), and his jumps in that order. */
const inOrder = (W: JumpWeapon[], order: number[]): Overlay[] => [...path(order.map(i => W[i].p)), ...order.map((i, n) => numAt(W[i], String(n + 1)))];

/* Ultimate Trophy Weapons, clockwise: the first spawns south and slightly west, the last north. */
const ULT: Array<[number, JumpWeaponType]> = [[200, "sword"], [315, "axe"], [90, "scythe"], [180, "axe"], [270, "sword"], [0, "scythe"]];
const ultSet = (s: SlotName) => buildJumpSet(s, weapons(ULT));
/** The pieces of the weapons whose spawn index passes `keep`, with their order numbers. */
function ultPart(s: SlotName, keep: (i: number) => boolean): Overlay[] {
  const R = ultSet(s);
  return [...R.overlays.filter(o => o.spawn != null && keep(o.spawn)), ...R.W.map((w, i) => numAt(w, String(i + 1))).filter((_o, i) => keep(i))];
}
/** Order labels for weapon spots with no weapon drawn yet ([angle, label] pairs, where the order
    numbers go), and the boss's jumps through those spots after the first weapon (south, slightly west). */
const spotTags = (list: Array<[number, string]>, jumps = true): Overlay[] =>
  [...(jumps ? path([atAngle(200), ...list.map(([a]) => atAngle(a))]).slice(1) : []), ...list.map(([a, l]) => tag(...at(a, 16), l))];

/* Void Stardust: the three puddles at their usual spots, north of the boss and clockwise. The
   drill's own rule (nextPuddle) places the second and third, so the sizes always agree. */
const asDrops = (ps: Point[]): StepResult[] => ps.map(p => ({p, ok:true, z:{c:p, r:5}, drop:p}));
const PUDDLES: Point[] = [1, 2].reduce((ps: Point[]) => [...ps, zoneCenter(nextPuddle(asDrops(ps)))], [FIRST_PUDDLE]);
const PUDDLE_PIECES = PUDDLES.map(p => puddle(p));
const VOID_RESULTS = asDrops(PUDDLES);
/** The party stacked one more step clockwise, just past the third puddle, in max melee: the
    drill's stack spot for these puddles (nextPuddle), moved up a unit so the marks clear waymark C. */
const STACK_SPOT: Point = [48, 66];
const stackedMarks = cluster(STACK_SPOT, ALL);
/** Where a role stands in that stack. */
const inStack = (l: string): Point => { const i = ALL.findIndex(w => w[0] === l), m = stackedMarks[i]; return m.t === "mark" ? [m.x, m.y] : STACK_SPOT; };
/** Pair spots at the four cardinals, just outside the waymarks. */
const GAPS: Point[] = [[50, 15], [86, 50], [50, 85], [14, 50]];

/* Void Stardust (Second Time): the boss stays on the third weapon of the second set. Here he
   jumped from NW to NE, so he faces east. The drill (voidAgain) places the puddles, the spread
   and the stack, so the pictures always agree with it. */
const VOID_2_BOSS: Boss = {x:atAngle(45)[0], y:atAngle(45)[1], f:90};
const VOID_2_AT: Point = [VOID_2_BOSS.x, VOID_2_BOSS.y];
/** His jump onto the third weapon. */
const VOID_2_JUMP = guide(atAngle(315), VOID_2_AT);
/** The first three steps of a Void Stardust scene, each puddle where the drill puts it. */
const puddlesOf = (sc: Scene): Point[] => {
  const ps: Point[] = [];
  for(const i of [0, 1, 2]){
    const z = stepZone(sc.steps[i], asDrops(ps));
    if(!z) throw new Error("a puddle step has no zone");
    ps.push(zoneCenter(z));
  }
  return ps;
};
/** Spots just outside his hitbox, north of him and directly in front of him: incorrect first puddles. */
const VOID_2_OUT = dist(behind(VOID_2_BOSS), VOID_2_AT);
const VOID_2_NORTH: Point = [VOID_2_AT[0], VOID_2_AT[1] - VOID_2_OUT], VOID_2_FRONT: Point = at(90, VOID_2_OUT, VOID_2_AT);
/** How far a puddle's number sits in from its middle, toward the boss, so it stays clear of
    waymark A. The app's choice. */
const NUMBER_IN = 4;
/** Numbered puddles around the boss. */
const numbered = (ps: Point[]): Overlay[] => ps.flatMap((p, i) => {
  const n = at(angOf([VOID_2_AT[0] - p[0], VOID_2_AT[1] - p[1]]), NUMBER_IN, p);
  return [puddle(p), tag(n[0], n[1], String(i + 1))];
});

/* Arena Split: the platforms (PLATFORM_X, from BossMod) and the four towers. */
const WEST = platformZone("west"), EAST = platformZone("east");
/** A platform from y0 to y1. */
const platformPart = (x: readonly [number, number], y0: number, y1: number): RectZone => rect(x[0], y0, x[1], y1);
const TOWER_NW = SPLIT_TOWER.west.north, TOWER_NE = SPLIT_TOWER.east.north, TOWER_SW = SPLIT_TOWER.west.south, TOWER_SE = SPLIT_TOWER.east.south;
/** Where your mark stands in a scene: the drill draws it for you. */
function yourSpot(os: Overlay[], s: SlotName): Point {
  const m = os.find(o => o.t === "mark" && o.l === s);
  if(m?.t !== "mark") throw new Error("the scene has no mark for " + s);
  return [m.x, m.y];
}
/* Meteorain: where H1 and H2 drop their meteors (the second set), from the drill. */
const HEALER_METEORS: Point[] = (["H1", "H2"] as const).map(h => zoneCenter(fromDrill("m-meteor-2", h, null, 1).zone));
/** Where the party stacks behind the NE rock to break it (the second and fourth Line Stacks). */
const NE_STACK: Point = polar(45, BEHIND_ROCK);
/** A meteor marker on each player in a list of pieces. */
const meteorMarks = (os: Overlay[]): Overlay[] => spotsOf(os).map(([x, y]): Overlay => ({t:"meteorMark", x, y}));

/* Raw Steel Trophy: where the tanks and the party stand for each weapon. */
const TANKS_APART = [mark(37, 36, "MT", "T"), mark(63, 36, "OT", "T")];
const TANKS_TOGETHER = [mark(AXE_TANKS[0] - 3, AXE_TANKS[1], "MT", "T"), mark(AXE_TANKS[0] + 3, AXE_TANKS[1], "OT", "T")];
/** The axe spread: each of the six at their wtfdig spot (see mechanics/weapons.ts). */
const AXE_SPREAD = NONTANK.map(([l, r]) => mark(...AXE_SPREAD_SPOTS[l], l, r));
/** The axe: the tanks share one buster, and the other six spread. */
const AXE_HITS = [rawSteelBuster(AXE_TANKS), ...spreadHits(AXE_SPREAD, rawSteelImpact)];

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
/** Meteorain, a tank's tether: the drill's second set, your tether to your rock. */
function tankTetherPic(s: SlotName): Picture {
  const d = withSeed("k-meteor-drop", () => fromDrill("m-meteor-2", s)), d2 = withSeed("k-meteor-drop", () => fromDrill("m-meteor-2", s === "MT" ? "OT" : "MT")), stack = cluster(NE_STACK, [...NO_HEALERS.filter(([l]) => l !== "MT" && l !== "OT"), [s, "T"]], 3);
  return {...d, options:[youIn(s, d.zone), youIn(s, d2.zone),
    show([stackHit(stack), ...stack], [circle(NE_STACK, 9)]), youAt(s, METEOR_ROCKS.ne, 4)]};
}
/* ---------- Ecliptic Stampede: the pictures of the healers and ranged, and the melee's ---------- */
/** The other two who bait the markers: the ranged for a healer, the healers for a ranged. */
const otherBaiters = (s: SlotName): readonly ("H1" | "H2" | "R1" | "R2")[] => partyOf(s).role === "Healer" ? ["R1", "R2"] : ["H1", "H2"];
function eclStartPic(s: SlotName): Picture { const base = fromDrill("m-ecl-start", s);
    // The other two baiters stand in their corners, so the question is which of your two corners is yours.
    const others = otherBaiters(s).map(r => mark(ECL_START[r][0], ECL_START[r][1], r, markRole(partyOf(r).role)));
    const d = {...base, overlays:[...base.overlays, ...others], after:base.after?.slice(base.hits.length), hits:[]}, d2 = fromDrill("m-ecl-start", otherLightParty(s)), marked = (z: Zone): Overlay => target(zoneCenter(z));
    const under = ring([["MT", "T"], ["OT", "T"], ["M1", "D"], ["M2", "D"]], 9, 45, 90);
    // The last answer: with the other two, in their corners.
    const [a, b] = otherBaiters(s).map(r => ECL_START[r]), wrong: Point = [38, a[1] < 50 ? 22 : 78];
    return {...d, options:[hit(youIn(s, d.zone), [marked(d.zone)]), hit(youIn(s, d2.zone), [marked(d2.zone)]),
      show([stackHit([...under, you(s, [50, 59])]), ...under, you(s, [50, 59])], [circle(CENTER, 12)]),
      hit(youAt(s, wrong), [target(wrong), target(a), target(b)])]};
}
function eclPrioPic(s: SlotName): Picture { const NE: Point = [72, 28], SE: Point = [72, 72], SW: Point = [28, 72], NW: Point = [28, 28];
    const ring = (c: Point): Zone => ({c, r:TOWER_R}), cw = ring(SW), ccw = ring(NW), edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c);
    // The example: the other two baiters have puddles, so light party 1 goes clockwise (SW), light party 2 counterclockwise (NW).
    const lp1 = partyOf(s).lp === 1, mine = lp1 ? SW : NW, partner = lp1 ? NW : SW, mate = otherLightParty(s), other: Who = [mate, markRole(partyOf(mate).role)];
    const marked = otherBaiters(s).join(" AND ");
    const everyone = [mark(...NE, "MT", "T"), mark(...SE, "OT", "T"), mark(...edge(SW), "M1", "D"), mark(...edge(NW), "M2", "D"), mark(...partner, ...other), you(s, mine)];
    return {overlays:[soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say(marked + " HAVE PUDDLES", 94)], boss:BOSS, after:everyone, answer:[lp1 ? cw : ccw],
      note:"Example: " + otherBaiters(s).join(" and ") + " have puddles. T towers are tank towers; dots are two-player towers.", options:[
        youIn(s, cw, SW), youIn(s, ccw, NW), youIn(s, ring(NE), NE), show([you(s, [50, 94 - 8]), say("YOU STAY OUT", 8)])]};
}
function eclCenterPic(s: SlotName): Picture { const lp1 = partyOf(s).lp === 1, c: Point = lp1 ? [28, 70] : [28, 30], turn = (d: number): number => lp1 ? 180 - d : d;
    const edgeWho = lp1 ? "M1" : "M2", m1 = at(turn(135), TOWER_R, c), inside = at(turn(225), TOWER_R * 0.8, c), tether = (p: Point): Overlay => eclTether(ECL_PORTAL.north, p);
    return {overlays:[...eclPortals(), pairTower(c), mark(...m1, edgeWho, "D")], boss:BOSS, after:[tether(c), you(s, c)], answer:[circle(c, 3.5)], options:[
      hit(youAt(s, c, 3.5), [tether(c)]), hit(youAt(s, inside, 3.5), [tether(inside)]),
      hit(youAt(s, at(turn(225), TOWER_R * 1.45, c), 3.5), [tether(m1)]), hit(youAt(s, at(turn(225), TOWER_R, c), 3.5), [tether(m1)])]};
}
function eclTetherPic(s: SlotName): Picture { const tank = partyOf(s).role === "Tank", tower = ECL_TOWER_AT[tank ? byLp(s, "ne", "se") : byLp(s, "sw", "nw")], portal = ECL_PORTAL.north, wall: Point = [tower[0], CORNER_STAND.sw[1]];
    const sw = rect(0, 85, 15, 100), se = rect(85, 85, 100, 100), walk = (to: Point): Overlay[] => [guide(tower, wall), guide(wall, to), you(s, to)];
    return {overlays:[...eclPortals(), tank ? soloTower(tower) : pairTower(tower)], boss:BOSS, before:[eclTether(portal, tower), you(s, tower)],
      after:walk(CORNER_STAND.sw), answer:[sw],
      note:"Example: your tether comes from the north portal. South wall, then clockwise to SW.", options:[
        show(walk(CORNER_STAND.sw), [sw]),
        youAt(s, tower, 6),
        show([guide(tower, CENTER), you(s, [50, 60])], [circle(CENTER, 10)]),
        show(walk(CORNER_STAND.se), [se])]};
}
/* Ecliptic Stampede: two marked on one side. The proximity AoEs land in two opposite corners, here
   NW and SE; the one closer to an AoE moves to the other wall. The dots' spots are the app's choice. */
/** For the healers and melee: both healers marked on the south side. H2 goes up to the north
    wall, in line with B. */
function healerAdjustPic(): Picture { const up = (x: number): Overlay => guide([x, 74], [x, 6]);
    return {overlays:[mark(25, 25, "R1", "D"), mark(75, 25, "R2", "D"), target([25, 74]), target([75, 74]), mark(25, 74, "H1", "H"), mark(75, 74, "H2", "H"),
      proximityDot([12, 12]), tag(18, 5, "PROXIMITY"), proximityDot([88, 88]), tag(82, 95, "PROXIMITY")], boss:BOSS, after:[up(75)], answer:[circle([75, 74], 7)],
      note:"Example: proximity AoEs NW and SE. H2 is closer to one, so H2 moves north.", options:[
        show([up(75)], [circle([75, 74], 7)]), show([up(25)], [circle([25, 74], 7)]), show([say("NOBODY MOVES", 8)]), show([up(25), up(75)], [circle([25, 74], 7), circle([75, 74], 7)])]};
}
/** For the ranged: both ranged marked on the north side. R1 goes down to the south wall, in line with D. */
function rangedAdjustPic(): Picture { const down = (x: number): Overlay => guide([x, 26], [x, 94]);
  return {overlays:[mark(25, 74, "H1", "H"), mark(75, 74, "H2", "H"), target([25, 25]), target([75, 25]), mark(25, 25, "R1", "D"), mark(75, 25, "R2", "D"),
    proximityDot([12, 12]), tag(18, 5, "PROXIMITY"), proximityDot([88, 88]), tag(82, 95, "PROXIMITY")], boss:BOSS, after:[down(25)], answer:[circle([25, 25], 7)],
    note:"Example: proximity AoEs NW and SE. R1 is closer to one, so R1 moves south.", options:[
      show([down(25)], [circle([25, 25], 7)]), show([down(75)], [circle([75, 25], 7)]), show([say("NOBODY MOVES", 94)]), show([down(25), down(75)], [circle([25, 25], 7), circle([75, 25], 7)])]};
}
/** Ecliptic Stampede starts: a melee goes under the boss with the tanks. */
function meleeEclStartPic(s: SlotName): Picture {
  const d = withSeed("k-ecl-start", () => fromDrill("m-ecl-towers", s));
  // The markers that come next stay off: an answer shows only where you stand.
  // Your mark stands a little south of his middle, so it does not cover the boss.
  const me: Point = [50, 59];
  return {...d, after:[you(s, me)], options:[youIn(s, d.zone, me), youAt(s, [25, 74], 9), youAt(s, [75, 74], 9), youAt(s, [38, 22])]};
}
/** The example's towers for a melee: M1 on the edge of the SW tower (clockwise from A), M2 of the NW one. */
function meleeEclPrioPic(s: SlotName): Picture {
  const NE: Point = [72, 28], SE: Point = [72, 72], SW: Point = [28, 72], NW: Point = [28, 28];
  const edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c), lp1 = partyOf(s).lp === 1;
  const mine = edge(lp1 ? SW : NW), other: Point = edge(lp1 ? NW : SW);
  const everyone = [mark(...NE, "MT", "T"), mark(...SE, "OT", "T"), mark(...SW, "H1", "H"), mark(...NW, "H2", "H"), mark(...other, otherLightParty(s), "D"), you(s, mine)];
  return {overlays:[soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say("R1 AND R2 HAVE PUDDLES", 94)], boss:BOSS, after:everyone, answer:[circle(mine, 3.5)],
    note:"Example: R1 and R2 have puddles. T towers are tank towers; dots are two-player towers.", options:[
      youAt(s, edge(SW), 3.5), youAt(s, edge(NW), 3.5), youAt(s, NE, TOWER_R), show([you(s, [50, 59]), say("YOU STAY UNDER THE BOSS", 8)])]};
}
/** The example's towers for a tank: tank towers NE and SE. MT takes NE (the first clockwise from A),
    OT takes SE (the first counterclockwise). */
function tankEclPrioPic(s: SlotName): Picture {
  const NE: Point = [72, 28], SE: Point = [72, 72], SW: Point = [28, 72], NW: Point = [28, 28];
  const edge = (c: Point): Point => at(angOf([CENTER[0] - c[0], CENTER[1] - c[1]]), TOWER_R * 0.65, c), mt = s === "MT";
  const mine = mt ? NE : SE, other = mt ? SE : NE;
  const everyone = [mark(...SW, "H1", "H"), mark(...NW, "H2", "H"), mark(...edge(SW), "M1", "D"), mark(...edge(NW), "M2", "D"), mark(...other, mt ? "OT" : "MT", "T"), you(s, mine)];
  return {overlays:[soloTower(NE), soloTower(SE), pairTower(SW), pairTower(NW), say("R1 AND R2 HAVE PUDDLES", 94)], boss:BOSS, after:everyone, answer:[circle(mine, TANK_TOWER_R)],
    note:"Example: tank towers NE and SE. T towers are tank towers; dots are two-player towers.", options:[
      youAt(s, NE, TANK_TOWER_R), youAt(s, SE, TANK_TOWER_R), youAt(s, edge(SW), 3.5), show([you(s, [50, 59]), say("YOU STAY UNDER THE BOSS", 8)])]};
}
/** Where in a tank tower a tank stands: dead center, alone. */
function tankEclCenterPic(s: SlotName): Picture {
  const c: Point = s === "MT" ? [72, 28] : [72, 72], tether = (q: Point): Overlay => eclTether(ECL_PORTAL.north, q);
  return {overlays:[...eclPortals(), soloTower(c), pairTower([28, 72]), mark(...at(angOf([22, -22]), 6, [28, 72]), "M1", "D")], boss:BOSS, after:[tether(c), you(s, c)], answer:[circle(c, TANK_TOWER_R)], options:[
    hit(youAt(s, c, TANK_TOWER_R), [tether(c)]), youAt(s, at(angOf([c[0] - 50, c[1] - 50]), TOWER_R * 1.45, c), 3.5),
    youAt(s, [24, 76], 3.5), youAt(s, [50, 59], 6)]};
}
/** Where in the tower a melee stands: on its edge by the boss, while its healer takes the tether dead center. */
function meleeEclCenterPic(s: SlotName): Picture {
  const lp1 = partyOf(s).lp === 1, c: Point = lp1 ? [28, 70] : [28, 30], turn = (d: number): number => lp1 ? 180 - d : d;
  // On the edge by the boss, 6 units in from the middle, as the drill has it (towerEdge).
  const edge = addVec(c, unit([CENTER[0] - c[0], CENTER[1] - c[1]]), 6), tether = (q: Point): Overlay => eclTether(ECL_PORTAL.north, q), healer = slotName({lp:partyOf(s).lp, role:"Healer"});
  return {overlays:[...eclPortals(), pairTower(c)], boss:BOSS, after:[tether(c), mark(...c, healer, "H"), you(s, edge)], answer:[circle(edge, 3.5)], options:[
    show([tether(c), mark(...c, healer, "H"), you(s, edge)], [circle(edge, 3.5)]), hit(youAt(s, c, 3.5), [tether(c)]),
    youAt(s, at(turn(225), TOWER_R * 1.45, c), 3.5), youAt(s, at(turn(225), TOWER_R, c), 3.5)]};
}
/** Where a melee waits while the others take the tethers: by the boss, M1 SW and M2 SE. */
function meleeEclTetherPic(s: SlotName): Picture {
  // The wait spots are under the boss: the marks stand on them and cover part of his dot.
  const d = withSeed("k-ecl-tether", () => fromDrill("m-ecl-towers", s, null, 3)), lp1 = partyOf(s).lp === 1, me = at(lp1 ? 225 : 135, 5), otherWait = at(lp1 ? 135 : 225, 5);
  return {...d, after:[...(d.after ?? []).filter(o => !(o.t === "mark" && o.l === s)), you(s, me)], options:[youIn(s, d.zone, me), youAt(s, otherWait, 3.5), youAt(s, CORNER_STAND.sw, 6), youAt(s, [50, 94], 6)]};
}

/** One picture per Mechanics question, by question id. The tests check that every question has
    one, and that `options` has one preview for each of its answers, in the question's order. */
// TS note: Partial<Record<string, ...>> says any key may be missing, so a lookup returns
// the function or undefined, and the caller must check before it calls it.
const PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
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
  // Flatliner knocks everyone back from the boss before the split, so each spot gets a knockback arrow.
  // No source gives its distance: the arrow ends at the lineup spot (the app's choice).
  // The drill's second step, the lineup spot. Each answer stands close to the boss, where
  // Flatliner's knockback throws it out to the middle of its spot.
  "k-split-side": s => { const d = fromDrill("m-split-line", s, null, 1);
    const WN = platformPart(PLATFORM_X.west, 8, 48), WS = platformPart(PLATFORM_X.west, 52, 92), EN = platformPart(PLATFORM_X.east, 8, 48), ES = platformPart(PLATFORM_X.east, 52, 92);
    const knocked = (z: RectZone): Preview => { const to = zoneCenter(z);
      return hit(youIn(s, z), flatlinerThrow(polar(angOf([to[0] - 50, to[1] - 50]), dist(to, CENTER) - FLATLINER_KNOCKBACK, CENTER))); };
    // Your platform at your end, then the other end, then the other platform: healers and melee
    // go south, tanks and ranged north.
    const zones = {west:{north:WN, south:WS}, east:{north:EN, south:ES}}, home = homeSide(s), end = firstTowerEnd(s);
    return {...d, options:[knocked(zones[home][end]), knocked(zones[home][otherEnd(end)]), knocked(zones[otherSide(home)][end]), youAt(s, [50, 60], 9)]}; },
  // You stand in your tower, a little toward the platform's middle, so your mark clears the number waymark.
  // The drill's first towers, with your tether's portal on your own side: you stand on the side
  // of your tower facing the other platform, and the knockback sends you straight across.
  "k-split-kb": s => { const home = homeSide(s), portal = portalAt(home, "north", "west"), d = firstTowersScene(s, {portal});
    const z = stepZone(d.steps[0], []);
    if(!z) throw new Error("the first towers step has no zone");
    const me = zoneCenter(z), to: Point = [me[0] + (home === "west" ? 1 : -1) * TOWER_KNOCKBACK, me[1]], same: Point = [me[0], 30];
    // The tower throws you TOWER_KNOCKBACK straight away from its middle, to `to`.
    const kb = ATTACK.knockback(SPLIT_TOWER[home][firstTowerEnd(s)], inYalms(TOWER_KNOCKBACK), me);
    return {overlays:d.overlays, boss:BOSS, split:true, before:[tether(portal, me), you(s, me)], after:[tether(portal, to), you(s, me), ...kb], answer:[byLp(s, EAST, WEST)], options:[
      show([you(s, me), ...kb], [byLp(s, EAST, WEST)]),
      show([you(s, me), thrown(me, same)], [byLp(s, WEST, EAST)]),
      show([you(s, byLp<Point>(s, [19, 50], [81, 50])), say("NO TOWER", 8)]),
      show([you(s, me), guide(me, CENTER)], [circle(CENTER, 10)])]}; },
  // Fire Breath is a line from the boss through each marked player.
  "k-split-fb": s => { const start = byLp<Point>(s, [10, 50], [90, 50]), edge = byLp<Point>(s, [-12, 50], [112, 50]);
    // The drill's first step without a tether: in close, at the middle of the platform's inner edge.
    // The example round: the west side's portals near the ends, and four others tethered.
    const side = homeSide(s), sc = splitRound(s, {tether:false, side, end:"north", covered:"inner", endsSide:"west", plan:lineupPlan(s, false, {side, end:"north"})}), z = sc.steps[0].z;
    if(!z) throw new Error("the first Fire Breath step has no fixed zone");
    // Your mark stands in that area, a little north (light party 1) or south (light party 2), so it clears waymark D or B.
    const inner = byLp<Point>(s, [29, 42], [71, 58]);
    const tethered = byLp<Point>(s, [10, 57], [90, 43]), tank = tetheredMark(s, tethered), breath = (p: Point): Overlay => fireBreath(CENTER, p);
    // The tank's tether, before it is stretched: from a portal on the other side.
    const tankTether = tether(portalAt(otherSide(side), byLp(s, "north", "south"), "west"), tethered);
    return {overlays:sc.overlays, split:sc.split, boss:sc.boss, before:[you(s, start)], after:[breath(inner), you(s, inner)],
      answer:[z], options:[
        show([breath(inner), you(s, inner)], [z]),
        show([breath(edge), you(s, edge)], [byLp(s, rect(-15, 38, -9, 62), rect(109, 38, 115, 62))]),
        show([breath(start), you(s, start), tank, tankTether, tag(tethered[0], tethered[1] + byLp(s, 6, -6), "TETHER")]),
        show([breath(start), you(s, start), say("STAND STILL", 8)])]}; },
  // An example round: the portal lines cover the inner half of the west platform, so the outer
  // half of the east one. Light party 1 shows the west platform, light party 2 the east one: one example of each side.
  "k-split-corner": s => {
    const side = homeSide(s), covered = byLp<"inner" | "outer">(s, "inner", "outer"), lines = portalLines(side, covered);
    // The drill's marker spot at each end of your platform.
    const markers = (["north", "south"] as const).map(e => markerCorner(side, e, covered)), corner = markers[0];
    const breath = (p: Point): Overlay => fireBreath(CENTER, p), edge = byLp<Point>(s, [-12, 40], [112, 60]);
    const tethered = byLp<Point>(s, [4, 3], [85, 97]), nextTo = byLp<Point>(s, [3, 9], [80, 92]), middle = byLp<Point>(s, [10, 50], [90, 50]);
    // The tank's tether at the wall, stretched from a portal on the other side, at the other end.
    const tankTether = tether(portalAt(otherSide(side), byLp(s, "south", "north"), "west"), tethered);
    // The portal lines' portals show before the answer; the half they hit only after it.
    return {overlays:[...portalsOf("west"), ...portalLinePortals(side, covered, byLp<SplitEnd>(s, "north", "south"))], split:true, boss:BOSS, before:[you(s, byLp<Point>(s, [31, 50], [69, 50]))],
      after:[...lines, breath(corner), you(s, corner)], answer:markers.map(p => circle(p, 4.5)),
      note:"Example: read the portal lines from their portals. Tethers go to the north or south wall.", options:[
        show([breath(corner), you(s, corner)], markers.map(p => circle(p, 4.5))),
        show([breath(edge), you(s, edge)], [byLp(s, rect(-15, 10, -10, 90), rect(110, 10, 115, 90))]),
        show([breath(nextTo), you(s, nextTo), tankTether, tetheredMark(s, tethered)]),
        hit(youAt(s, middle, 6), [breath(middle)])]}; },
  "k-split-towers23": s => {
    // The drill's second towers, with your last tether or marker at the other end of your first
    // tower's platform, so the answer is not your first tower.
    const {side, end} = towers23Example(s), sc = splitTowers(s, side, end, null), last = yourSpot(sc.overlays, s), answer = SPLIT_TOWER[side][end];
    const first = SPLIT_TOWER[side][otherEnd(end)], odd = SPLIT_TOWER[otherSide(side)][end];
    return {overlays:sc.overlays, split:sc.split, boss:sc.boss, after:[guide(last, answer)], answer:[circle(answer, TOWER_R)],
      note:"Example: your last tether or marker was in the " + (end === "north" ? "N" : "S") + (side === "west" ? "W" : "E") + " quadrant.", options:[
        show([guide(last, answer)], [circle(answer, TOWER_R)]),
        show([guide(last, first)], [circle(first, TOWER_R)]),
        show([guide(last, odd), say("CLOSEST TO THE BOSS?", 8)], [circle(odd, TOWER_R)]),
        // The "?" sits toward the platform middle, clear of the number marker next to each tower.
        show([TOWER_NW, TOWER_NE, TOWER_SW, TOWER_SE].map(p => tag(p[0], p[1] + (p[1] < 50 ? 6.5 : -6.5), "?")))]}; },
  "k-massive": () => {
    // Spread down the platform, between the number markers at its two ends. Which four end on each
    // platform depends on the portals; the picture shows light party 1 east and light party 2 west.
    // Each four stacks in close.
    const ROWS = [30, 43, 57, 70], spread = (g: Who[], x: number): Overlay[] => g.map(([l, r], i) => mark(x, ROWS[i], l, r));
    // Stacked just north of waymark B or D, so no mark hides it.
    const stacked = (g: Who[], x: number): Overlay[] => g.map(([l, r], i) => mark(x + (i % 2) * 7, 37 + Math.floor(i / 2) * 7, l, r));
    const apart = [...spread(G2, 12), ...spread(G1, 88)], s1 = stacked(G1, 67), s2 = stacked(G2, 26);
    const stacks = [stackHit(s1), stackHit(s2), ...s1, ...s2, target([67, 37]), target([26, 37]), tag(29.5, 30, "5 HITS"), tag(70.5, 30, "5 HITS")];
    const zones = [SPLIT_INNER.west, SPLIT_INNER.east];
    return {overlays:[], split:true, boss:BOSS, before:apart, after:stacks, answer:zones, options:[
      show(stacks, zones),
      show([fakeCircle([12, ROWS[0]], FAKE.platformBuster), fakeCircle([88, ROWS[0]], FAKE.platformBuster), ...apart, target([12, ROWS[0]]), target([88, ROWS[0]]), say("TANK BUSTER", 8)]),
      show([...spreadHits(apart), ...apart]),
      show([...apart, ...ROWS.flatMap(y => [thrown([12, y], [-12, y]), thrown([88, y], [112, y])]), say("KNOCKBACK", 8)])]}; },
  // He grabs the platform he faces. Each answer draws the grab where that answer expects it.
  "k-slab": s => {
    // The drill's grab, as it shows after his turn: the platform he faces, and its name tag.
    const scene = (face: SplitSide) => avalancheScene(s, homeSide(s), "north", face, "north");
    const grab = (face: SplitSide): Overlay => ({t:"lane", rect:platformZone(face).rect});
    const sc = scene("west"), west = grab("west"), east = grab("east"), grabbedTag = [tag((platformZone("west").rect[0] + platformZone("west").rect[2]) / 2, 50, "GRABBED")];
    return {overlays:[], split:sc.split, boss:sc.boss, after:[west, ...grabbedTag, you(s, [90, 40])],
      answer:[EAST], note:"Example: he faces the west platform.", options:[
        show([west, you(s, [90, 40])], [EAST]), show([east, you(s, [10, 40])], [WEST]),
        hit(youAt(s, [50, 62], 10), [west, east]), show([east, you(s, [10, 40]), thrown([90, 40], [10, 40])], [WEST])]}; },
  // The markers go on the players outside, so each answer draws a marker on you where you stand.
  // The drill's first step reveals the markers that come next, and it draws your
  // co-healer at their spot; this card leaves them out, as an answer puts you there.
  "k-ecl-start": s => byRole(s, {Healer:() => eclStartPic(s), Ranged:() => eclStartPic(s), Melee:() => meleeEclStartPic(s), Tank:() => meleeEclStartPic(s)})(),
  // Each role learns the pair of its own kind: the ranged both ranged, the others both healers.
  "k-ecl-adjust": s => partyOf(s).role === "Ranged" ? rangedAdjustPic() : healerAdjustPic(),
  // Hector's Fixed Stampede example: tank towers NE and SE, two-player towers NW and SW, and R1 and
  // R2 marked for the puddles. The tower spots are the app's example; they change from pull to pull.
  // Clockwise from A, the first two-player tower is SW (with M1, and H1 first in H1 > H2 > R1 > R2);
  // counterclockwise, it is NW (with M2 and H2). In each, the melee stands on the edge nearest the
  // boss and the healer dead center.
  "k-ecl-prio": s => byRole(s, {Healer:() => eclPrioPic(s), Ranged:() => eclPrioPic(s), Melee:() => meleeEclPrioPic(s), Tank:() => tankEclPrioPic(s)})(),
  // The tether goes to the player in the middle of the tower, so it draws from its portal (here
  // the north one) to whoever the answer puts there. M1 stands on the tower's edge. The answers put
  // you in the middle, just inside the edge, outside the tower, and on the edge.
  // The shared Ecliptic example: H1 soaks the SW tower with M1 (both clockwise from A), H2 the NW
  // one with M2 (both counterclockwise). The angles are NW's, turned for SW.
  "k-ecl-center": s => byRole(s, {Healer:() => eclCenterPic(s), Ranged:() => eclCenterPic(s), Melee:() => meleeEclCenterPic(s), Tank:() => tankEclCenterPic(s)})(),
  // The drill's no-puddle pattern: a portal in the middle of each wall, your tower on an
  // intercard. Your tether comes from the north portal, so you go to the south wall, then
  // clockwise into the SW corner. Going by your tower (NW) would send you to SE instead.
  "k-ecl-tether": s => byRole(s, {Healer:() => eclTetherPic(s), Ranged:() => eclTetherPic(s), Melee:() => meleeEclTetherPic(s), Tank:() => eclTetherPic(s)})(),
  // Two-way Fireball is two line stacks from the boss, east and west. Four-way is four line stacks
  // of two players each, NW, NE, SW and SE. Both are 6 yalms wide (BossMod).
  // A fireball drill rolls where the proximity AoEs left the puddles; the seed keeps each picture the same.
  "k-ecl-two": s => { const d = withSeed("k-ecl-two", () => fromDrill("m-ecl-two", s, "north"));
    // The east Line Stack, mirrored from your spot in the west one.
    // A tethered tank's best spot is by waymark B or D, so its mark stands farther out in its Line Stack.
    const c = zoneCenter(d.zone), me: Point = partyOf(s).role === "Tank" ? [c[0] > 50 ? 82 : 18, 50] : c, mirror: Point = [100 - me[0], me[1]];
    return {...d, after:[...d.hits, you(s, me)], options:[
      show([twoWayFireball(CENTER, [0, 50]), you(s, me)], [d.zone]), show([twoWayFireball(CENTER, [100, 50]), you(s, mirror)], [circle(mirror, 5)]),
      hit(youAt(s, [43, 43], 5.5), [twoWayFireball(CENTER, [43, 43])]), show([fakeCircle(CENTER, FAKE.smallCircle), you(s, [50, 58])], [circle(CENTER, 9)])]}; },
  "k-ecl-four": s => { const d = withSeed("k-ecl-four", () => fromDrill("m-ecl-four", s, "south"));
    return {...d, options:[
      hit(youIn(s, d.zone), [fourWayFireball(CENTER, zoneCenter(d.zone))]), hit(youAt(s, [43, 43], 5.5), [fourWayFireball(CENTER, [43, 43])]),
      show([fourWayFireball(CENTER, [100, 50]), you(s, [68, 50])], [rect(60, 43, 84, 57)]),
      // A tethered tank's own Pair Stack can run to the SW corner, so its last answer is the middle.
      partyOf(s).role === "Tank" ? hit(youAt(s, [50, 58], 5), [315, 45, 225, 135].map(a => fourWayFireball(CENTER, polar(a, 10)))) : hit(youAt(s, [6, 94], 6), [fourWayFireball(CENTER, [6, 94])])]}; },
  /* The tower is under the boss, in the middle of the arena (BossMod). The tanks stand in it, south
     of his center. In this example the tanks soak it, so your green area is out of the tower,
     the drill's "tanks" way. */
  "k-hb": s => { const tank = partyOf(s).role === "Tank", all = [mark(46, 58.5, "MT", "T"), mark(54, 58.5, "OT", "T")], tower = CENTER, out = fromDrill("m-hb", s, "tanks").zone;
    // As a tank you are one of the two in the tower: your mark shows only with the answer.
    const tanks = tank ? [...all.filter(o => !(o.t === "mark" && o.l === s)), you(s, s === "MT" ? [46, 58.5] : [54, 58.5])] : all, before = tank ? all.filter(o => !(o.t === "mark" && o.l === s)) : all;
    return {overlays:[kickTower(tower)], boss:BOSS, before, after:[towerHit(tower), ...tanks, say("5, THEN 6, THEN 7 HITS", 8)], answer:[out],
      note:tank ? "Example: the tanks soak it with invulns. Or the party soaks it." : "Example: the tanks soak it with invulns, and you stay out. Or the party soaks it.", options:[
        show([towerHit(tower), ...tanks, say("5, THEN 6, THEN 7 HITS", 8)], [out]),
        tank ? show([towerHit(tower), ...before, you(s, [50, 92]), say("YOU STAY OUT", 8)], [circle([50, 92], 6)])
          : show([towerHit(tower), you(s, [50, 58.5]), say("YOU SOAK IT ALONE", 8)], [circle(tower, TOWER_R)]),
        show([...tanks, say("RAISE THE PARTY", 8)]),
        show([RAIDWIDE, ...tanks, say("IT IS THE ENRAGE", 8)])]}; }
};

/* Where the other players stand on each answer picture, for the pictures that do not get it from
   their drill step (fromDrill). */
const PARTY_OF: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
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
  "k-orbital": s => around(s, orbitalSide(s)),
  "k-orbital-move": s => { const z = withSeed("HECT", buildOrbital).steps[0].z; return z ? around(s, zoneCenter(z)) : {}; },
  "k-meteor-stack": s => fromDrill("m-meteor-2", s, null, byRole(s, {Healer:1, Melee:0, Ranged:0, Tank:0})).party ?? {},
  "k-split-kb": s => sceneParty(withSeed("k-split-kb", () => firstTowersScene(s, {portal:portalAt(homeSide(s), "north", "west")})), 0),
  "k-split-fb": s => sceneParty(splitRound(s, {tether:false, side:homeSide(s), end:"north", covered:"inner", endsSide:"west", plan:lineupPlan(s, false, {side:homeSide(s), end:"north"})}), 0, byLp<Point>(s, [29, 42], [71, 58])),
  "k-split-towers23": s => { const {side, end} = towers23Example(s); return sceneParty(withSeed("k-split-towers23", () => splitTowers(s, side, end, null)), 0); },
  "k-ecl-adjust": s => fromDrill(byRole(s, {Healer:"m-ecl-start", Ranged:"m-ecl-start", Melee:"m-ecl-towers", Tank:"m-ecl-towers"}), s).party ?? {},
  "k-ecl-prio": s => eclExample(s, "towers"),
  "k-ecl-center": s => eclExample(s, "towers"),
  "k-ecl-tether": s => eclExample(s, "tethers"),
  // The same seeded build as the picture, so the others stand where your pattern puts them.
  "k-ecl-two": s => fireballParty("k-ecl-two", "m-ecl-two", s, "north"),
  "k-ecl-four": s => fireballParty("k-ecl-four", "m-ecl-four", s, "south"),
  "k-split-corner": s => { const side = homeSide(s), covered = byLp<"inner" | "outer">(s, "inner", "outer");
    // The card's round: your tank tethered at your end, as its third answer draws.
    const order = bySlot<SlotName[]>(s, {H1:["MT", "M1", "R1", "OT", "R2", "M2", "H2"], H2:["MT", "R1", "M1", "H1", "OT", "M2", "R2"],
      M1:["MT", "H1", "R1", "OT", "R2", "M2", "H2"], M2:["MT", "R1", "M1", "H1", "OT", "H2", "R2"],
      R1:["MT", "M1", "H1", "OT", "R2", "M2", "H2"], R2:["MT", "R1", "M1", "H1", "OT", "M2", "H2"],
      MT:["R1", "M1", "H1", "OT", "R2", "M2", "H2"], OT:["MT", "R1", "M1", "H1", "R2", "M2", "H2"]});
    const sc = splitRound(s, {tether:false, side, end:"north", covered, endsSide:"west", plan:lineupPlan(s, false, {side, end:"north"}, order)});
    return sceneParty(sc, sc.steps.length - 1, markerCorner(side, "north", covered)); },
  // Everyone landed on the back platform with you, before the slam.
  "k-slab": s => around(s, [90, 40]),
  // The tanks stand in front for the first Line Stack, under the boss (wtfdig).
  "k-meteor-order": () => FIRST_STACK_TANKS,
};

/** The other players of a fireball card, from the same seeded build as its picture. */
function fireballParty(seed: string, id: string, s: SlotName, v: string): Partial<Record<SlotName, Point>> {
  const m = DRILLS.find(x => x.id === id);
  if (!m) throw new Error("missing drill " + id);
  return withSeed(seed, () => sceneParty(m.build(s, v), 0));
}

/* The Ecliptic example of k-ecl-prio, k-ecl-center and k-ecl-tether: proximity AoEs NW and SE,
   R1 and R2 marked. R1 starts NW, where an AoE lands, so R1 crosses to the south wall and R2 takes
   the north wall (wtfdig). Tank towers NE and SE, two-player towers SW and NW. At the towers: MT
   NE, OT SE, H1 and M1 SW, H2 and M2 NW, each melee on the edge (decisions); R1 and R2 by their
   last puddles. At the tethers: the tethered in the corners (yours SW, from the north portal; the
   others' portals are the example's), the others in a square inside the hitbox (Hector's video). */
function eclExample(s: SlotName, when: "towers" | "tethers"): Partial<Record<SlotName, Point>> {
  if (partyOf(s).role === "Ranged") return rangedEclExample(s, when);
  const edge = (t: Point): Point => at(angOf([CENTER[0] - t[0], CENTER[1] - t[1]]), 6, t);
  const towers: Record<SlotName, Point> = {MT:ECL_TOWER_AT.ne, OT:ECL_TOWER_AT.se, H1:ECL_TOWER_AT.sw, M1:edge(ECL_TOWER_AT.sw), H2:ECL_TOWER_AT.nw, M2:edge(ECL_TOWER_AT.nw),
    R2:wallSpots("north", "nw-se")[5], R1:wallSpots("south", "nw-se")[5]};
  // A healer tethers SW and the other healer NW; with you a melee, H1 SW and H2 NW.
  // A healer tethers SW and the other healer NW; with you a melee, H1 SW and H2 NW; with you a tank,
  // you take SW and H1 the corner your tank tower's tether would have had.
  const role = partyOf(s).role;
  const healers = role === "Healer" ? {[s]:CORNER_STAND.sw, [otherHealer(s)]:CORNER_STAND.nw}
    : role === "Tank" ? {[s]:CORNER_STAND.sw, H1:s === "MT" ? CORNER_STAND.ne : CORNER_STAND.se, H2:CORNER_STAND.nw} : {H1:CORNER_STAND.sw, H2:CORNER_STAND.nw};
  const tethers: Record<SlotName, Point> = {...healers, MT:CORNER_STAND.ne, OT:CORNER_STAND.se,
    R2:at(315, 5), R1:at(45, 5), M1:at(225, 5), M2:at(135, 5)} as Record<SlotName, Point>;
  const spots = when === "towers" ? towers : tethers;
  return Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, spots[x]]));
}

/* The ranged's Ecliptic example: the same, with H1 and H2 marked. H2 starts SE, where an AoE lands,
   so H2 crosses to the north wall and H1 takes the south wall (wtfdig). R1 soaks the SW tower with
   M1 (R1 first of the two in the middle, so clockwise from A), R2 the NW one with M2. At the
   tethers: you SW, from the north portal, and the other ranged NW. */
function rangedEclExample(s: SlotName, when: "towers" | "tethers"): Partial<Record<SlotName, Point>> {
  const edge = (t: Point): Point => at(angOf([CENTER[0] - t[0], CENTER[1] - t[1]]), 6, t);
  const towers: Record<SlotName, Point> = {MT:ECL_TOWER_AT.ne, OT:ECL_TOWER_AT.se, R1:ECL_TOWER_AT.sw, M1:edge(ECL_TOWER_AT.sw), R2:ECL_TOWER_AT.nw, M2:edge(ECL_TOWER_AT.nw),
    H2:wallSpots("north", "nw-se")[5], H1:wallSpots("south", "nw-se")[5]};
  const tethers: Record<SlotName, Point> = {[s]:CORNER_STAND.sw, [otherLightParty(s)]:CORNER_STAND.nw, MT:CORNER_STAND.ne, OT:CORNER_STAND.se,
    H2:at(315, 5), H1:at(45, 5), M1:at(225, 5), M2:at(135, 5)} as Record<SlotName, Point>;
  const spots = when === "towers" ? towers : tethers;
  return Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, spots[x]]));
}

/** One picture per Mechanics question, by question id, each with the other players on its answer
    picture: from its drill step, from PARTY_OF, or else in the rest formation around the boss
    (a card about an order or a time, with no one moment of the drill). */
// TS note: Object.fromEntries builds the same kind of map back from [id, function] pairs.
export const LEARN_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = Object.fromEntries(
  Object.entries(PICTURES).map(([id, fn]) => [id, (s: SlotName): Picture => {
    const f = (fn as (s: SlotName) => Picture)(s), own = PARTY_OF[id];
    const rest = f.split ? {} : Object.fromEntries(SLOT_NAMES.filter(x => x !== s).map(x => [x, restSpot(x, f.boss ?? BOSS, REACH)]));
    return {...f, party:own ? own(s) : f.party ?? rest};
  }]));
