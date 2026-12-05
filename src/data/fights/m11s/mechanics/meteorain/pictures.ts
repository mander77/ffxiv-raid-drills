// The Learn pictures of Great Wall of Fire, Meteorain and Triple Tyrannhilation.
import { CENTER, polar, zoneCenter } from "../../../../../lib/geometry";
import { isTank, otherLightParty, otherTank, partyOf } from "../../../../../lib/party";
import {
  ALL,
  circle,
  cluster,
  hit,
  mark,
  meteorMarks,
  NONTANK,
  orderOnTarget,
  pictureSeed,
  ring,
  say,
  show,
  TANKS,
  target,
  type Who,
  you,
  youAt,
  youIn,
} from "../../../../../lib/picture";
import { withSeed } from "../../../../../lib/random";
import { byRole, bySlot } from "../../../../../lib/slots";
import type { Overlay, Picture, Point, Preview, SlotName, Zone } from "../../../../../types";
import { lineStack, meteorHit, WALL_SECOND_FACING, WALL_SPOTS, wallOfFire } from "../../attacks";
import { FAKE, fakeCircle, fakeDonut, fakeLine, fromDrill, proteans, RAIDWIDE, spreadHits, stackHit } from "../../pictures/helpers";
import { BOSS } from "../shared";
import { otherHealer } from "../void";
import { BEHIND_ROCK, FIRST_STACK_TANKS, METEOR_ROCKS, WALL_INVULN_TANKS } from "./plan";

/** Everyone but the healers, who are busy with their own markers. */
const NO_HEALERS: Who[] = ALL.filter(([l]) => l[0] !== "H");
/** Where the party stacks behind the NE rock to break it (the second and fourth Line Stacks). */
const NE_STACK: Point = polar(45, BEHIND_ROCK);
let healerMeteors: Point[] | undefined;
/** Meteorain: where H1 and H2 drop their meteors (the second set), from the drill. Building the
    drill takes a while, and only two Learn pictures need it, so it is built the first time. */
function healerMeteorsOf(): Point[] {
  healerMeteors ??= (["H1", "H2"] as const).map((h) => zoneCenter(fromDrill("m-meteor-2", h, null, 1).zone));
  return healerMeteors;
}

/** Meteorain, second set: a healer drops their meteor. The drill reveals the second Line Stack
    after the drop. The next card asks where it goes, so this answer leaves it out. */
function healerMeteorDrop(s: SlotName): Picture {
  const drop = fromDrill("m-meteor-2", s, null, 1),
    d = { ...drop, after: (drop.after ?? []).filter((o) => !(o.t === "band" && o.stack)) },
    d2 = fromDrill("m-meteor-2", otherHealer(s), null, 1),
    stack = cluster(NE_STACK, NO_HEALERS.concat([[s, "H"]]));
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    byRock = polar(70, 20);
  return {
    ...d,
    options: [
      hit(youIn(s, d.zone), [meteor(d.zone)]),
      hit(youIn(s, d2.zone), [meteor(d2.zone)]),
      hit(youAt(s, byRock), [meteorHit(byRock)]),
      show([stackHit(stack), meteorHit(NE_STACK), ...stack], [circle(NE_STACK, 10)]),
    ],
  };
}

/** Meteorain, first set: a melee drops their meteor, NE (M1) or SW (M2). */
function meleeMeteorDrop(s: SlotName): Picture {
  const d = fromDrill("m-meteor-1", s, null, 1),
    d2 = fromDrill("m-meteor-1", otherLightParty(s), null, 1),
    stack = cluster(polar(315, 21), NONTANK, 3);
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    nw = polar(315, 18);
  return {
    ...d,
    options: [
      hit(youIn(s, d.zone), [meteor(d.zone)]),
      hit(youIn(s, d2.zone), [meteor(d2.zone)]),
      hit(youAt(s, nw), [meteorHit(nw)]),
      show([stackHit(stack), meteorHit(polar(315, 21)), ...stack], [circle(polar(315, 21), 10)]),
    ],
  };
}

/** Meteorain, third set: a ranged drops their meteor, far SW (R1) or NE (R2). */
function rangedMeteorDrop(s: SlotName): Picture {
  // The drill rolls the tank tethers; the seed keeps the picture the same every time.
  const d = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", s, null, 1)),
    d2 = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", otherLightParty(s), null, 1)),
    stackAt = polar(315, BEHIND_ROCK),
    stack = cluster(
      stackAt,
      NONTANK.filter(([l]) => l[0] !== "R"),
      3,
    );
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    nw = polar(300, 18);
  // The broken NE rock exploded before the drop, so it is left out.
  return {
    ...d,
    overlays: d.overlays.filter((o) => o.until === undefined),
    options: [
      hit(youIn(s, d.zone), [meteor(d.zone)]),
      hit(youIn(s, d2.zone), [meteor(d2.zone)]),
      hit(youAt(s, nw), [meteorHit(nw)]),
      show([stackHit(stack), meteorHit(stackAt), ...stack], [circle(stackAt, 10)]),
    ],
  };
}

/** Meteorain, a tank's tether: the drill's second set, your tether to your rock. Built under the
    picture's own seed, so you stand on the tether it draws. */
function tankTetherPic(s: SlotName): Picture {
  const seed = pictureSeed("m-meteor-2"),
    d = withSeed(seed, () => fromDrill("m-meteor-2", s)),
    d2 = withSeed(seed, () => fromDrill("m-meteor-2", otherTank(s))),
    stack = cluster(NE_STACK, [...NO_HEALERS.filter(([, r]) => r !== "T"), [s, "T"]], 3);
  return {
    ...d,
    options: [youIn(s, d.zone), youIn(s, d2.zone), show([stackHit(stack), ...stack], [circle(NE_STACK, 9)]), youAt(s, METEOR_ROCKS.ne, 4)],
  };
}

/** Meteorain: where you go for the meteor marker. A melee, healer or ranged goes under the boss
    in their own set (the bait step of their drill); a tank stands in front for the first Line
    Stack, farther out than the melee. */
function meteorBaitPic(s: SlotName): Picture {
  const role = partyOf(s).role;
  if (role === "Tank") {
    // The first set as the markers come: the melee under the boss, each with a marker, and you in
    // front of him for the Line Stack, farther out.
    const m = fromDrill("m-meteor-1", "M1", null, 0),
      at = isTank(s) ? FIRST_STACK_TANKS[s] : CENTER,
      melee = [mark(...polar(270, 5), "M1", "D"), mark(...polar(90, 5), "M2", "D")];
    const close = polar(0, 9),
      mt = [mark(...close, "MT", "T")],
      tanks = [mark(...polar(330, 9), "MT", "T"), mark(...polar(30, 9), "OT", "T")];
    return {
      overlays: m.overlays,
      boss: m.boss,
      after: [you(s, at), ...melee, ...meteorMarks(melee)],
      answer: [circle(at, 5)],
      party: m.party,
      options: [
        youAt(s, at),
        youAt(s, close, 5, meteorMarks([you(s, close)])),
        show([...mt, ...meteorMarks(mt)]),
        show([...tanks, ...meteorMarks(tanks)]),
      ],
    };
  }
  const id = byRole(s, { Melee: "m-meteor-1", Healer: "m-meteor-2", Ranged: "m-meteor-3", Tank: "m-meteor-1" });
  // The drills roll the tank tethers; the seed keeps the picture the same every time.
  const d = withSeed("k-meteor-bait", () => fromDrill(id, s, null, 0));
  // The two baiters under the boss, each with a meteor marker: light party 1 west of his middle,
  // light party 2 east (the app's choice, so the two marks do not cover each other). A ranged keeps
  // to the south, out of the NE rock's explosion. The melee's bait area is smaller than his hitbox.
  const other = otherLightParty(s),
    out = role === "Melee" ? 5 : 8.5,
    lp1 = partyOf(s).lp === 1,
    spotOf = (x: SlotName): Point =>
      role === "Ranged" ? polar((x === s) === lp1 ? 200 : 160, out) : polar((x === s) === lp1 ? 270 : 90, out),
    under = spotOf(s),
    baiters = [you(s, under), you(other, spotOf(other))];
  const drop = zoneCenter(withSeed("k-meteor-bait", () => fromDrill(id, s, null, 1)).zone),
    stackDeg = role === "Healer" ? 45 : 315,
    edge = polar(stackDeg + 180, 40);
  return {
    ...d,
    party: { ...d.party, [other]: spotOf(other) },
    after: [...d.hits, baiters[0], ...meteorMarks(baiters)],
    options: [
      youIn(s, d.zone, under),
      youAt(s, drop),
      youAt(s, edge),
      youAt(s, polar(stackDeg, BEHIND_ROCK), 6, [lineStack(CENTER, polar(stackDeg, BEHIND_ROCK))]),
    ],
  };
}

/** These Learn pictures, by card id. */
export const METEORAIN_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  // The first time, as the drill has it: the MT in front on the north line with an invuln, a
  // little east of its middle so waymark A stays readable (still inside the line), and the OT
  // waiting off both lines.
  "k-gwof": (s) => {
    const lines: Overlay[] = [wallOfFire(CENTER, 0), wallOfFire(CENTER, WALL_SECOND_FACING)],
      mt: Point = [56, 50 - WALL_SPOTS.front],
      ot = WALL_INVULN_TANKS[0].OT,
      stack = cluster([30, 66], NONTANK, 3);
    const spread = ring(NONTANK, 26, 60, 48),
      tankMarks = [mark(mt[0], mt[1], "MT", "T"), mark(ot[0], ot[1], "OT", "T")];
    return {
      overlays: tankMarks,
      boss: BOSS,
      after: [...lines, say("2 TANK BUSTERS", 8)],
      answer: [circle(mt, 7)],
      note: byRole(s, {
        Healer: "The first time, MT takes both with an invuln (green). Heal the MT.",
        Melee: "The tanks take it (green). The first time, MT invulns both.",
        Ranged: "The tanks take it (green). The first time, MT invulns both.",
        Tank: "The first time, MT takes both with an invuln (green).",
      }),
      options: [
        show([...lines, say("2 TANK BUSTERS", 8)], [circle(mt, 7)]),
        show([RAIDWIDE, say("RAIDWIDE", 8)]),
        show([stackHit(stack), ...stack, target([30, 66]), say("STACK ON A HEALER", 94)]),
        show([...proteans(CENTER, [...tankMarks, ...spread]), ...spread]),
      ],
    };
  },
  "k-meteor-order": (s) => {
    // Each set where its drill drops it: the melee NE and SW, the healers NW and SW, the ranged far SW
    // and NE. R2's rock lands about where M1's was, so here M1 stands a little east of its rock spot and
    // R2 a little north of its own, each still in its drill's area, so the two marks do not cover each
    // other (the app's choice).
    const SETS: Point[][] = [[polar(55, 20), METEOR_ROCKS.sw], healerMeteorsOf(), [METEOR_ROCKS.sw3, polar(35, 18)]];
    const M: Who[] = [
        ["M1", "D"],
        ["M2", "D"],
      ],
      H: Who[] = [
        ["H1", "H"],
        ["H2", "H"],
      ],
      R: Who[] = [
        ["R1", "D"],
        ["R2", "D"],
      ];
    /** The marks when the groups bait the three sets in this order, a meteor marker on each, and your spot circled. */
    const order = (groups: Who[][], text?: string): Preview => {
      const pieces = groups.flatMap((g, i) => g.map(([l, r], j) => mark(...SETS[i][j], l, r)));
      const mine = groups.flatMap((g, i) => g.map(([l], j) => (l === s ? SETS[i][j] : null))).find((p) => p != null);
      return show([...pieces, ...meteorMarks(pieces), ...(text ? [say(text, 8)] : [])], mine ? [circle(mine, 6)] : []);
    };
    // Each meteor's set number beside its circle, before and after Lock In: the sets land in this order.
    const landOrder = SETS.flatMap((set, i) => set.map((p) => orderOnTarget(p, i + 1)));
    return {
      overlays: [...SETS.flat().map(target), ...landOrder],
      boss: BOSS,
      after: [...order([M, H, R]).pieces, say("MELEE > HEALERS > RANGED", 8)],
      // A tank baits no meteor, so the answer circles the three sets.
      answer: isTank(s)
        ? SETS.flat().map((p) => circle(p, 6))
        : [
            circle(
              bySlot(s, {
                H1: SETS[1][0],
                H2: SETS[1][1],
                M1: SETS[0][0],
                M2: SETS[0][1],
                R1: SETS[2][0],
                R2: SETS[2][1],
                MT: CENTER,
                OT: CENTER,
              }),
              6,
            ),
          ],
      options: [order([M, H, R]), order([H, R, M]), order([TANKS, TANKS, TANKS], "TANKS ONLY"), order([R, M, H])],
    };
  },
  "k-meteor-bait": meteorBaitPic,
  "k-meteor-drop": (s) =>
    byRole(s, {
      Healer: () => healerMeteorDrop(s),
      Melee: () => meleeMeteorDrop(s),
      Ranged: () => rangedMeteorDrop(s),
      Tank: () => tankTetherPic(s),
    })(),
  "k-meteor-stack": () => {
    const ne = cluster(NE_STACK, NO_HEALERS, 3),
      sw = cluster([33, 67], NO_HEALERS, 3),
      under = ring(NO_HEALERS, 9, 0, 60),
      spread = ring(NO_HEALERS, 36, 30, 60);
    return {
      overlays: [...fromDrill("m-meteor-2", "H1").overlays, ...healerMeteorsOf().map(target)],
      boss: BOSS,
      after: [lineStack(CENTER, NE_STACK)],
      answer: [circle(NE_STACK, 7)],
      options: [
        show([lineStack(CENTER, NE_STACK), ...ne], [circle(NE_STACK, 9)]),
        show([lineStack(CENTER, [33, 67]), ...sw], [circle([33, 67], 9)]),
        show([stackHit(under), ...under], [circle(CENTER, 9)]),
        show([...spreadHits(spread), ...spread]),
      ],
    };
  },
  // The correct answer draws no attack: the rocks block every Shockwave there.
  "k-triple": (s) => {
    const d = fromDrill("m-meteor-4", s, null, 1),
      spread = ring(ALL, 44, 22.5, 45);
    return {
      ...d,
      overlays: d.overlays.filter((o) => o.t === "rock"),
      options: [
        youAt(s, [6, 94], 6),
        hit(youAt(s, [50, 58], 9), [fakeDonut(CENTER, FAKE.tripleDonut)]),
        hit(youAt(s, [67, 33], 6), [fakeLine([67, 33])]),
        show([fakeCircle(CENTER, FAKE.bigCircle), ...spread]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const METEORAIN_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-meteor-stack": (s) => fromDrill("m-meteor-2", s, null, byRole(s, { Healer: 1, Melee: 0, Ranged: 0, Tank: 0 })).party ?? {},
  // The tanks stand in front for the first Line Stack, under the boss (wtfdig).
  "k-meteor-order": () => FIRST_STACK_TANKS,
};
