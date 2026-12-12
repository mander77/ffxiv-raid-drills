// The Learn pictures of the Arena Split, Massive Meteor and Arcadion Avalanche.
import { angOf, CENTER, dist, polar, zoneCenter } from "../../../../../lib/geometry";
import { isTank } from "../../../../../lib/party";
import {
  around,
  circle,
  G1,
  G2,
  guide,
  hit,
  mark,
  rect,
  say,
  sceneParty,
  show,
  tag,
  target,
  tether,
  you,
  youAt,
  youIn,
  yourSpot,
} from "../../../../../lib/picture";
import { withSeed } from "../../../../../lib/random";
import { byLp, byRole } from "../../../../../lib/roles";
import { stepZone } from "../../../../../lib/scoring";
import type { Overlay, Picture, Point, Preview, RectZone, Role, Scene } from "../../../../../types";
import { ATTACK, FLATLINER_KNOCKBACK, fireBreath, flatlinerThrow, inYalms, PLATFORM_X, TOWER_KNOCKBACK, TOWER_R } from "../../attacks";
import { FAKE, fakeCircle, fromDrill, PARTY_SIZES, spreadHits, stackHit } from "../../pictures/helpers";
import { BOSS } from "../shared";
import {
  firstTowerEnd,
  homeSide,
  lineupPlan,
  otherEnd,
  otherSide,
  platformZone,
  portalAt,
  SPLIT_INNER,
  SPLIT_TOWER,
  type SplitEnd,
  type SplitSide,
} from "./plan";
import { avalancheScene, firstTowersScene, portalLinePortals, portalLines, portalsOf, splitRound, splitTowers } from "./scenes";
import { markerCorner } from "./zones";

/* The platforms (PLATFORM_X, from BossMod) and the four towers. */
const WEST = platformZone("west"),
  EAST = platformZone("east");
/** A platform from y0 to y1. */
const platformPart = (x: readonly [number, number], y0: number, y1: number): RectZone => rect(x[0], y0, x[1], y1);
const TOWER_NW = SPLIT_TOWER.west.north,
  TOWER_NE = SPLIT_TOWER.east.north,
  TOWER_SW = SPLIT_TOWER.west.south,
  TOWER_SE = SPLIT_TOWER.east.south;
/** A throw whose distance no source gives: one knockback arrow to the spot the picture chooses. */
const thrown = ATTACK.thrown;
/** The example quadrant of the card on towers 2 and 3: your first tower's platform, at its other end. */
const towers23Example = (role: Role): { side: SplitSide; end: SplitEnd } => ({
  side: homeSide(role),
  end: otherEnd(firstTowerEnd(role)),
});
/** The tethered player on an Arena Split example: your light party's tank, or for a tank, its ranged. */
const tetheredMark = (role: Role, p: Point): Overlay =>
  isTank(role) ? mark(...p, byLp(role, "R1", "R2")) : mark(...p, byLp(role, "MT", "OT"));

/* The drill scenes the pictures below show, each built one way, so a picture, its other players
   (SPLIT_PARTY) and their tethers always agree. */
/** The first towers, with your tether's portal on your own side. */
const kbScene = (role: Role): Scene =>
  withSeed("k-split-kb", () => firstTowersScene(role, { portal: portalAt(homeSide(role), "north", "west") }, "west"));
/** The example round with no tether for you: the west side's portals near the ends, and four others tethered. */
const fbScene = (role: Role): Scene =>
  splitRound(role, {
    tether: false,
    side: homeSide(role),
    end: "north",
    covered: "inner",
    endsSide: "west",
    plan: lineupPlan(role, false, { side: homeSide(role), end: "north" }),
  });
/** The second towers, with your last marker at the other end of your first tower's platform. */
const towers23Scene = (role: Role): Scene => {
  const { side, end } = towers23Example(role);
  return withSeed("k-split-towers23", () => splitTowers(role, { side, end, tether: null, endsSide: "west" }));
};
/** The lineup card's round: your tank tethered at your end, as its third answer draws. */
function cornerScene(role: Role): Scene {
  const side = homeSide(role),
    covered = byLp<"inner" | "outer">(role, "inner", "outer");
  const order = byRole<Role[]>(role, {
    H1: ["MT", "M1", "R1", "OT", "R2", "M2", "H2"],
    H2: ["MT", "R1", "M1", "H1", "OT", "M2", "R2"],
    M1: ["MT", "H1", "R1", "OT", "R2", "M2", "H2"],
    M2: ["MT", "R1", "M1", "H1", "OT", "H2", "R2"],
    R1: ["MT", "M1", "H1", "OT", "R2", "M2", "H2"],
    R2: ["MT", "R1", "M1", "H1", "OT", "M2", "H2"],
    MT: ["R1", "M1", "H1", "OT", "R2", "M2", "H2"],
    OT: ["MT", "R1", "M1", "H1", "R2", "M2", "H2"],
  });
  return splitRound(role, {
    tether: false,
    side,
    end: "north",
    covered,
    endsSide: "west",
    plan: lineupPlan(role, false, { side, end: "north" }, order),
  });
}

/** These Learn pictures, by card id. The other tethered players' tethers show on the answer
    picture, with the other players (tethers.party). */
export const SPLIT_PICTURES: Partial<Record<string, (role: Role) => Picture>> = {
  // Flatliner knocks everyone back from the boss before the split, so each spot gets a knockback arrow.
  // No source gives its distance: the arrow ends at the lineup spot (the app's choice).
  // The drill's second step, the lineup spot. Each answer stands close to the boss, where
  // Flatliner's knockback throws it out to the middle of its spot.
  "k-split-side": (role) => {
    const d = fromDrill("m-split-line", role, null, 1);
    const WN = platformPart(PLATFORM_X.west, 8, 48),
      WS = platformPart(PLATFORM_X.west, 52, 92),
      EN = platformPart(PLATFORM_X.east, 8, 48),
      ES = platformPart(PLATFORM_X.east, 52, 92);
    const knocked = (z: RectZone): Preview => {
      const to = zoneCenter(z);
      return hit(
        youIn(role, z),
        flatlinerThrow(polar(angOf([to[0] - CENTER[0], to[1] - CENTER[1]]), dist(to, CENTER) - FLATLINER_KNOCKBACK, CENTER)),
      );
    };
    // Your platform at your end, then the other end, then the other platform: healers and melee
    // go south, tanks and ranged north.
    const zones = { west: { north: WN, south: WS }, east: { north: EN, south: ES } },
      home = homeSide(role),
      end = firstTowerEnd(role);
    return {
      ...d,
      options: [
        knocked(zones[home][end]),
        knocked(zones[home][otherEnd(end)]),
        knocked(zones[otherSide(home)][end]),
        youAt(role, [50, 60], 9),
      ],
    };
  },
  // You stand in your tower, a little toward the platform's middle, so your mark clears the number waymark.
  // The drill's first towers, with your tether's portal on your own side: you stand on the side
  // of your tower facing the other platform, and the knockback sends you straight across.
  "k-split-kb": (role) => {
    const home = homeSide(role),
      portal = portalAt(home, "north", "west"),
      d = kbScene(role);
    const z = stepZone(d.steps[0], []);
    if (!z) throw new Error("the first towers step has no zone");
    const me = zoneCenter(z),
      to: Point = [me[0] + (home === "west" ? 1 : -1) * TOWER_KNOCKBACK, me[1]],
      same: Point = [me[0], 30];
    // The tower throws you TOWER_KNOCKBACK straight away from its middle, to `to`.
    const kb = ATTACK.knockback(SPLIT_TOWER[home][firstTowerEnd(role)], inYalms(TOWER_KNOCKBACK), me);
    return {
      overlays: d.overlays,
      tethers: { party: d.tethers?.party },
      boss: BOSS,
      split: true,
      before: [tether(portal, me), you(role, me)],
      after: [tether(portal, to), you(role, me), ...kb],
      answer: [byLp(role, EAST, WEST)],
      options: [
        show([you(role, me), ...kb], [byLp(role, EAST, WEST)]),
        show([you(role, me), thrown(me, same)], [byLp(role, WEST, EAST)]),
        show([you(role, byLp<Point>(role, [19, 50], [81, 50])), say("NO TOWER", 8)]),
        show([you(role, me), guide(me, CENTER)], [circle(CENTER, 10)]),
      ],
    };
  },
  // Fire Breath is a line from the boss through each marked player.
  "k-split-fb": (role) => {
    const start = byLp<Point>(role, [10, 50], [90, 50]),
      edge = byLp<Point>(role, [-12, 50], [112, 50]);
    // The drill's first step without a tether: in close, at the middle of the platform's inner edge.
    const side = homeSide(role),
      sc = fbScene(role),
      z = sc.steps[0].zone;
    if (!z) throw new Error("the first Fire Breath step has no fixed zone");
    // Your mark stands in that area, a little north (light party 1) or south (light party 2), so it clears waymark D or B.
    const inner = byLp<Point>(role, [29, 42], [71, 58]);
    const tethered = byLp<Point>(role, [10, 57], [90, 43]),
      tank = tetheredMark(role, tethered),
      breath = (p: Point): Overlay => fireBreath(CENTER, p);
    // The tank's tether, before it is stretched: from a portal on the other side.
    const tankTether = tether(portalAt(otherSide(side), byLp(role, "north", "south"), "west"), tethered);
    return {
      overlays: sc.overlays,
      tethers: { party: sc.tethers?.party },
      split: sc.platforms !== undefined,
      boss: sc.boss,
      before: [you(role, start)],
      after: [breath(inner), you(role, inner)],
      answer: [z],
      options: [
        show([breath(inner), you(role, inner)], [z]),
        show([breath(edge), you(role, edge)], [byLp(role, rect(-15, 38, -9, 62), rect(109, 38, 115, 62))]),
        show([breath(start), you(role, start), tank, tankTether, tag(tethered[0], tethered[1] + byLp(role, 6, -6), "TETHER")]),
        show([breath(start), you(role, start), say("STAND STILL", 8)]),
      ],
    };
  },
  // An example round: the portal lines cover the inner half of the west platform, so the outer
  // half of the east one. Light party 1 shows the west platform, light party 2 the east one: one example of each side.
  "k-split-corner": (role) => {
    const side = homeSide(role),
      covered = byLp<"inner" | "outer">(role, "inner", "outer"),
      lines = portalLines(side, covered);
    // The drill's marker spot at each end of your platform.
    const markers = (["north", "south"] as const).map((e) => markerCorner(side, e, covered)),
      corner = markers[0];
    const breath = (p: Point): Overlay => fireBreath(CENTER, p),
      edge = byLp<Point>(role, [-12, 40], [112, 60]);
    const tethered = byLp<Point>(role, [4, 3], [85, 97]),
      nextTo = byLp<Point>(role, [3, 9], [80, 92]),
      middle = byLp<Point>(role, [10, 50], [90, 50]);
    // The tank's tether at the wall, stretched from a portal on the other side, at the other end.
    const tankTether = tether(portalAt(otherSide(side), byLp(role, "south", "north"), "west"), tethered);
    // The portal lines' portals show before the answer; the half they hit only after it.
    return {
      overlays: [...portalsOf("west"), ...portalLinePortals(side, covered, byLp<SplitEnd>(role, "north", "south"))],
      tethers: { party: cornerScene(role).tethers?.party },
      split: true,
      boss: BOSS,
      before: [you(role, byLp<Point>(role, [31, 50], [69, 50]))],
      after: [...lines, breath(corner), you(role, corner)],
      answer: markers.map((p) => circle(p, 4.5)),
      note: "Example: read the portal lines from their portals. A tether goes to the wall away from its portal.",
      options: [
        show(
          [breath(corner), you(role, corner)],
          markers.map((p) => circle(p, 4.5)),
        ),
        show([breath(edge), you(role, edge)], [byLp(role, rect(-15, 10, -10, 90), rect(110, 10, 115, 90))]),
        show([breath(nextTo), you(role, nextTo), tankTether, tetheredMark(role, tethered)]),
        hit(youAt(role, middle, 6), [breath(middle)]),
      ],
    };
  },
  "k-split-towers23": (role) => {
    // The drill's second towers, with your last tether or marker at the other end of your first
    // tower's platform, so the answer is not your first tower.
    const { side, end } = towers23Example(role),
      sc = towers23Scene(role),
      last = yourSpot(sc.overlays, role),
      answer = SPLIT_TOWER[side][end];
    const first = SPLIT_TOWER[side][otherEnd(end)],
      odd = SPLIT_TOWER[otherSide(side)][end];
    return {
      overlays: sc.overlays,
      tethers: { party: sc.tethers?.party },
      split: sc.platforms !== undefined,
      boss: sc.boss,
      after: [guide(last, answer)],
      answer: [circle(answer, TOWER_R)],
      note:
        "Example: your last tether or marker was in the " + (end === "north" ? "N" : "S") + (side === "west" ? "W" : "E") + " quadrant.",
      options: [
        show([guide(last, answer)], [circle(answer, TOWER_R)]),
        show([guide(last, first)], [circle(first, TOWER_R)]),
        show([guide(last, odd), say("CLOSEST TO THE BOSS?", 8)], [circle(odd, TOWER_R)]),
        // The "?" sits toward the platform middle, clear of the number marker next to each tower.
        show([TOWER_NW, TOWER_NE, TOWER_SW, TOWER_SE].map((p) => tag(p[0], p[1] + (p[1] < 50 ? 6.5 : -6.5), "?"))),
      ],
    };
  },
  "k-massive": () => {
    // Spread down the platform, between the number markers at its two ends. Which four end on each
    // platform depends on the portals; the picture shows light party 1 east and light party 2 west.
    // Each four stacks in close.
    const ROWS = [30, 43, 57, 70],
      spread = (g: readonly Role[], x: number): Overlay[] => g.map((l, i) => mark(x, ROWS[i], l));
    // Stacked just north of waymark B or D, so no mark hides it.
    const stacked = (g: readonly Role[], x: number): Overlay[] => g.map((l, i) => mark(x + (i % 2) * 7, 37 + Math.floor(i / 2) * 7, l));
    const apart = [...spread(G2, 12), ...spread(G1, 88)],
      s1 = stacked(G1, 67),
      s2 = stacked(G2, 26);
    const stacks = [
      stackHit(s1),
      stackHit(s2),
      ...s1,
      ...s2,
      target([67, 37]),
      target([26, 37]),
      tag(29.5, 30, "5 HITS"),
      tag(70.5, 30, "5 HITS"),
    ];
    const zones = [SPLIT_INNER.west, SPLIT_INNER.east];
    return {
      overlays: [],
      split: true,
      boss: BOSS,
      before: apart,
      after: stacks,
      answer: zones,
      options: [
        show(stacks, zones),
        show([
          fakeCircle([12, ROWS[0]], FAKE.platformBuster),
          fakeCircle([88, ROWS[0]], FAKE.platformBuster),
          ...apart,
          target([12, ROWS[0]]),
          target([88, ROWS[0]]),
          say("TANK BUSTER", 8),
        ]),
        show([...spreadHits(apart), ...apart]),
        show([...apart, ...ROWS.flatMap((y) => [thrown([12, y], [-12, y]), thrown([88, y], [112, y])]), say("KNOCKBACK", 8)]),
      ],
    };
  },
  // He grabs the platform he faces. Each answer draws the grab where that answer expects it.
  "k-slab": (role) => {
    // The drill's grab, as it shows after his turn: the platform he faces, and its name tag.
    const scene = (face: SplitSide) => avalancheScene(role, { side: homeSide(role), end: "north", face, swing: "north" });
    const grab = (face: SplitSide): Overlay => ({ t: "lane", rect: platformZone(face).rect });
    const sc = scene("west"),
      west = grab("west"),
      east = grab("east"),
      grabbedTag = [tag((platformZone("west").rect[0] + platformZone("west").rect[2]) / 2, 50, "GRABBED")];
    return {
      overlays: [],
      split: sc.platforms !== undefined,
      boss: sc.boss,
      after: [west, ...grabbedTag, you(role, [90, 40])],
      answer: [EAST],
      note: "Example: he faces the west platform.",
      options: [
        show([west, you(role, [90, 40])], [EAST]),
        show([east, you(role, [10, 40])], [WEST]),
        hit(youAt(role, [50, 62], 10), [west, east]),
        show([east, you(role, [10, 40]), thrown([90, 40], [10, 40])], [WEST]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const SPLIT_PARTY: Partial<Record<string, (role: Role) => Partial<Record<Role, Point>>>> = {
  "k-split-kb": (role) => sceneParty(kbScene(role), 0, PARTY_SIZES),
  "k-split-fb": (role) => sceneParty(fbScene(role), 0, PARTY_SIZES, byLp<Point>(role, [29, 42], [71, 58])),
  "k-split-towers23": (role) => sceneParty(towers23Scene(role), 0, PARTY_SIZES),
  "k-split-corner": (role) => {
    const sc = cornerScene(role);
    return sceneParty(
      sc,
      sc.steps.length - 1,
      PARTY_SIZES,
      markerCorner(homeSide(role), "north", byLp<"inner" | "outer">(role, "inner", "outer")),
    );
  },
  // Everyone landed on the back platform with you, before the slam.
  "k-slab": (role) => around(role, [90, 40]),
};
