// Arena Split, Massive Meteor and Arcadion Avalanche: the scenes, with their text and what they draw.

import type { Band } from "../../../../../lib/attacks";
import { attackHits, CENTER, dist, inZone, zoneCenter } from "../../../../../lib/geometry";
import { baitAway } from "../../../../../lib/mechanics/baitAway";
import { groupedAOEs } from "../../../../../lib/mechanics/genericAOEs";
import { knockback } from "../../../../../lib/mechanics/knockback";
import { stack } from "../../../../../lib/mechanics/stackSpread";
import { type Tower, towers } from "../../../../../lib/mechanics/towers";
import { partyBy, ROLE_NAMES } from "../../../../../lib/party";
import { stackSpot } from "../../../../../lib/partyRoute";
import { random } from "../../../../../lib/random";
import { byJobType, byRole } from "../../../../../lib/roles";
import type {
  Drill,
  Lines,
  MarkOverlay,
  Overlay,
  PartySpot,
  PartySpots,
  Point,
  Puddle,
  Role,
  Scene,
  Step,
  StepResult,
  Zone,
} from "../../../../../types";
import {
  ATTACK,
  fireBreath,
  isStretched,
  LINE_PORTAL_OUT,
  MAJESTIC_PUDDLE,
  PLATFORM_X,
  soakTower,
  towerHit,
  wrathLine,
} from "../../attacks";
import { AVALANCHE_RULE, FLATLINER_RULE, massiveRule } from "../../rules";
import { BOSSMOD_SPLIT } from "../../source.gen";
import { bossmod } from "../../sources";
import { BOSS, partOf } from "../shared";
import {
  avalancheEdges,
  avalancheSlam,
  cornersAfter,
  ENDS,
  firstTower,
  firstTowerEnd,
  firstTowers,
  halfX,
  homeSide,
  type Knock,
  knockFor,
  massiveStacks,
  otherEnd,
  otherHalf,
  otherSide,
  partyPortals,
  platformMid,
  portalAt,
  type Quad,
  quadCorner,
  randomEnd,
  randomHalf,
  randomPath,
  randomSide,
  randomSplit,
  randomStackWearer,
  roundPair,
  SIDES,
  SPLIT_BACK,
  SPLIT_INNER,
  SPLIT_SOAK,
  SPLIT_TOWER,
  SPLIT_TOWER_SPOTS,
  type SplitEnd,
  type SplitHalf,
  type SplitPlan,
  type SplitPlans,
  type SplitRound,
  type SplitSide,
  type StackWearer,
  splitPlans,
  towerPortal,
  WAYMARK,
  whoAt,
} from "./plan";
import {
  clearOf,
  flatlinerLands,
  flatlinerSpot,
  flatlinerSpotOf,
  INNER_STRIP,
  knockDir,
  lineupSpot,
  lineupZone,
  lineWouldHit,
  markerBest,
  markerCorner,
  markerRect,
  markerSpot,
  splitPuddleAfter,
  tetherBest,
  tetherSpot,
  towerHalf,
  towerLands,
  WALL_STRIP,
} from "./zones";

/** The answers before Flatliner and at the lineup, for the healers and melee, who go south. */
const FLATLINER_WEST = ["Close to the boss, on his west side, a little south.", "You get knocked to the west platform, south end."];
const FLATLINER_EAST = ["Close to the boss, on his east side, a little south.", "You get knocked to the east platform, south end."];
const LINEUP_WEST = ["West platform (light party 1), south end.", "Healers and melee go south."];
const LINEUP_EAST = ["East platform (light party 2), south end.", "Healers and melee go south."];
/** The same for the ranged, who go north with the tanks. */
const FLATLINER_NW = ["Close to the boss, on his west side, a little north.", "You get knocked to the west platform, north end."];
const FLATLINER_NE = ["Close to the boss, on his east side, a little north.", "You get knocked to the east platform, north end."];
const LINEUP_NW = ["West platform (light party 1), north end.", "Tanks and ranged go north."];
const LINEUP_NE = ["East platform (light party 2), north end.", "Tanks and ranged go north."];
const SPLIT_TOWERS: Overlay[] = SPLIT_TOWER_SPOTS.map((p) => soakTower(p, SPLIT_SOAK));
/** Your tower step, from the library: the towers (towers), each soaked by the players `assigned`
    sends there, and your tower's knockback (knockback), which throws you from where you click.
    The step shows all four towers going off (Explosion); the three that are not yours must miss
    you. The zone stays M11S's own (towerHalf): the part of your tower that throws you `knock`. */
function towerStep(
  role: Role,
  side: SplitSide,
  end: SplitEnd,
  knock: Knock,
  assigned: Record<Role, Quad>,
): Pick<Step, "knock" | "reveal" | "revealOnSpot" | "hits"> {
  const list: Tower[] = SPLIT_TOWER_SPOTS.map((at) => {
    const q = QUADS.find(({ sd, e }) => SPLIT_TOWER[sd][e] === at);
    // No count: the Avalanche Learn picture rolls a plan that may not fill each tower with two.
    return { at, soakers: ROLE_NAMES.filter((x) => assigned[x].side === q?.sd && assigned[x].end === q?.e) };
  });
  // The hits are the three towers that are not yours, the same whoever soaks them, so the part is
  // kept for your tower alone: the full fight soaks the towers in many orders.
  const soaked = partOf(["splitTowers", role, side, end], () => towers(ATTACK, { ability: bossmod("ExplosionTower"), role, towers: list }));
  const half = towerHalf(side, end, knock);
  const thrown = partOf(["splitTowerKnock", role, side, end, knock], () =>
    knockback(ATTACK, {
      from: SPLIT_TOWER[side][end],
      distance: BOSSMOD_SPLIT.towerKnockback,
      role,
      spots: { [role]: "fn" in half ? half.label : zoneCenter(half) },
      land: towerLands(side, end, knock),
    }),
  );
  return { knock: thrown.knock, reveal: SPLIT_TOWER_SPOTS.map(towerHit), revealOnSpot: thrown.revealOnSpot, hits: soaked.hits };
}
/** The four quadrants, in the order of SIDES, then ENDS. */
const QUADS = SIDES.flatMap((sd) => ENDS.map((e) => ({ sd, e })));
const quadrant = (side: SplitSide, end: SplitEnd): string => (end === "north" ? "N" : "S") + (side === "west" ? "W" : "E");
/** Your mark on the arena, where you stood at the end of the last tethers and markers: the outer
    corner at that end of the platform, clear of its tower and of the tower's label. */
const lastSpot = (role: Role, side: SplitSide, end: SplitEnd): MarkOverlay => ({
  t: "mark",
  x: side === "west" ? PLATFORM_X.west[0] + 5 : PLATFORM_X.east[1] - 5,
  y: end === "north" ? 5 : 95,
  label: role,
});
/** The four tether portals, as the arena draws them. */
export const portalsOf = (endsSide: SplitSide): Overlay[] =>
  SIDES.flatMap((sd) =>
    ENDS.map((h): Overlay => {
      const [x, y] = portalAt(sd, h, endsSide);
      return { t: "portal", x, y, vert: false };
    }),
  );
/** How far apart two players in one tower stand, at least: the app's choice. */
const TOWER_APART = 4;
/** Where each player soaks their tower, on the side that knocks them to `to`: across to the other
    platform, or along to the other end. Two in one tower with the same knock stand side by side,
    both inside the part of the tower that throws them there (towerHalf), as your click must be. */
function towerParty(
  role: Role,
  towers: Record<Role, Quad>,
  to: (x: Role) => Quad,
): { party: PartySpots; from: Partial<Record<Role, Point>> } {
  const mine = towers[role],
    myTo = to(role),
    myZone = towerHalf(mine.side, mine.end, myTo.side !== mine.side ? "across" : "along");
  const party: PartySpots = {},
    from: Partial<Record<Role, Point>> = {},
    used: Point[] = ["fn" in myZone ? myZone.label : zoneCenter(myZone)];
  for (const x of ROLE_NAMES.filter((y) => y !== role)) {
    const t = towers[x],
      d = to(x),
      knock: Knock = d.side !== t.side ? "across" : "along";
    from[x] = SPLIT_TOWER[t.side][t.end];
    if (t.side === mine.side && t.end === mine.end && d.side === myTo.side && d.end === myTo.end) {
      party[x] = "you";
      continue;
    }
    const z = towerHalf(t.side, t.end, knock),
      at = "fn" in z ? z.label : zoneCenter(z);
    // A spot in the half, clear of the players already in the tower.
    const free = (q: Point): boolean => inZone(q, z) && used.every((u) => dist(q, u) >= TOWER_APART);
    const p = used.some((q) => dist(q, at) < TOWER_APART) ? stackSpot(x, at, { inside: free }) : at;
    used.push(p);
    party[x] = p;
  }
  return { party, from };
}

/** The side portal lines (Majestic Meteorain): one line covers a half of each platform's width,
    along its whole length. When it covers the inner half of one platform, it covers the outer
    half of the other (Hector's video and wtfdig). `covered` is the half of `side` it covers. */
export function portalLines(side: SplitSide, covered: SplitHalf): Overlay[] {
  const band = (sd: SplitSide, h: SplitHalf): Overlay => {
    const [x0, x1] = halfX(sd, h);
    return { t: "lane", rect: [x0, 0, x1, 100], soft: true };
  };
  const [x0, x1] = halfX(side, covered);
  // The tag sits north of the middle, clear of waymarks B and D and of the first puddle.
  return [band(side, covered), band(otherSide(side), otherHalf(covered)), { t: "tag", x: (x0 + x1) / 2, y: 33, text: "PORTAL LINES" }];
}
/** The portals of the side portal lines, before they go off: one per line, LINE_PORTAL_OUT outside
    the north or the south wall (`lineEnd`: "either north or south", Hector's video, 12:39). Each
    line runs from its portal along the whole platform. You work out from them which half is hit. */
export function portalLinePortals(side: SplitSide, covered: SplitHalf, lineEnd: SplitEnd): Overlay[] {
  const y = lineEnd === "north" ? -LINE_PORTAL_OUT : 100 + LINE_PORTAL_OUT;
  const at = (sd: SplitSide, h: SplitHalf): Overlay => {
    const [x0, x1] = halfX(sd, h);
    return { t: "portal", x: (x0 + x1) / 2, y, vert: true };
  };
  return [at(side, covered), at(otherSide(side), otherHalf(covered))];
}

/** How to read the side portal lines before they go off. */
const PORTAL_LINES_WHY = "Each portal line runs from its portal along the whole platform.";
const SPLIT_ROUND_RULE: Lines = [
  "No tether: go in close to bait Fire Breath.",
  "Tether: wait a step back until the markers are out.",
  "Everyone baits the first puddle in close.",
  "Then each puddle just outside the last, toward your end.",
  "Tether: stretch it across: a south portal means the north end.",
  "No tether: your end is where you got knocked.",
  "Then a tether goes to the wall, a marker to the waymark's wall-side corner.",
  "Both stay out of the portal lines.",
];

/** Each other tethered player at the lineup: who, where, and their tether's portal. Each platform
    has two tethered players, one at each end, each stretched from a portal on the other side, at
    the opposite end. */
function othersAtLineup(r: SplitRound): { who: Role; p: Point; portal: Point }[] {
  const spots = SIDES.flatMap((sd) => ENDS.map((e) => ({ sd, e }))).filter(({ sd, e }) => !(r.tether && sd === r.side && e === r.end));
  return spots.flatMap(({ sd, e }) => {
    const who = whoAt(r.plan, { side: sd, end: e }, true);
    if (!who) return [];
    return [
      {
        who,
        p: tetherBest(sd, e, sd === r.side ? r.covered : otherHalf(r.covered)),
        portal: portalAt(otherSide(sd), otherEnd(e), r.endsSide),
      },
    ];
  });
}
/** The other players' tethers going off (Majestic Meteowrath): a line from each portal through
    its player. They must miss you. Drawn faint, so your own line and your spot read first (the
    owner, issue 151). */
const otherWraths = (r: SplitRound): Band[] => othersAtLineup(r).map(({ p, portal }) => ({ ...wrathLine(portal, p), faint: true }));
/** Every tether's line at the lineup, yours too when you have one, with each player at the best
    spot. */
const allWraths = (r: SplitRound): Band[] => [
  ...(r.tether ? [wrathLine(portalAt(otherSide(r.side), otherEnd(r.end), r.endsSide), tetherBest(r.side, r.end, r.covered))] : []),
  ...otherWraths(r),
];
/** Where each Fire Breath marker stands at the lineup, you too without a tether: the best spot
    by the number waymark at its end, clear of the tethers' lines. In the order of SIDES, then
    ENDS. */
function markerSpots(r: SplitRound): { sd: SplitSide; e: SplitEnd; p: Point }[] {
  // A round is built often and the spots take a while to find, so each pattern is found once.
  const key = [r.tether, r.side, r.end, r.covered, r.endsSide].join(),
    known = MARKER_SPOTS.get(key);
  if (known) return known;
  const spots = SIDES.flatMap((sd) =>
    ENDS.map((e) => ({ sd, e, p: markerBest(sd, e, sd === r.side ? r.covered : otherHalf(r.covered), allWraths(r)) })),
  );
  MARKER_SPOTS.set(key, spots);
  return spots;
}
const MARKER_SPOTS = new Map<string, { sd: SplitSide; e: SplitEnd; p: Point }[]>();
/** Where each Fire Breath marker other than you stands at the lineup. With a tether you have no
    marker, so all four stand there. */
const markersAtLineup = (r: SplitRound): Point[] => markersWho(r).map(({ p }) => p);
/** The other markers at the lineup: who, and where. */
const markersWho = (r: SplitRound): { who: Role | undefined; p: Point }[] =>
  markerSpots(r)
    .filter(({ sd, e }) => r.tether || sd !== r.side || e !== r.end)
    .map(({ sd, e, p }) => ({ who: whoAt(r.plan, { side: sd, end: e }, false), p }));
/** The markers' Fire Breath: a line from the boss through each marked player. */
const otherBreaths = (r: SplitRound): Band[] => markersAtLineup(r).map((p) => fireBreath(CENTER, p));
/** The other markers at the lineup: the players with no tether, other than you, each with its
    Fire Breath. Drawn faint, so your own line and your spot read first (the owner, issue 151). */
function otherMarkers(r: SplitRound): Overlay[] {
  return markersWho(r).map(({ p }) => ({ ...fireBreath(CENTER, p), faint: true }));
}
/** Your best spot with a marker, without a tether. */
const yourMarkerSpot = (r: SplitRound): Point =>
  markerSpots(r).find(({ sd, e }) => sd === r.side && e === r.end)?.p ?? markerCorner(r.side, r.end, r.covered);
/** Your own Fire Breath, without a tether: through your best spot. */
const yourBreath = (r: SplitRound): Band => fireBreath(CENTER, yourMarkerSpot(r));
/** The other players' lines at the lineup (the library's baitAway): each tether's Majestic
    Meteowrath from its portal through its player, and each marker's Fire Breath from the boss
    through theirs. They must miss you where you stand, at `at`. Your own line is drawn by the
    step's reveal and the lineup zones are M11S's own, so only these hits are used. */
function lineupHits(role: Role, r: SplitRound, at: Point): Overlay[] {
  const wrath = bossmod("MajesticMeteowrathRect"),
    others = othersAtLineup(r),
    markers = markersWho(r).map(({ who, p }) => {
      if (!who) throw new Error("Arena Split: a Fire Breath marker with no player");
      return { who, p };
    });
  return partOf(["lineup", role, at, others, markers], () =>
    baitAway(ATTACK, {
      ability: bossmod("FireBreathRect"),
      role,
      baits: [
        ...others.map(({ who, portal: from }) => ({ on: who, from, ability: wrath })),
        ...markers.map(({ who }) => ({ on: who, from: CENTER })),
      ],
      spots: { [role]: at, ...Object.fromEntries([...others, ...markers].map(({ who, p }) => [who, p])) },
      // The full fight builds many lineups, and the area is not used, so it reaches only a unit.
      reach: LINEUP_REACH,
    }),
  ).hits;
}
/** How far the unused area of a lineup part reaches, in units: the app's choice. */
const LINEUP_REACH = 1;

/** Why a lineup spot at p is not correct, as one sentence, for the screen after an incorrect click:
    the wrong platform or end, the third puddle, the portal lines, another marker's Fire Breath or
    another tether's line, or (with a tether) a tether that is not stretched. Undefined when none
    of these says it. */
function lineupWhyNot(r: SplitRound, portal: Point | null): (p: Point, results: StepResult[]) => string | undefined {
  return (p, results) => {
    const [x0, x1] = PLATFORM_X[r.side];
    if (p[0] < x0 || p[0] > x1) return "That is not your platform.";
    if (r.end === "north" ? p[1] > 50 : p[1] < 50)
      return portal
        ? "Stretch your tether across: " + otherEnd(r.end) + " portal, " + r.end + " end."
        : "Your end is the " + r.end + " end.";
    const puddle = results.at(-1)?.drop;
    if (puddle && dist(p, puddle) < MAJESTIC_PUDDLE.r) return "The third puddle is still there.";
    if (portalLines(r.side, r.covered).some((o) => o.t === "lane" && attackHits(o, p))) return "The portal lines hit you there.";
    const breath = markersWho(r).find((m) => attackHits(fireBreath(CENTER, m.p), p));
    if (breath?.who) return breath.who + "'s Fire Breath hits you there.";
    const line = othersAtLineup(r).find((o) => attackHits(wrathLine(o.portal, o.p), p));
    if (line) return line.who + "'s tether line hits you there.";
    if (!portal)
      return inZone(p, { rect: markerRect(r.side, r.end, r.covered) })
        ? undefined
        : "Stand at waymark " + WAYMARK[r.side][r.end].n + "'s wall-side corner.";
    if (!isStretched(portal, p)) return "Your tether is not stretched there.";
    if (Math.min(p[1], 100 - p[1]) > WALL_STRIP) return "Go right up to the " + r.end + " wall.";
    // Your own line runs from your portal through you: it must miss the other players.
    const own = wrathLine(portal, tetherBest(r.side, r.end, r.covered)).w;
    const players = [...othersAtLineup(r).map((o) => ({ who: o.who, p: o.p })), ...markersWho(r)];
    const hit = players.find((o) => o.who && !clearOf(p, lineWouldHit(portal, o.p, own)));
    return hit ? "From there, your tether line hits " + hit.who + "." : undefined;
  };
}

/* Where the others stand through a round (Hector's video, 13:35 to 15:15): the tethered ones a
   step back and the markers in close for Fire Breath; everyone in close for the first puddle; then
   in pairs toward their end, one tethered and one marker; then each tethered player at the wall
   and each marker by their waymark. Your pair is the other player of your quadrant. Where in a
   spot each stands, so every mark shows, is the app's choice. `knocked` is the end the towers
   threw you to, and `mate` with you: your tower mate, when neither of you has a tether (roundPair). */
function roundParty(
  role: Role,
  r: SplitRound,
  knocked: SplitEnd,
  mate?: Role,
): {
  you: Point;
  start: Partial<Record<Role, Point>>;
  wait: PartySpots;
  first: PartySpots;
  puddle: (k: number) => PartySpots;
  lineup: PartySpots;
} {
  const others = ROLE_NAMES.filter((x) => x !== role),
    mine = r.plan[role];
  const thrown = (x: Role): SplitEnd => (x === role || x === mate ? knocked : r.plan[x].end);
  /** Where the towers threw a player: in their quadrant, toward its end. */
  const landed = (x: Role): Point => inPair(x, [platformMid(r.plan[x].side), thrown(x) === "north" ? 20 : 80]);
  const pair = (x: Role): boolean => r.plan[x].side === mine.side && r.plan[x].end === mine.end;
  const y = (e: SplitEnd): number => (e === "north" ? 45 : 55);
  const by = (at: (x: Role) => PartySpot): PartySpots => Object.fromEntries(others.map((x) => [x, at(x)]));
  /** The pair of quadrant q: its tethered player on the spot, its marker beside them. */
  const inPair = (x: Role, p: Point): Point => (r.plan[x].tether ? p : stackSpot(x, p));
  const strip = (sd: SplitSide): number => (INNER_STRIP[sd][0] + INNER_STRIP[sd][1]) / 2;
  const lineup = new Map<Role, Point>([
    ...othersAtLineup(r).map((o) => [o.who, o.p] as const),
    ...markersWho(r).flatMap((m) => (m.who ? [[m.who, m.p] as const] : [])),
  ]);
  return {
    you: landed(role),
    start: Object.fromEntries(others.map((x) => [x, landed(x)])),
    wait: by((x) => [zoneCenter(r.plan[x].tether ? SPLIT_BACK[r.plan[x].side] : SPLIT_INNER[r.plan[x].side])[0], y(r.plan[x].end)]),
    first: by((x) => (r.plan[x].side === mine.side ? "you" : stackSpot(x, zoneCenter(SPLIT_INNER[r.plan[x].side])))),
    puddle: (k) =>
      by((x) =>
        pair(x) ? "you" : inPair(x, [strip(r.plan[x].side), 50 + (r.plan[x].end === "north" ? -1 : 1) * k * (MAJESTIC_PUDDLE.r + 1)]),
      ),
    lineup: by((x) => lineup.get(x) ?? zoneCenter(SPLIT_INNER[r.plan[x].side])),
  };
}

/** One round of tethers and Fire Breath markers, on your platform, ending at your end. Without a
    tether you bait Fire Breath and get a marker. */
export function splitRound(role: Role, r: SplitRound): Scene {
  const { tether, side, end, covered } = r,
    wm = WAYMARK[side][end],
    next = splitPuddleAfter(side, end);
  const far = otherSide(side),
    toward = otherEnd(end),
    portal = portalAt(far, toward, r.endsSide);
  // Your end changes each round. A tag marks it once you answer the second puddle, the first step
  // that walks toward it, so it teaches without giving the answer away. Its spot is the app's.
  const yourEnd: Overlay = { t: "tag", x: platformMid(side), y: end === "north" ? 10 : 90, text: "YOUR END" };
  const pair = tether ? undefined : r.pair,
    knocked = pair?.walk ? otherEnd(end) : end;
  const whyEnd = tether
    ? "Stretch your tether across: " + toward + " portal, " + end + " end."
    : pair
      ? pair.walk
        ? `${pair.who} stayed at the other end, so you took this one.`
        : `${pair.who} walked to the other end.`
      : "Your end is where you got knocked.";
  // Before your first answer you stand where the towers threw you, like the others.
  const party = roundParty(role, r, knocked, pair?.who),
    puddle = majesticDrop(role, side);
  const you: MarkOverlay = {
    t: "mark",
    x: party.you[0],
    y: party.you[1],
    label: role,
  };
  const sc: Scene = {
    setup: [
      tether ? "You have a tether. You are on the " + side + " platform." : "No tether. You are on the " + side + " platform.",
      tether
        ? "Your portal is on the " + far + " side, toward the " + toward + "."
        : pair
          ? `${pair.who} has no tether either: you were both knocked to the ${knocked} end.`
          : "You got knocked to the " + end + " end.",
      ...(pair
        ? [
            pair.walk
              ? `${pair.who} stays there, so you walk to the ${end} end.`
              : `${pair.who} walks to the ${otherEnd(end)} end, so you stay.`,
            "No fixed rule: show where you go with body language.",
          ]
        : []),
      "Three puddles drop on the party, one after another.",
    ],
    ordered: true,
    platforms: {},
    boss: BOSS,
    overlays: portalsOf(r.endsSide),
    tethers: { ...(tether ? { you: { portal, you } } : {}), party: partyPortals(role, r.plan, r.endsSide) },
    party: { role, start: { ...party.start, [role]: party.you } },
    steps: [
      ...(tether
        ? [
            {
              question: "Where do you wait for the Fire Breath markers?",
              zone: SPLIT_BACK[side],
              party: party.wait,
              answer: [
                "A step back from the middle of the platform's inner edge.",
                "Fire Breath marks the four players closest to the boss.",
              ],
            },
            {
              question: "Where do you bait the first puddle?",
              zone: SPLIT_INNER[side],
              drop: puddle,
              party: party.first,
              answer: ["In close, at the middle of the platform's inner edge.", "Bait the puddles with the party."],
            },
          ]
        : [
            {
              question: "No tether. Where do you go?",
              zone: SPLIT_INNER[side],
              drop: puddle,
              party: party.first,
              answer: ["In close, at the middle of the platform's inner edge.", "Bait Fire Breath and the first puddle there."],
            },
          ]),
      {
        question: "Second puddle?",
        zoneFrom: next,
        drop: puddle,
        party: party.puddle(1),
        reveal: [yourEnd],
        answer: ["Just outside the first puddle, toward the " + end + " end.", whyEnd, "Stay tight against the inner edge."],
      },
      {
        question: "Third puddle?",
        zoneFrom: next,
        drop: puddle,
        party: party.puddle(2),
        answer: ["Just outside the second puddle, toward the " + end + " end again.", "Stay tight against the inner edge."],
      },
      tether
        ? {
            question: "The portal lines cover half of each platform. Where do you stretch your tether?",
            zoneFrom: tetherSpot({
              side,
              end,
              covered,
              portal,
              lines: [...otherWraths(r), ...otherBreaths(r)],
              players: [...othersAtLineup(r).map((o) => o.p), ...markersAtLineup(r)],
            }),
            // Your own line goes through you, as it should; the others' lines and Fire Breath must miss you.
            whyNot: lineupWhyNot(r, portal),
            cue: portalLinePortals(side, covered, r.lineEnd ?? "north"),
            reveal: [
              ...portalLines(side, covered),
              wrathLine(portal, tetherBest(side, end, covered)),
              ...otherWraths(r),
              ...otherMarkers(r),
            ],
            hits: lineupHits(role, r, tetherBest(side, end, covered)),
            party: party.lineup,
            answer: [
              "The " + end + " wall, just outside the portal lines.",
              "Stretch it across: " + toward + " portal, " + end + " end.",
              PORTAL_LINES_WHY,
              "Stay out of the third puddle.",
            ],
          }
        : {
            question: "The portal lines cover half of each platform. You have a marker. Where do you stand?",
            zoneFrom: markerSpot(side, end, covered, [...otherWraths(r), ...otherBreaths(r)]),
            // Your own Fire Breath goes through you, as it should; the others' lines must miss you.
            whyNot: lineupWhyNot(r, null),
            cue: portalLinePortals(side, covered, r.lineEnd ?? "north"),
            reveal: [...portalLines(side, covered), yourBreath(r), ...otherWraths(r), ...otherMarkers(r)],
            hits: lineupHits(role, r, yourMarkerSpot(r)),
            party: party.lineup,
            answer: [
              "The wall-side corner of waymark " + wm.n + ", out of the portal lines.",
              PORTAL_LINES_WHY,
              "Stay out of the third puddle.",
            ],
          },
    ],
    rule: SPLIT_ROUND_RULE,
  };
  // Every tether resolves at the last step: each one's line goes off (Majestic Meteowrath).
  return { ...sc, tethers: { ...sc.tethers, resolveStep: sc.steps.length - 1 } };
}

/** A Majestic Meteor puddle (the library's baitAway with `drop`): one drops on every player in
    turn and stays on the floor. Its spot is where you bait the first one, the middle of your
    platform's inner edge. */
function majesticDrop(role: Role, side: SplitSide): Puddle {
  const { drop } = partOf(["majesticDrop", role, side], () =>
    baitAway(ATTACK, {
      ability: bossmod("MajesticMeteorAOE"),
      role,
      baits: ROLE_NAMES.map((on) => ({ on })),
      spots: { [role]: zoneCenter(SPLIT_INNER[side]) },
      drop: bossmod("MajesticMeteorAOE").cast,
    }),
  );
  if (!drop) throw new Error("Majestic Meteor drops no puddle");
  return drop;
}

/** "east", "south"...: the way a unit vector points. */
const way = (d: Point): string => (d[0] > 0.5 ? "east" : d[0] < -0.5 ? "west" : d[1] > 0 ? "south" : "north");
/** The answer for a tower: which side of it, and why. */
function towerAnswer(side: SplitSide, end: SplitEnd, knock: Knock, tether: boolean): Lines {
  const at = "The " + way(knockDir(side, end, knock)) + " side of the " + quadrant(side, end) + " tower";
  if (knock === "across") return [at + ", facing the other platform.", "Your tether's portal is on your side: get knocked across."];
  return [
    at + ", facing the platform's middle.",
    tether ? "Your tether's portal is already across: stay on this platform." : "No tether: stay, and land at the other end.",
  ];
}
const TOWER_RULE: Lines = [
  "A tower knocks you straight away from its middle.",
  "Tether, portal on your side: stand facing the other platform.",
  "Tether, portal already across: stand facing the platform's middle.",
  "No tether: stand facing the platform's middle.",
];

/** The first towers: your light party's tower, at your job type's end (Hector No Buddies). With a
    tether, it runs from its portal to you from the start, so you see before the knockback which
    way to go. In the full fight the tethers come with the towers (cactbot's "--tethers--"), so the
    other tethered players show theirs too. `endsSide` is the side whose portals are near the ends. */
export function firstTowersScene(role: Role, tether: { portal: Point } | null, endsSide: SplitSide, plans?: SplitPlans): Scene {
  const home = homeSide(role),
    end = firstTowerEnd(role),
    at = SPLIT_TOWER[home][end],
    knock = knockFor(home, tether?.portal ?? null);
  const mark: MarkOverlay = { t: "mark", x: at[0], y: at[1], label: role };
  // Everyone soaks their first tower and lands where they resolve the first round.
  const you1: Quad = knock === "across" ? { side: otherSide(home), end } : { side: home, end: otherEnd(end) };
  const r1 = (plans ?? splitPlans(role, tether !== null, you1, randomPath(role, tether !== null).you2)).r1;
  const towers = towerParty(role, firstTowers(), (x) => (x === role ? you1 : r1[x]));
  return {
    setup: [
      "Four towers appear: two on each platform.",
      "Every player soaks a tower.",
      tether ? "You have a tether this time." : "No tether this time.",
    ],
    platforms: {},
    boss: BOSS,
    overlays: [...SPLIT_TOWERS, ...portalsOf(endsSide)],
    tethers: { ...(tether ? { you: { portal: tether.portal, you: mark } } : {}), party: partyPortals(role, r1, endsSide) },
    // Each player starts at their tower, as the lineup left them (Hector's video, 12:53). You start
    // in its middle, your tether's end, which is in neither half: your lineup spot can be in the answer.
    party: { role, start: { ...Object.fromEntries(ROLE_NAMES.filter((x) => x !== role).map((x) => [x, lineupSpot(x)])), [role]: at } },
    steps: [
      {
        question: "Where in your tower do you stand?",
        zoneFrom: () => towerHalf(home, end, knock),
        ...towerStep(role, home, end, knock, firstTowers()),
        party: towers.party,
        partyKnock: towers.from,
        answer: [
          ...towerAnswer(home, end, knock, tether !== null),
          byRole(role, {
            H1: "Your tower is the SW one, with M1.",
            H2: "Your tower is the SE one, with M2.",
            M1: "Your tower is the SW one, with H1.",
            M2: "Your tower is the SE one, with H2.",
            R1: "Your tower is the NW one, with MT.",
            R2: "Your tower is the NE one, with OT.",
            MT: "Your tower is the NW one, with R1.",
            OT: "Your tower is the NE one, with R2.",
          }),
        ],
      },
    ],
    rule: TOWER_RULE,
  };
}

/** The second towers: soak the tower in the quadrant where you ended the first round. With a
    tether, it runs from its portal to your mark. The other tethered players of the second round
    show theirs too. `endsSide` is the side whose portals are near the ends. */
export interface SplitTowersOptions {
  /** The quadrant where you ended the first round. */
  side: SplitSide;
  end: SplitEnd;
  tether: { portal: Point } | null;
  endsSide: SplitSide;
  plans?: SplitPlans;
}

export function splitTowers(role: Role, { side, end, tether, endsSide, plans }: SplitTowersOptions): Scene {
  const mark = lastSpot(role, side, end),
    knock = knockFor(side, tether?.portal ?? null);
  const mine = tether && mark.t === "mark" ? { portal: tether.portal, you: mark } : undefined;
  // Everyone soaks the tower where they ended the first round, and lands where they resolve the second.
  const you2: Quad = knock === "across" ? { side: otherSide(side), end } : { side, end: otherEnd(end) };
  const { r1, r2 } = plans ?? splitPlans(role, tether === null, { side, end }, you2);
  const towers = towerParty(role, r1, (x) => (x === role ? you2 : r2[x]));
  return {
    setup: ["Four towers again, one in each quadrant.", tether ? "You have a tether this time." : "No tether this time."],
    platforms: {},
    boss: BOSS,
    // With a tether, your mark is the tether's end, drawn with it.
    overlays: [...SPLIT_TOWERS, ...portalsOf(endsSide), ...(mine ? [] : [mark])],
    tethers: { ...(mine ? { you: mine } : {}), party: partyPortals(role, r2, endsSide) },
    party: { role, start: { ...cornersAfter(role, r1), [role]: [mark.x, mark.y] } },
    steps: [
      {
        question: "Which tower, and which side of it?",
        zoneFrom: () => towerHalf(side, end, knock),
        ...towerStep(role, side, end, knock, r1),
        party: towers.party,
        partyKnock: towers.from,
        answer: [...towerAnswer(side, end, knock, tether !== null), "Your tower is in the quadrant you ended in."],
      },
    ],
    rule: ["Towers: the quadrant you ended the last tethers and markers in.", ...TOWER_RULE],
  };
}

/** How many times Massive Meteor hits: cactbot's "Massive Meteor x5". */
const MASSIVE_HITS = 5;
/** Massive Meteor: the four players on a platform stack in close, at the middle of its inner edge.
    The stack goes on one player of each platform and hits five times. Before it, the player with
    the marker stands near the outer corner of one end, where the last towers left them, with
    room for the marker's arrows: the app's choice. */
export function massiveScene(role: Role, side: SplitSide, w: StackWearer, plan: SplitPlan): Scene {
  const you = w.who === role,
    IN = 8;
  // The four on each platform stack in close at its inner edge: one stack a platform.
  const stacks = massiveStacks(plan);
  const part = stack(ATTACK, { ability: bossmod("MassiveMeteorStack"), role, stacks, min: 4, max: 4, hits: MASSIVE_HITS });
  const on: MarkOverlay = {
    t: "mark",
    x: side === "west" ? PLATFORM_X.west[0] + IN : PLATFORM_X.east[1] - IN,
    y: w.end === "north" ? IN : 100 - IN,
    label: w.who,
  };
  return {
    setup: [
      "Massive Meteor: a five-hit stack on one player of each platform.",
      "You are on the " + side + " platform.",
      you ? "You have the stack marker." : w.who + " has the stack marker.",
    ],
    // You start where the last tethers and markers left you: in your quadrant's corner, or with the marker.
    platforms: {},
    boss: BOSS,
    overlays: [],
    headMark: { on, you, n: MASSIVE_HITS },
    party: { role, start: { ...cornersAfter(role, plan), [role]: you ? [on.x, on.y] : quadCorner(plan[role], plan[role].tether) } },
    steps: [
      {
        question: "Where do you stack?",
        ...part,
        // The zone on a platform is M11S's own: the middle of its inner edge, not the whole circle.
        zone: SPLIT_INNER[side],
        answer: [
          "In close, at the middle of the platform's inner edge.",
          "All four on the platform stack, so the melee can hit the boss.",
          ...byJobType(role, { Healer: ["Both healers may end on one platform: stay near the middle."], Melee: [], Ranged: [], Tank: [] }),
        ],
      },
    ],
    rule: massiveRule(role),
  };
}

/** Arcadion Avalanche: the boss faces one platform and grabs it. The towers knock you to the
    other platform, behind him. He turns to it over the north or the south side and slams the
    platform down on most of it; the far end, away from his turn, is safe (wtfdig). */
/** The slam's four abilities, one for each safe corner: one attack (BossMod's GroupedAOEs). The
    boss's own casts (ArcadionAvalancheBoss1 to 4) have no size; these hit. */
const AVALANCHE_SLAMS = [
  bossmod("ArcadionAvalanchePlatform1"),
  bossmod("ArcadionAvalanchePlatform2"),
  bossmod("ArcadionAvalanchePlatform3"),
  bossmod("ArcadionAvalanchePlatform4"),
];

/** Arcadion Avalanche: you stand in the quadrant `side` and `end`, the boss faces `face`
    and turns toward `swing`. `plan` is the second round's; left out (a Learn picture), any
    valid round is rolled. */
export interface AvalancheOptions {
  side: SplitSide;
  end: SplitEnd;
  face: SplitSide;
  swing: SplitEnd;
  plan?: SplitPlan;
}

export function avalancheScene(role: Role, { side, end, face, swing, plan }: AvalancheOptions): Scene {
  const back = otherSide(face),
    safe = otherEnd(swing),
    wm = WAYMARK[back][safe],
    mine = lastSpot(role, side, end);
  // Everyone soaks the tower of their quadrant and lands on the back platform (Hector's video, 17:00).
  let r2 = plan;
  if (!r2) {
    // Rolled one per line, in this order, so the codes keep their patterns.
    const t1 = random() < 0.5;
    const pathT1 = random() < 0.5;
    r2 = splitPlans(role, t1, randomPath(role, pathT1).you1, { side, end }).r2;
  }
  const land = (q: Quad): Quad => (q.side === back ? { side: back, end: otherEnd(q.end) } : { side: back, end: q.end });
  const assigned = { ...r2, [role]: { side, end, tether: false } },
    towers = towerParty(role, assigned, (x) => land(x === role ? { side, end } : r2[x]));
  const f = face === "west" ? 270 : 90,
    dir = (f === 270) === (swing === "north") ? 1 : -1;
  // His turn: half a circle around him, 17 units out, with an arrowhead at its end. The app's choice.
  const turn: Overlay[] = [{ t: "turn", x: 50, y: 50, r: 17, from: f, to: f + dir * 180 }];
  // The far outer corner of your platform, past the slam's edge. The zone on a platform is M11S's own.
  const { inner, outer, far, cut } = avalancheEdges(back, safe);
  const tri: Point[] = [
    [inner, far],
    [outer, far],
    [outer, cut],
  ];
  const corner: Zone = {
    fn: (p) => attackHits({ t: "poly", pts: tri }, p),
    label: [(inner + 2 * outer) / 3, (2 * far + cut) / 3],
    show: [{ poly: tri }],
  };
  // The slam: the rest of your platform.
  const slam = groupedAOEs(ATTACK, { abilities: AVALANCHE_SLAMS, at: [avalancheSlam(back, safe)], spot: corner.label });
  return {
    setup: [
      "Towers appear, one in each quadrant.",
      "The boss faces the " + face + " platform: he grabs it.",
      "Then he turns and slams the platform down.",
    ],
    ordered: true,
    // The towers go off at the first step, and the platform he grabs is gone once he throws it.
    platforms: { gone: { side: face, afterStep: 1 } },
    boss: { x: 50, y: 50, f },
    overlays: [...SPLIT_TOWERS.map((o) => ({ ...o, until: 0 })), mine],
    party: { role, start: { ...cornersAfter(role, r2), [role]: [mine.x, mine.y] } },
    steps: [
      {
        question: "Which tower, and which side of it?",
        party: towers.party,
        partyKnock: towers.from,
        zoneFrom: () => towerHalf(side, end, side === back ? "along" : "across"),
        ...towerStep(role, side, end, side === back ? "along" : "across", assigned),
        answer: [
          side === back
            ? "The " + way(knockDir(side, end, "along")) + " side of the " + quadrant(side, end) + " tower: stay on this platform."
            : "The " + way(knockDir(side, end, "across")) + " side of the " + quadrant(side, end) + " tower: get knocked across.",
          "Your tower is in the quadrant you ended in.",
          "End on the " + back + " platform, behind him.",
        ],
      },
      {
        question: "He turns over the " + swing + " side. Where do you go?",
        ...slam,
        zone: corner,
        cue: turn,
        answer: [
          "The " +
            (safe === "north" ? "N" : "S") +
            (back === "west" ? "W" : "E") +
            " corner of the " +
            back +
            " platform, past waymark " +
            wm.n +
            ", at the outer wall.",
          "He turns from the " + swing + ", so go to the other end.",
          "Then step inside the square before Crown of Arcadia.",
        ],
        party: partyBy(role, () => "you"),
      },
    ],
    rule: AVALANCHE_RULE,
  };
}

/** Flatliner's knockback (the library's knockback), out from the arena's center, which throws you
    from where you click. The zone stays M11S's own (flatlinerSpot): close to the boss, where the
    throw lands you in your lineup spot. */
const flatliner = (role: Role, side: SplitSide, end: SplitEnd): Pick<Step, "knock" | "revealOnSpot"> => {
  const { knock, revealOnSpot } = partOf(["flatliner", role], () =>
    knockback(ATTACK, {
      from: CENTER,
      distance: BOSSMOD_SPLIT.flatlinerKnockback,
      role,
      spots: { [role]: flatlinerSpotOf(role) },
      land: flatlinerLands(side, end),
    }),
  );
  return { knock, revealOnSpot };
};
/** Practice's Arena Split: Lineup (m-split-line). */
export const lineupDrill: Drill["build"] = (role) => {
  const home = homeSide(role),
    end = firstTower(role).end;
  // Your lineup pair: healer and melee, or tank and ranged (Hector No Buddies).
  const pair = byRole<Role>(role, { H1: "M1", H2: "M2", M1: "H1", M2: "H2", R1: "MT", R2: "OT", MT: "R1", OT: "R2" });
  return {
    setup: ["Flatliner knocks the party back from the middle.", "It splits the arena into two platforms."],
    ordered: true,
    platforms: { splitAfter: 0 },
    boss: BOSS,
    overlays: [],
    party: { role },
    steps: [
      // Light party 1 goes west and light party 2 east; your melee goes with you (Hector's video, 12:05).
      {
        question: "Flatliner is coming. Where do you stand?",
        zone: flatlinerSpot(home, end),
        ...flatliner(role, home, end),
        party: partyBy(role, (x) => (x === pair ? "you" : flatlinerSpotOf(x))),
        answer: byRole(role, {
          H1: FLATLINER_WEST,
          H2: FLATLINER_EAST,
          M1: FLATLINER_WEST,
          M2: FLATLINER_EAST,
          R1: FLATLINER_NW,
          R2: FLATLINER_NE,
          MT: FLATLINER_NW,
          OT: FLATLINER_NE,
        }),
      },
      {
        question: "Click your lineup spot.",
        zone: lineupZone(home, end),
        party: partyBy(role, (x) => (x === pair ? "you" : lineupSpot(x))),
        answer: byRole(role, {
          H1: LINEUP_WEST,
          H2: LINEUP_EAST,
          M1: LINEUP_WEST,
          M2: LINEUP_EAST,
          R1: LINEUP_NW,
          R2: LINEUP_NE,
          MT: LINEUP_NW,
          OT: LINEUP_NE,
        }),
      },
    ],
    rule: ["Before Flatliner: stand close to the boss, on your side.", ...FLATLINER_RULE],
  };
};
/** Practice's Arena Split: First Towers (m-split-tower). */
// A tether's portal is on either side, so the tether may need the knockback across or not.
export const firstTowersDrill: Drill["build"] = (role, v) => {
  const t = v === "tether",
    { you1, plans } = randomSplit(role, t),
    home = homeSide(role),
    // Drawn after the round, where a tether's portal drew it, so the codes keep their patterns.
    endsSide = randomSide();
  // Your portal: on your side to send you across, across to keep you on your platform.
  return firstTowersScene(
    role,
    t ? { portal: towerPortal(home, firstTowerEnd(role), you1.side === home ? otherSide(home) : home, endsSide) } : null,
    endsSide,
    plans,
  );
};
/** Practice's Arena Split: Fire Breath (m-split-fire). */
export const fireBreathDrill: Drill["build"] = (role, v) => {
  const tether = v === "tether";
  const { you1, plans } = randomSplit(role, tether);
  return splitRound(role, {
    tether,
    side: you1.side,
    end: you1.end,
    covered: randomHalf(),
    endsSide: randomSide(),
    plan: plans.r1,
    lineEnd: randomEnd(),
    pair: roundPair(role, plans),
  });
};
/** Practice's Arena Split: Second Towers (m-split-towers2). */
export const secondTowersDrill: Drill["build"] = (role, v) => {
  const t2 = v === "tether",
    { you1, you2, plans } = randomSplit(role, !t2),
    { side, end } = you1,
    // Drawn after the round, where a tether's portal drew it, so the codes keep their patterns.
    endsSide = randomSide();
  return splitTowers(role, {
    side,
    end,
    tether: t2 ? { portal: towerPortal(side, end, you2.side !== side ? side : otherSide(side), endsSide) } : null,
    endsSide,
    plans,
  });
};
/** Practice's Massive Meteor (m-massive). */
export const massiveDrill: Drill["build"] = (role) => {
  const t1 = random() < 0.5;
  const { you2, plans } = randomSplit(role, t1);
  return massiveScene(role, you2.side, randomStackWearer(role, plans.r2), plans.r2);
};
/** Practice's Arcadion Avalanche (m-avalanche). */
// Your platform is random, as it is after the two rounds of tethers. It is drawn last, so the
// codes from before keep their tower end, facing and turn.
export const avalancheDrill: Drill["build"] = (role) => {
  const face = randomSide(),
    swing = randomEnd(),
    t1 = random() < 0.5,
    { you2, plans } = randomSplit(role, t1);
  return avalancheScene(role, { side: you2.side, end: you2.end, face, swing, plan: plans.r2 });
};
