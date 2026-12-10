// Ecliptic Stampede and Heartbreak Kick: the scenes, with their text and what they draw.

import { fullCircle, rayArea, type Stretch, toEdge } from "../../../../../lib/areas";
import { CENTER, dist, inArena } from "../../../../../lib/geometry";
import { isTank, partyBy, partyOf } from "../../../../../lib/party";
import { random } from "../../../../../lib/random";
import { restSpot } from "../../../../../lib/rest";
import { byJobType, byLp } from "../../../../../lib/roles";
import type { Drill, Lines, Overlay, PartySpots, Point, RectZone, Role, Scene, Step, Zone } from "../../../../../types";
import {
  ATOMIC_PUDDLE,
  atomicPuddle,
  eclipticWrath,
  eclTowerHit,
  fourWayFireball,
  HITBOX,
  kickTower,
  MELEE_R,
  pairTower,
  proximityDot,
  REACH,
  soloTower,
  TOWER_R,
  towerHit,
  twoWayFireball,
} from "../../attacks";
import { FOUR_WAY_RULE, kickRule, TWO_WAY_RULE } from "../../rules";
import { asLine, ECL_MELEE_WAIT, ECL_START_AT, ECL_TOWER_WAY, spotOf, TWO_WAY_MELEE_SIDE } from "../../spots";
import { BOSS, POINT_AT } from "../shared";
import {
  BAITERS,
  CORNER_BOX,
  CORNER_DEG,
  CORNER_STAND,
  ECL_CORNERS,
  ECL_METEORS,
  ECL_PORTAL,
  ECL_SOAK_R,
  ECL_START,
  ECL_TOWER_AT,
  ECL_TOWERS,
  ECL_WAIT,
  type EclBaiter,
  type EclCorner,
  type EclMeteors,
  type EclPlace,
  type EclPlan,
  type EclStart,
  type EclWall,
  eclBaiter,
  eclEnd,
  eclEnds,
  eclFireTry,
  eclPlan,
  eclSoakers,
  eclStartParty,
  eclWallOf,
  FOUR_WAY_NEAR,
  fireballParty,
  isEclCorner,
  isNorth,
  METEOR_AT,
  meleeFireTry,
  meteorCorners,
  OPPOSITE,
  PORTAL_FOR,
  randomCorner,
  randomMarked,
  randomStart,
  randomTankTowers,
  START_CORNER,
  TWO_WAY_MARKED,
  TWO_WAY_MELEE,
  TWO_WAY_TETHERED,
  tankFireTry,
  towerEdge,
  underBoss,
  type Wall,
  wallSpots,
} from "./plan";
import { fourWayNear, fourWayOut, innerPuddle, meleeTowerZone, tankTowerZone, twoWaySpot } from "./zones";

/** Both walls' fire puddles, once every one is down. */
const allPuddles = (m: EclMeteors): Overlay[] => [...wallSpots("north", m), ...wallSpots("south", m)].map(atomicPuddle);
/* Heartbreak Kick: one tower in the middle of the arena (BossMod's HeartbreakKick: the arena's
   center, up to 8 soakers), hit 5, then 6, then 7 times. Statics do it one of two ways: the
   party soaks it, or the tanks soak it with invulns while everyone else stays out (the owner;
   the full fight's Settings pick it). With the tanks, any spot out of the tower is correct; for a melee,
   any spot in max melee (the owner, 2026-11-28), which is all out of the tower: the tower is
   inside the boss's hitbox. */
function kickScene(role: Role, way: "party" | "tanks"): Scene {
  const tower = kickTower(CENTER),
    hit = towerHit(CENTER);
  const outside = (deg: number): Stretch | null => [TOWER_R, toEdge(CENTER, deg)];
  const out: Zone = {
    fn: (p) => inArena(p) && dist(p, CENTER) > TOWER_R,
    label: [50, 72],
    show: rayArea(CENTER, fullCircle(), outside),
  };
  const inMelee: Zone = {
    fn: (p) => dist(p, CENTER) > TOWER_R && dist(p, CENTER) <= MELEE_R,
    label: [50, 50 + MELEE_R - 2],
    show: rayArea(CENTER, fullCircle(), () => [TOWER_R, MELEE_R]),
  };
  /* With invulns, one tank soaks each set and the other waits out of the tower in max melee (the
     owner, 2026-11-29). The tanks decide their own order; the drill's example is MT, then OT, then MT. */
  const soaker = (i: number): Role => (i % 2 === 0 ? "MT" : "OT"),
    mine = (i: number): boolean => way === "tanks" && soaker(i) === role;
  const where = (i: number): Zone =>
    way === "party" || mine(i)
      ? { c: CENTER, r: TOWER_R }
      : byJobType<Zone>(role, { Healer: out, Melee: inMelee, Ranged: out, Tank: inMelee });
  const steps = [5, 6, 7].map(
    (n, i): Step => ({
      question: `Heartbreak Kick: ${n} hits. Where do you stand?`,
      zone: where(i),
      answer:
        way === "party"
          ? byJobType(role, {
              Healer: ["In the tower, with the party.", "Heal between the hits."],
              Melee: ["In the tower, with the party."],
              Ranged: ["In the tower, with the party."],
              Tank: ["In the tower, with the party."],
            })
          : byJobType(role, {
              Healer: ["Anywhere out of the tower.", "The tanks soak it with invulns. Heal them between the hits."],
              Melee: ["Anywhere in max melee, out of the tower.", "The tanks soak it with invulns."],
              Ranged: ["Anywhere out of the tower.", "The tanks soak it with invulns."],
              Tank: mine(i)
                ? ["In the tower, with an invuln.", "This set is yours. Your co-tank takes the next."]
                : ["In max melee, out of the tower.", "Your co-tank takes this set with an invuln."],
            }),
      // With the party, or on your own set, you take the hits on purpose; otherwise they must miss you.
      reveal: [hit],
      ...(way === "party" || mine(i) ? { hits: [] } : {}),
      // The party soaks it with you, or this set's tank stands in it and the rest wait out of it on
      // their rest spots (the app's choice: no source shows where).
      party: partyBy(role, (x) => (way === "party" ? "you" : x === soaker(i) ? [50, 54] : restSpot(x, BOSS, REACH))),
    }),
  );
  return {
    setup: [
      "One tower in the middle, hit 5, then 6, then 7 times.",
      ...(way === "party"
        ? ["Here the party soaks it."]
        : [
            "Here the tanks soak it with invulns, one set each.",
            ...(isTank(role) ? ["Here MT takes the 5 and 7 hits, OT the 6. Tanks pick their order."] : []),
          ]),
    ],
    boss: BOSS,
    overlays: [tower],
    steps,
    party: { role },
    rule: kickRule(role),
  };
}

/* Ecliptic Stampede for a marked player: your start spot as the markers come, then your six
   puddles along your wall, one at each Atomic Impact, then your spot by the boss while the
   others soak the towers and take the tethers. The tethers lock on to the players closest to
   the middle of each tower, so the four players by the boss are never tethered (the video). Your puddles stay on the floor (ATOMIC_PUDDLE). The other marked
   player drops theirs along the other wall at the same times.
   As the markers come, two proximity AoEs land in opposite corners, and the two marked players
   take the two safe corners, one on each wall (EclStart decides who goes where). */
export function eclipticScene(role: EclBaiter, { meteors, partner }: EclStart): Scene & { ecl: EclPlan } {
  if (!partner) throw new Error("eclipticScene needs a marked partner");
  const wall = eclWallOf(role, { meteors, partner });
  if (wall === "none") throw new Error("eclipticScene needs a wall");
  const other: EclWall = wall === "north" ? "south" : "north",
    spots = wallSpots(wall, meteors),
    otherSpots = wallSpots(other, meteors);
  // You walk from your safe corner along the wall, away from it: west from the east end, east from the west end.
  const west = spots[0][0] > 50;
  const dir = west ? "west" : "east",
    back = west ? "east" : "west",
    waymark = west ? "B" : "D";
  // A wall spot reaches 4 units ahead and 2 units back, so a correct click stays clear of the last
  // puddle (15 units back, 12.5 units wide). The two inner spots are open areas (innerPuddle).
  const wallDrop = (p: Point): RectZone => ({
    rect: west ? [p[0] - 4, p[1] - 5, p[0] + 2, p[1] + 5] : [p[0] - 2, p[1] - 5, p[0] + 4, p[1] + 5],
  });
  const corners = meteorCorners(meteors),
    sameSide = isNorth(START_CORNER[role]) === isNorth(START_CORNER[partner]);
  const why = !sameSide
    ? `${partner} is marked on the other side, so you keep your side.`
    : corners.includes(START_CORNER[role])
      ? `${partner} is on your side too. You are closer to the proximity AoE, so you cross.`
      : `${partner} is on your side too. ${partner} is closer to the proximity AoE and crosses.`;
  const answer = (i: number): Lines => {
    if (i === 0) return [`The ${wall} wall, in line with ${waymark}.`, why, `Then walk ${dir} along the wall, one puddle at a time.`];
    if (i < 4) return [`One step ${dir} along the ${wall} wall, clear of the last puddle.`];
    if (i === 4) return ["Step in from the wall, just inside your puddles.", "Clear of the corners and the middle of each tower."];
    return [`Another one just inside your puddles, a step ${back}.`, "Clear of the corners, the tower middles and your puddles."];
  };
  const towers: Overlay[] = [soloTower(ECL_TOWERS[0]), soloTower(ECL_TOWERS[1]), pairTower(ECL_TOWERS[2]), pairTower(ECL_TOWERS[3])];
  // The others: the tanks and melee under the boss, your partner along the other wall, the two in
  // the middle under the boss too. After the sixth puddle they soak the towers (NE and SE are the
  // tank towers here), then the tethered stretch to the corners.
  const plan = eclPlan(role, [role, partner], meteors),
    soakers = eclSoakers(plan, [0, 1]);
  const dropParty = (i: number): PartySpots =>
    partyBy(role, (x) => (x === partner ? otherSpots[i] : i === 5 ? (soakers[x] ?? underBoss(x)) : underBoss(x)));
  const drops: Step[] = spots.map(
    (p, i): Step => ({
      party: dropParty(i),
      question:
        i === 0
          ? `You and ${partner} are marked. Proximity AoEs ${cornerPair(meteors)}. Where do you drop your first puddle?`
          : `Puddle ${i + 1}?`,
      ...(i < 4 ? { zone: wallDrop(p) } : { zoneFrom: innerPuddle(wall, p) }),
      stand: p,
      drop: ATOMIC_PUDDLE,
      answer: answer(i),
      // The other marked player drops a puddle along the other wall at the same time; the towers
      // appear while the fifth puddle drops.
      // The proximity AoEs show with the first one, as you pick your wall.
      cue: [atomicPuddle(otherSpots[i]), ...(i === 0 ? proximityDots(meteors) : []), ...(i === 4 ? towers : [])],
      // The towers go off just after the sixth puddle (Cosmic Kiss, a second after Atomic Impact 6).
      ...(i === 5 ? { reveal: towerHits(ECL_TOWERS, [0, 1]) } : {}),
    }),
  );
  return {
    setup: [
      ...ECL_SETUP_START,
      "Two get markers. Two proximity AoEs land in opposite corners.",
      "Marked? Drop four fire puddles along your wall, then two just inside them.",
      "Then wait by the boss while the others soak the towers.",
    ],
    // The others wait in the rest formation, and go to their corners as you answer: three corners
    // taken would leave only yours.
    boss: BOSS,
    overlays: [],
    party: { role },
    ecl: plan,
    steps: [
      {
        question: "Where do you stand?",
        zone: { c: ECL_START[role], r: 9 },
        answer: [asLine(ECL_START_AT[role])],
        party: eclStartParty(role, underBoss),
        // The markers come as you get there, on you and on one other player.
        reveal: startMarkers([role, partner]),
        hits: [],
      },
      ...drops,
      {
        question: "Puddles done. The others soak the towers and take the tethers. Where do you wait?",
        zone: ECL_WAIT[wall],
        answer:
          wall === "north"
            ? [
                "NW of the boss, close to his middle.",
                "The south wall's player takes NE.",
                "No tether goes to you, and the four tether lines miss you.",
              ]
            : [
                "NE of the boss, close to his middle.",
                "The north wall's player takes NW.",
                "No tether goes to you, and the four tether lines miss you.",
              ],
        // The tether lines go off as you wait: all four must miss you.
        reveal: eclWraths(),
        party: partyBy(role, (x) => eclEnd(plan, x)),
      },
    ],
    rule: [
      "Marked? Go to the safe corner on your side, away from the proximity AoE.",
      "Two marked on one side? The one closer to the proximity AoE crosses.",
      "On your wall, line up with B or D, then walk away from your corner.",
      "After four, drop two more just inside them, clear of the corners and tower middles.",
      "Then wait by the boss: north wall NW, south wall NE.",
    ],
  };
}

/** The Majestic Meteowrath line through the player tethered to each corner (all four corners get
    one), from that tether's portal. */
const eclWrathAt = (c: EclCorner): Overlay => eclipticWrath(ECL_PORTAL[PORTAL_FOR[c]], CORNER_STAND[c]);
/** All four Majestic Meteowrath lines, as they go off together. */
const eclWraths = (): Overlay[] => ECL_CORNERS.map(eclWrathAt);
/** The four Ecliptic Stampede tether portals, in the middle of each wall, as the arena draws them. */
export const eclPortals = (): Overlay[] =>
  (Object.keys(ECL_PORTAL) as Wall[]).map((w): Overlay => {
    const [x, y] = ECL_PORTAL[w];
    return { t: "portal", x, y, vert: w === "north" || w === "south" };
  });
/** The Ecliptic towers going off: the towers at `spots`, the ones at the indexes in `solo` solo towers. */
const towerHits = (spots: readonly Point[], solo: readonly number[]): Overlay[] => spots.map((p, i) => eclTowerHit(p, solo.includes(i)));
/** The two corners as the text says them: "NW and SE". */
const cornerPair = (m: EclMeteors): string =>
  meteorCorners(m)
    .map((c) => c.toUpperCase())
    .join(" and ");
/** The two proximity AoEs, where they land. They show from the step after your start spot (step
    1). They go off with the first fire puddle (Mammoth Meteor x2 and Atomic Impact 1 come
    together), so they leave the arena once step 1 is answered. */
const proximityDots = (m: EclMeteors): Overlay[] => meteorCorners(m).map((c): Overlay => ({ ...proximityDot(METEOR_AT[c]), until: 1 }));
/** A marker on each marked player, where they stand as the markers come. */
const startMarkers = (marked: readonly EclBaiter[]): Overlay[] =>
  marked.map((w): Overlay => ({ t: "target", x: ECL_START[w][0], y: ECL_START[w][1] }));

/** The first two lines of every Ecliptic Stampede drill's setup. */
const ECL_SETUP_START: Lines = ["Tanks and melee stack under the boss.", "Healers and ranged stay out to bait the markers."];
/** The Ecliptic towers, once the tank towers, the marked players and the proximity AoEs are known:
    the plan for the others, who soaks which tower, the towers on the floor and their hits. */
function eclTowerRound(
  role: Role,
  tanks: readonly number[],
  marked: readonly [EclBaiter, EclBaiter],
  meteors: EclMeteors,
  corner?: EclCorner,
) {
  const plan = eclPlan(role, marked, meteors, corner),
    soakers = eclSoakers(plan, tanks);
  return {
    plan,
    soakers,
    towers: ECL_CORNERS.map((c, i): Overlay => (tanks.includes(i) ? soloTower(ECL_TOWER_AT[c]) : pairTower(ECL_TOWER_AT[c]))),
    hitsOf: towerHits(
      ECL_CORNERS.map((c) => ECL_TOWER_AT[c]),
      tanks,
    ),
    isMarked: (x: Role): boolean => x === plan.north || x === plan.south,
    /** A marked player's puddle spot i along their wall. */
    onWall: (x: Role, i: number): Point => wallSpots(x === plan.north ? "north" : "south", meteors)[i],
  };
}

/* Ecliptic Stampede for a player with no puddles (Hector's Fixed Stampede mini-guide,
   https://www.youtube.com/watch?v=p8cL88OKEWE, 0:24 to 2:20). Your start spot, then under the
   boss with the tanks and melee while the two marked players drop their puddles. Then you soak
   a two-player tower dead center, so its tether goes to you and not to the melee on its edge, and
   you stretch the tether to the corner opposite your portal, then clockwise.
   - Which two of the four towers are the tank towers, and which other healer or ranged is in the
     middle with you, change from pull to pull (random here). Of the two in the middle, the first
     in H1 > H2 > R1 > R2 takes the first two-player tower clockwise from A, the other the first
     counterclockwise. So H1 always goes clockwise and R2 always counterclockwise.
   - `corner` is where your tether ends, which sets your portal (PORTAL_FOR), and `meteors` where
     the proximity AoEs land, which sets where the marked players drop their puddles. */
export function eclipticFreeScene(role: EclBaiter, corner: EclCorner, meteors: EclMeteors): Scene & { ecl: EclPlan } {
  const tanks = randomTankTowers();
  const others = BAITERS.filter((w) => w !== role);
  const mate = others[Math.floor(random() * others.length)];
  const [m1, m2] = others.filter((w) => w !== mate),
    marked = [m1, m2] as const;
  // The two-player towers, clockwise from A: you take the first, or the second when you go counterclockwise.
  const pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i));
  const cw = BAITERS.indexOf(role) < BAITERS.indexOf(mate),
    mine = pairSpots[cw ? 0 : 1],
    tower = ECL_TOWER_AT[mine];
  const wall = PORTAL_FOR[corner],
    portal = ECL_PORTAL[wall],
    stand = CORNER_STAND[corner];
  // The plan for the others: the marked players' walls (northOf), and the other tethers' corners.
  const { plan, soakers, towers, hitsOf, isMarked, onWall } = eclTowerRound(role, tanks, marked, meteors, corner);
  const why =
    role === "H1"
      ? "H1 always takes the first two-player tower clockwise from A."
      : role === "R2"
        ? "R2 always takes the first two-player tower counterclockwise from A."
        : cw
          ? `${mate} is in the middle with you. You come first, so you go clockwise.`
          : `${mate} is in the middle too: ${mate} comes first and goes clockwise, so you go counterclockwise.`;
  return {
    setup: [
      ...ECL_SETUP_START,
      "Not marked? Join them under the boss, then soak a two-player tower dead center.",
      "Its tether goes to you: stretch it to a corner.",
    ],
    boss: BOSS,
    overlays: [],
    party: { role },
    ecl: plan,
    // Your tether shows from the tether step (index 3) and follows you. No stretch distance is
    // known for it (BossMod only baits the line), so it never shows as stretched.
    tethers: {
      you: {
        portal,
        you: { t: "mark", x: tower[0], y: tower[1], label: role },
        fromStep: 3,
        fixed: true,
      },
    },
    steps: [
      {
        question: "Where do you stand?",
        zone: { c: ECL_START[role], r: 9 },
        answer: [asLine(ECL_START_AT[role])],
        party: eclStartParty(role, underBoss),
        // The markers come as you get there, on two of the others.
        reveal: startMarkers(marked),
        hits: [],
      },
      {
        question: `${marked[0]} and ${marked[1]} are marked. You are not. Where do you go?`,
        zone: { c: CENTER, r: HITBOX },
        cue: proximityDots(meteors),
        // The marked players go to their walls; everyone else stacks under the boss with you.
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 0) : "you")),
        answer: ["Under the boss, with the tanks and melee.", "The marked players drop their puddles along the north and south walls."],
      },
      {
        question: "Towers. Which one do you soak?",
        zone: { c: tower, r: ECL_SOAK_R },
        stand: tower,
        cue: [...allPuddles(meteors), ...towers],
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 5) : (soakers[x] ?? underBoss(x)))),
        answer: [`The ${mine.toUpperCase()} two-player tower, dead center.`, why, "A melee stands on its edge, by the boss."],
        // The towers go off: you soak your own, and the other three must miss you.
        reveal: hitsOf,
        hits: hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine),
      },
      {
        question: `A tether from the ${wall} portal. Where do you stretch it?`,
        zone: CORNER_BOX[corner],
        stand,
        cue: eclPortals(),
        answer: [
          `The ${corner.toUpperCase()} corner.`,
          `Opposite your portal is the ${OPPOSITE[wall]} wall. Then clockwise, to the corner.`,
        ],
        // All four lines go off. Yours goes through you; the other three must miss you.
        reveal: eclWraths(),
        hits: ECL_CORNERS.filter((c) => c !== corner).map(eclWrathAt),
        party: partyBy(role, (x) => eclEnd(plan, x)),
      },
    ],
    rule: [
      "Not marked? Stack under the boss.",
      "Two-player tower: dead center. H1 > H2 > R1 > R2, first clockwise from A.",
      "Tether: go to the wall opposite your portal, then clockwise to the corner.",
    ],
  };
}

/** The first line of an Ecliptic fireball drill's setup: your puddles' wall, or your tether's corner. */
const eclFireSetup = (p: EclPlace): string =>
  isEclCorner(p)
    ? `You took a tether. You stretched it to the ${p.toUpperCase()} corner.`
    : `You were marked. You dropped your puddles along the ${p.toUpperCase()} wall.`;

/** Ecliptic Stampede's Two-way Fireball: two Line Stacks, east and west. The south wall's player,
    and a tether in an east corner, join the east one (the mini-guide, 2:40). */
export function eclTwoWayScene(p: EclPlace, meteors: EclMeteors, plan: EclPlan): Scene {
  const east = p === "south" || p === "ne" || p === "se",
    tethered = isEclCorner(p),
    side = east ? "east" : "west";
  return {
    setup: [eclFireSetup(p), "The boss casts Two-way Fireball: two Line Stacks, east and west."],
    ordered: true,
    boss: BOSS,
    overlays: allPuddles(meteors),
    party: { role: plan.role, start: eclEnds(plan) },
    steps: [
      {
        question: "Which Line Stack do you join? Click it.",
        party: fireballParty(plan, false),
        zone: twoWaySpot(east, tethered ? TWO_WAY_TETHERED : TWO_WAY_MARKED),
        answer: tethered
          ? [`The ${side} Line Stack, behind the players by the boss.`, "The melee bait it under the boss, so stay farther out."]
          : [`The ${side} Line Stack, in max melee.`, "The melee bait it under the boss, in front of you."],
        // You join one Line Stack; the other must miss you.
        reveal: [twoWayFireball(CENTER, [0, 50]), twoWayFireball(CENTER, [100, 50])],
        hits: [twoWayFireball(CENTER, east ? [0, 50] : [100, 50])],
      },
    ],
    rule: TWO_WAY_RULE,
  };
}

/** Ecliptic Stampede's Four-way Fireball: Pair Stacks on the four closest players. A marked player
    takes NW (north wall) or NE (south wall), under the boss. A tethered player stays on their
    corner's intercard, further out, behind the player by the boss (the mini-guide, 2:25). The
    spot 24 units out is the app's choice. */
export function eclFourWayScene(p: EclPlace, meteors: EclMeteors, plan: EclPlan): Scene {
  const deg = isEclCorner(p) ? CORNER_DEG[p] : p === "south" ? 45 : 315;
  const z: Zone = isEclCorner(p) ? fourWayOut(deg, { c: POINT_AT(deg, 24), r: 7 }, meteors) : fourWayNear(deg, FOUR_WAY_NEAR[p]);
  return {
    setup: [eclFireSetup(p), "The boss casts Four-way Fireball: Pair Stacks on the four closest players."],
    ordered: true,
    boss: BOSS,
    overlays: allPuddles(meteors),
    party: { role: plan.role, start: eclEnds(plan) },
    steps: [
      {
        question: "Which Pair Stack do you take?",
        zone: z,
        party: fireballParty(plan, true),
        answer: isEclCorner(p)
          ? [`${p.toUpperCase()}, on your corner's intercardinal, behind the player by the boss.`]
          : p === "south"
            ? ["NE, under the boss."]
            : ["NW, under the boss."],
        // Four line stacks from the boss through the four closest pairs: NW, NE, SW and SE.
        reveal: [315, 45, 225, 135].map((a) => fourWayFireball(CENTER, POINT_AT(a, 10))),
        // You take yours; the other three must miss you.
        hits: [315, 45, 225, 135].filter((a) => a !== deg).map((a) => fourWayFireball(CENTER, POINT_AT(a, 10))),
      },
    ],
    rule: FOUR_WAY_RULE,
  };
}

/* Ecliptic Stampede for a melee (wtfdig; decisions): you stack under the boss with the tanks while
   two healers or ranged get the puddle markers. Then you soak a two-player tower on its edge by
   the boss (M1 the first clockwise from A, M2 the first counterclockwise), and wait inside his
   hitbox, M1 SW and M2 SE (Hector's video, 20:40), while the others take the tethers. A melee
   never gets puddles or a tether. Which towers are the tank towers, who is marked and where the
   proximity AoEs land are random. */
export function meleeEclScene(
  role: Role,
  meteors: EclMeteors = ECL_METEORS[Math.floor(random() * ECL_METEORS.length)],
): Scene & { ecl: EclPlan } {
  const tanks = randomTankTowers(),
    marked = randomMarked();
  const { plan, soakers, towers, hitsOf, isMarked, onWall } = eclTowerRound(role, tanks, marked, meteors);
  const cw = partyOf(role).lp === 1,
    pairSpots = ECL_CORNERS.filter((_c, i) => !tanks.includes(i)),
    mine = pairSpots[cw ? 0 : 1];
  const edge = towerEdge(ECL_TOWER_AT[mine]),
    wait = POINT_AT(cw ? 225 : 135, 5);
  return {
    setup: [
      ...ECL_SETUP_START,
      "Then soak a two-player tower, on its edge by the boss.",
      "The others take the tethers: wait under the boss.",
    ],
    boss: BOSS,
    overlays: [],
    party: { role, start: Object.fromEntries(BAITERS.map((w) => [w, ECL_START[w]])) },
    ecl: plan,
    steps: [
      {
        question: "Ecliptic Stampede starts. Where do you stand?",
        zone: { c: CENTER, r: HITBOX },
        answer: [asLine(ECL_START_AT[role]), "Melee never get the puddle markers."],
        party: eclStartParty(role, () => "you"),
        // The markers come as you get there, on two of the healers and ranged.
        reveal: startMarkers(marked),
        hits: [],
      },
      {
        question: `${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`,
        zone: { c: CENTER, r: HITBOX },
        cue: proximityDots(meteors),
        answer: ["Under the boss, with the tanks.", "The marked players drop their puddles along the north and south walls."],
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 0) : "you")),
      },
      {
        question: "Towers. Which one do you soak?",
        zone: meleeTowerZone(ECL_TOWER_AT[mine], edge),
        stand: edge,
        cue: [...allPuddles(meteors), ...towers],
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 5) : (soakers[x] ?? underBoss(x)))),
        answer: [
          `The ${mine.toUpperCase()} two-player tower, on its edge by the boss.`,
          `${role} takes the first two-player tower ${spotOf(ECL_TOWER_WAY, role)} from A.`,
          "A healer or ranged stands dead center, so the tether goes to them.",
        ],
        // The towers go off: you soak your own, and the other three must miss you.
        reveal: hitsOf,
        hits: hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine),
      },
      {
        question: "The others take the tethers. Where do you wait?",
        zone: { c: wait, r: 3.5 },
        cue: eclPortals(),
        answer: [`${spotOf(ECL_MELEE_WAIT, role)}, under the boss.`, "No tether goes to you, and the four tether lines miss you."],
        party: partyBy(role, (x) => eclEnd(plan, x)),
        reveal: eclWraths(),
        hits: eclWraths(),
      },
    ],
    rule: [
      "Melee: stack under the boss with the tanks.",
      "Two-player tower: on its edge by the boss. M1 clockwise from A, M2 counterclockwise.",
      "Then wait under the boss: M1 SW, M2 SE.",
    ],
  };
}

/** Two-way Fireball for a melee: bait the west (M1) or east (M2) Line Stack on the hitbox (wtfdig).
    The full fight passes the proximity AoEs and the plan of its Ecliptic Stampede. */
export function meleeTwoWayScene(role: Role, [meteors, plan]: [EclMeteors, EclPlan] = meleeFireTry(role)): Scene {
  const west = partyOf(role).lp === 1;
  return {
    setup: ["You waited by the boss.", "The boss casts Two-way Fireball: two Line Stacks, east and west."],
    ordered: true,
    boss: BOSS,
    overlays: allPuddles(meteors),
    party: { role, start: eclEnds(plan) },
    steps: [
      {
        question: "Which Line Stack do you bait? Click it.",
        party: fireballParty(plan, false),
        zone: twoWaySpot(!west, TWO_WAY_MELEE),
        answer: [`The ${spotOf(TWO_WAY_MELEE_SIDE, role)} Line Stack, under the boss.`, "You bait it: the others stand behind you."],
        reveal: [twoWayFireball(CENTER, [0, 50]), twoWayFireball(CENTER, [100, 50])],
        hits: [twoWayFireball(CENTER, west ? [100, 50] : [0, 50])],
      },
    ],
    rule: TWO_WAY_RULE,
  };
}
/** Four-way Fireball for a melee: bait SW (M1) or SE (M2) on the edge of his hitbox (wtfdig). */
export function meleeFourWayScene(role: Role, [meteors, plan]: [EclMeteors, EclPlan] = meleeFireTry(role)): Scene {
  const deg = byLp(role, 225, 135);
  return {
    setup: ["You waited by the boss.", "The boss casts Four-way Fireball: Pair Stacks on the four closest players."],
    ordered: true,
    boss: BOSS,
    overlays: allPuddles(meteors),
    party: { role, start: eclEnds(plan) },
    steps: [
      {
        question: "Which Pair Stack do you take?",
        party: fireballParty(plan, true),
        zone: fourWayNear(deg, { c: POINT_AT(deg, dist(FOUR_WAY_NEAR.north.c, CENTER)), r: FOUR_WAY_NEAR.north.r }),
        answer: [`${spotOf(ECL_MELEE_WAIT, role)}, under the boss.`],
        reveal: [315, 45, 225, 135].map((a) => fourWayFireball(CENTER, POINT_AT(a, 10))),
        hits: [315, 45, 225, 135].filter((a) => a !== deg).map((a) => fourWayFireball(CENTER, POINT_AT(a, 10))),
      },
    ],
    rule: FOUR_WAY_RULE,
  };
}

/* Ecliptic Stampede for a tank (wtfdig; decisions): under the boss with the melee while two
   healers or ranged get the puddle markers, then the first tank tower clockwise from A (MT) or
   counterclockwise (OT), then a tether: the wall opposite your portal, then clockwise to the
   corner. Which towers are the tank towers, who is marked, the proximity AoEs and your portal are
   random. */
export function tankEclScene(role: Role, corner: EclCorner, meteors: EclMeteors): Scene & { ecl: EclPlan } {
  const tanks = randomTankTowers(),
    marked = randomMarked();
  const { plan, soakers, towers, hitsOf, isMarked, onWall } = eclTowerRound(role, tanks, marked, meteors, corner);
  const cw = role === "MT",
    tankSpots = ECL_CORNERS.filter((_c, i) => tanks.includes(i)),
    mine = tankSpots[cw ? 0 : 1],
    tower = ECL_TOWER_AT[mine];
  const wall = PORTAL_FOR[corner],
    portal = ECL_PORTAL[wall],
    stand = CORNER_STAND[corner];
  return {
    setup: [...ECL_SETUP_START, "Then soak your tank tower alone.", "Its tether goes to you: stretch it to a corner."],
    boss: BOSS,
    overlays: [],
    party: { role, start: Object.fromEntries(BAITERS.map((w) => [w, ECL_START[w]])) },
    ecl: plan,
    // Your tether shows from the tether step (index 3) and follows you, as for a healer or ranged.
    tethers: { you: { portal, you: { t: "mark", x: tower[0], y: tower[1], label: role }, fromStep: 3, fixed: true } },
    steps: [
      {
        question: "Ecliptic Stampede starts. Where do you stand?",
        zone: { c: CENTER, r: HITBOX },
        answer: [asLine(ECL_START_AT[role]), "Tanks never get the puddle markers."],
        party: eclStartParty(role, () => "you"),
        reveal: startMarkers(marked),
        hits: [],
      },
      {
        question: `${marked[0]} and ${marked[1]} are marked. Where do you stay while they drop their puddles?`,
        zone: { c: CENTER, r: HITBOX },
        cue: proximityDots(meteors),
        answer: ["Under the boss, with the melee.", "The marked players drop their puddles along the north and south walls."],
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 0) : "you")),
      },
      {
        question: "Towers. Which one do you soak?",
        zone: tankTowerZone(tower, meteors),
        stand: tower,
        cue: [...allPuddles(meteors), ...towers],
        party: partyBy(role, (x) => (isMarked(x) ? onWall(x, 5) : (soakers[x] ?? underBoss(x)))),
        answer: [
          `The ${mine.toUpperCase()} tank tower, alone: anywhere in it.`,
          `${role} takes the first tank tower ${spotOf(ECL_TOWER_WAY, role)} from A.`,
        ],
        reveal: hitsOf,
        hits: hitsOf.filter((_h, i) => ECL_CORNERS[i] !== mine),
      },
      {
        question: `A tether from the ${wall} portal. Where do you stretch it?`,
        zone: CORNER_BOX[corner],
        stand,
        cue: eclPortals(),
        answer: [
          `The ${corner.toUpperCase()} corner.`,
          `Opposite your portal is the ${OPPOSITE[wall]} wall. Then clockwise, to the corner.`,
        ],
        reveal: eclWraths(),
        hits: ECL_CORNERS.filter((c) => c !== corner).map(eclWrathAt),
        party: partyBy(role, (x) => eclEnd(plan, x)),
      },
    ],
    rule: [
      "Tanks: stack under the boss.",
      "Tank tower: MT the first clockwise from A, OT the first counterclockwise.",
      "Tether: go to the wall opposite your portal, then clockwise to the corner.",
    ],
  };
}

/** Practice's Ecliptic Stampede: Puddles (m-ecl-start). */
// With no variant (a Learn picture), the example start: proximity AoEs NW and SE, marked with R2
// (with R1 when you are R2).
export const eclStartDrill: Drill["build"] = (role, v) => {
  const b = eclBaiter(role);
  return eclipticScene(b, v === "north" || v === "south" ? randomStart(b, v) : { meteors: "nw-se", partner: b === "R2" ? "R1" : "R2" });
};
/** Practice's Ecliptic Stampede: Towers and Tether (m-ecl-towers). */
export const eclTowersDrill: Drill["build"] = (role) => {
  const baiter = () => {
    const b = eclBaiter(role);
    return eclipticFreeScene(b, randomCorner(), randomStart(b, "none").meteors);
  };
  return byJobType(role, {
    Melee: () => meleeEclScene(role),
    Healer: baiter,
    Ranged: baiter,
    Tank: () => tankEclScene(role, randomCorner(), ECL_METEORS[Math.floor(random() * ECL_METEORS.length)]),
  })();
};
/** Practice's Ecliptic Stampede: Two-way Fireball (m-ecl-two). */
export const eclTwoWayDrill: Drill["build"] = (role, v) => {
  const baiter = () => eclTwoWayScene(...eclFireTry(eclBaiter(role), v));
  return byJobType(role, {
    Melee: () => meleeTwoWayScene(role),
    Healer: baiter,
    Ranged: baiter,
    Tank: () => eclTwoWayScene(...tankFireTry(role)),
  })();
};
/** Practice's Ecliptic Stampede: Four-way Fireball (m-ecl-four). */
export const eclFourWayDrill: Drill["build"] = (role, v) => {
  const baiter = () => eclFourWayScene(...eclFireTry(eclBaiter(role), v));
  return byJobType(role, {
    Melee: () => meleeFourWayScene(role),
    Healer: baiter,
    Ranged: baiter,
    Tank: () => eclFourWayScene(...tankFireTry(role)),
  })();
};
/** Practice's Heartbreak Kick (m-hb). */
export const kickDrill: Drill["build"] = (role, v) => kickScene(role, v === "tanks" ? "tanks" : "party");
