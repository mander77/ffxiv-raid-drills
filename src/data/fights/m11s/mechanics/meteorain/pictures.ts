// The Learn pictures of Meteorain and Triple Tyrannhilation.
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
  you,
  youAt,
  youIn,
  yourSpot,
} from "../../../../../lib/picture";
import { withSeed } from "../../../../../lib/random";
import { byJobType, byRole } from "../../../../../lib/roles";
import type { Overlay, Picture, Point, Preview, Role, Zone } from "../../../../../types";
import { lineStack, meteorHit } from "../../attacks";
import { FAKE, fakeCircle, fakeDonut, fakeLine, fromDrill, seededDrill, spreadHits, stackHit } from "../../pictures/helpers";
import { BOSS } from "../shared";
import { otherHealer } from "../void";
import { BEHIND_ROCK, FIRST_STACK_TANKS, METEOR_ROCKS } from "./plan";

/** Everyone but the healers, who are busy with their own markers. */
const NO_HEALERS: Role[] = ALL.filter((l) => partyOf(l).jobType !== "Healer");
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
function healerMeteorDrop(role: Role): Picture {
  const drop = fromDrill("m-meteor-2", role, null, 1),
    d = { ...drop, after: (drop.after ?? []).filter((o) => !(o.t === "band" && o.stack)) },
    d2 = fromDrill("m-meteor-2", otherHealer(role), null, 1),
    stack = cluster(NE_STACK, [...NO_HEALERS, role]);
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    byRock = polar(70, 20);
  return {
    ...d,
    options: [
      hit(youIn(role, d.zone), [meteor(d.zone)]),
      hit(youIn(role, d2.zone), [meteor(d2.zone)]),
      hit(youAt(role, byRock), [meteorHit(byRock)]),
      show([stackHit(stack), meteorHit(NE_STACK), ...stack], [circle(NE_STACK, 10)]),
    ],
  };
}

/** Meteorain, first set: a melee drops their meteor, NE (M1) or SW (M2). */
function meleeMeteorDrop(role: Role): Picture {
  const d = fromDrill("m-meteor-1", role, null, 1),
    d2 = fromDrill("m-meteor-1", otherLightParty(role), null, 1),
    stack = cluster(polar(315, 21), NONTANK, 3);
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    nw = polar(315, 18);
  return {
    ...d,
    options: [
      hit(youIn(role, d.zone), [meteor(d.zone)]),
      hit(youIn(role, d2.zone), [meteor(d2.zone)]),
      hit(youAt(role, nw), [meteorHit(nw)]),
      show([stackHit(stack), meteorHit(polar(315, 21)), ...stack], [circle(polar(315, 21), 10)]),
    ],
  };
}

/** Meteorain, third set: a ranged drops their meteor, far SW (R1) or NE (R2). */
function rangedMeteorDrop(role: Role): Picture {
  // The drill rolls the tank tethers; the seed keeps the picture the same every time.
  const d = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", role, null, 1)),
    d2 = withSeed("k-meteor-drop", () => fromDrill("m-meteor-3", otherLightParty(role), null, 1)),
    stackAt = polar(315, BEHIND_ROCK),
    stack = cluster(
      stackAt,
      NONTANK.filter((l) => partyOf(l).jobType !== "Ranged"),
      3,
    );
  const meteor = (z: Zone): Overlay => meteorHit(zoneCenter(z)),
    nw = polar(300, 18);
  // The broken NE rock exploded before the drop, so it is left out.
  return {
    ...d,
    overlays: d.overlays.filter((o) => o.until === undefined),
    options: [
      hit(youIn(role, d.zone), [meteor(d.zone)]),
      hit(youIn(role, d2.zone), [meteor(d2.zone)]),
      hit(youAt(role, nw), [meteorHit(nw)]),
      show([stackHit(stack), meteorHit(stackAt), ...stack], [circle(stackAt, 10)]),
    ],
  };
}

/** Meteorain, a tank's tether: the drill's second set, your tether to your rock. Built under the
    picture's own seed, so you stand on the tether it draws. */
function tankTetherPic(role: Role): Picture {
  const seed = pictureSeed("m-meteor-2"),
    d = withSeed(seed, () => fromDrill("m-meteor-2", role)),
    d2 = withSeed(seed, () => fromDrill("m-meteor-2", otherTank(role))),
    stack = cluster(NE_STACK, [...NO_HEALERS.filter((l) => !isTank(l)), role], 3);
  return {
    ...d,
    options: [
      youIn(role, d.zone),
      youIn(role, d2.zone),
      show([stackHit(stack), ...stack], [circle(NE_STACK, 9)]),
      youAt(role, METEOR_ROCKS.ne, 4),
    ],
  };
}

/** Meteorain: where you go for the meteor marker. A melee, healer or ranged goes under the boss
    in their own set (the bait step of their drill); a tank stands in front for the first Line
    Stack, farther out than the melee. */
function meteorBaitPic(role: Role): Picture {
  const jobType = partyOf(role).jobType;
  if (jobType === "Tank") {
    // The first set as the markers come: the melee under the boss, each with a marker, and you in
    // front of him for the Line Stack, farther out.
    const m = fromDrill("m-meteor-1", "M1", null, 0),
      at = isTank(role) ? FIRST_STACK_TANKS[role] : CENTER,
      melee = [mark(...polar(270, 5), "M1"), mark(...polar(90, 5), "M2")];
    const close = polar(0, 9),
      mt = [mark(...close, "MT")],
      tanks = [mark(...polar(330, 9), "MT"), mark(...polar(30, 9), "OT")];
    return {
      overlays: m.overlays,
      boss: m.boss,
      after: [you(role, at), ...melee, ...meteorMarks(melee)],
      answer: [circle(at, 5)],
      party: m.party,
      options: [
        youAt(role, at),
        youAt(role, close, 5, meteorMarks([you(role, close)])),
        show([...mt, ...meteorMarks(mt)]),
        show([...tanks, ...meteorMarks(tanks)]),
      ],
    };
  }
  const id = byJobType(role, { Melee: "m-meteor-1", Healer: "m-meteor-2", Ranged: "m-meteor-3", Tank: "m-meteor-1" });
  // The drills roll the tank tethers; the seed keeps the picture the same every time.
  const d = withSeed("k-meteor-bait", () => fromDrill(id, role, null, 0));
  // The two baiters under the boss, each with a meteor marker: light party 1 west of his middle,
  // light party 2 east (the app's choice, so the two marks do not cover each other). A ranged keeps
  // to the south, out of the NE rock's explosion. The melee's bait area is smaller than his hitbox.
  const other = otherLightParty(role),
    out = jobType === "Melee" ? 5 : 8.5,
    lp1 = partyOf(role).lp === 1,
    spotOf = (x: Role): Point =>
      jobType === "Ranged" ? polar((x === role) === lp1 ? 200 : 160, out) : polar((x === role) === lp1 ? 270 : 90, out),
    under = spotOf(role),
    baiters = [you(role, under), you(other, spotOf(other))];
  const drop = zoneCenter(withSeed("k-meteor-bait", () => fromDrill(id, role, null, 1)).zone),
    stackDeg = jobType === "Healer" ? 45 : 315,
    edge = polar(stackDeg + 180, 40);
  return {
    ...d,
    party: { ...d.party, [other]: spotOf(other) },
    after: [...d.hits, baiters[0], ...meteorMarks(baiters)],
    options: [
      youIn(role, d.zone, under),
      youAt(role, drop),
      youAt(role, edge),
      youAt(role, polar(stackDeg, BEHIND_ROCK), 6, [lineStack(CENTER, polar(stackDeg, BEHIND_ROCK))]),
    ],
  };
}

/** These Learn pictures, by card id. */
export const METEORAIN_PICTURES: Partial<Record<string, (role: Role) => Picture>> = {
  "k-meteor-order": (role) => {
    // Each set where its drill drops it: the melee NE and SW, the healers NW and SW, the ranged far SW
    // and NE. R2's rock lands about where M1's was, so here M1 stands a little east of its rock spot and
    // R2 a little north of its own, each still in its drill's area, so the two marks do not cover each
    // other (the app's choice).
    const SETS: Point[][] = [[polar(55, 20), METEOR_ROCKS.sw], healerMeteorsOf(), [METEOR_ROCKS.sw3, polar(35, 18)]];
    const M: Role[] = ["M1", "M2"],
      H: Role[] = ["H1", "H2"],
      R: Role[] = ["R1", "R2"];
    /** The marks when the groups bait the three sets in this order, a meteor marker on each, and your spot circled. */
    const order = (groups: Role[][], text?: string): Preview => {
      const pieces = groups.flatMap((g, i) => g.map((l, j) => mark(...SETS[i][j], l)));
      const mine = groups.flatMap((g, i) => g.map((l, j) => (l === role ? SETS[i][j] : null))).find((p) => p != null);
      return show([...pieces, ...meteorMarks(pieces), ...(text ? [say(text, 8)] : [])], mine ? [circle(mine, 6)] : []);
    };
    // Each meteor's set number beside its circle, before and after Lock In: the sets land in this order.
    const landOrder = SETS.flatMap((set, i) => set.map((p) => orderOnTarget(p, i + 1)));
    return {
      overlays: [...SETS.flat().map(target), ...landOrder],
      boss: BOSS,
      after: [...order([M, H, R]).pieces, say("MELEE > HEALERS > RANGED", 8)],
      // A tank baits no meteor, so the answer circles the three sets.
      answer: isTank(role)
        ? SETS.flat().map((p) => circle(p, 6))
        : [
            circle(
              byRole(role, {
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
  "k-meteor-drop": (role) =>
    byJobType(role, {
      Healer: () => healerMeteorDrop(role),
      Melee: () => meleeMeteorDrop(role),
      Ranged: () => rangedMeteorDrop(role),
      Tank: () => tankTetherPic(role),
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
  "k-triple": (role) => {
    const d = fromDrill("m-meteor-4", role, null, 1),
      spread = ring(ALL, 44, 22.5, 45);
    return {
      ...d,
      overlays: d.overlays.filter((o) => o.t === "rock"),
      options: [
        youAt(role, [6, 94], 6),
        hit(youAt(role, [50, 58], 9), [fakeDonut(CENTER, FAKE.tripleDonut)]),
        hit(youAt(role, [67, 33], 6), [fakeLine([67, 33])]),
        show([fakeCircle(CENTER, FAKE.bigCircle), ...spread]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const METEORAIN_PARTY: Partial<Record<string, (role: Role) => Partial<Record<Role, Point>>>> = {
  // The healers' second step, the others' first, with you on your spot of it.
  "k-meteor-stack": (role) => {
    const d = seededDrill("m-meteor-2", role, null, byJobType(role, { Healer: 1, Melee: 0, Ranged: 0, Tank: 0 }));
    return { ...d.party, [role]: yourSpot(d.after ?? [], role) };
  },
  // The tanks stand in front for the first Line Stack, under the boss (wtfdig).
  "k-meteor-order": () => FIRST_STACK_TANKS,
};
