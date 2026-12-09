// The Learn pictures of Raw Steel Trophy, the weapons of Assault Evolved, and Ultimate Trophy Weapons.

import { WEAPON_BADGE_R } from "../../../../../lib/drawSizes";
import { CENTER, zoneCenter } from "../../../../../lib/geometry";
import { isTank, otherLightParty } from "../../../../../lib/party";
import { withYourSpot } from "../../../../../lib/partyRoute";
import {
  ALL,
  at,
  circle,
  cluster,
  G1,
  G2,
  guide,
  hit,
  mark,
  NONTANK,
  orderOnEdge,
  STILL,
  say,
  show,
  tag,
  you,
  youAt,
  youIn,
} from "../../../../../lib/picture";
import { byJobType, byLp, byRole } from "../../../../../lib/roles";
import type { Overlay, Picture, Point, Role } from "../../../../../types";
import { axeHit, gust, rawSteelBuster, rawSteelImpact, sharedCone, swordCross, tankCone } from "../../attacks";
import { FAKE, fakeCircle, fakeDonut, fromDrill, proteans, spreadHits, stackHit, weapons, yourMark } from "../../pictures/helpers";
import { AXE_SPREAD_SPOTS, AXE_TANKS, atAngle, CLOCK, faceApproach, type JumpWeapon, type JumpWeaponType, TORNADO_BAITS } from "./plan";
import { buildJumpSet, HELD_TAG, heldWeapon, SCYTHE_CLEAVES } from "./scenes";

/** Everyone on their clock spot, r units from c, for a boss facing f (degrees clockwise from north). */
const clockRing = (r: number, c: Point = CENTER, f = 0): Overlay[] =>
  ALL.map(([l, jobType]) => mark(...at(f + CLOCK[l], r, c), l, jobType));

/** Powerful Gust from one tornado: its cones on its two baits. */
function gustsFrom(t: Point): Overlay[] {
  const b = TORNADO_BAITS.find((x) => x.tornado[0] === t[0] && x.tornado[1] === t[1]);
  if (!b) throw new Error("no tornado at " + t.join(","));
  return [...gust(t, b.support), ...gust(t, b.dps)];
}

/** The other players for one weapon, from the jump set's own step. */
function jumpParty(s: Role, type: JumpWeaponType, a: number): Partial<Record<Role, Point>> {
  const st = buildJumpSet(s, [{ a, p: atAngle(a), type }]).steps[0],
    me = st.stand ?? (st.zone ? zoneCenter(st.zone) : CENTER);
  const stack = withYourSpot(st, { spot: me, zone: st.zone });
  return Object.fromEntries(Object.entries(st.party ?? {}).map(([x, p]) => [x, p === "you" ? (stack.get(x as Role) ?? me) : p]));
}

/** The boss jumps from the middle to one weapon. `zone` is your spot, `zoneOther` the spot of the
    same job type in the other light party,
    and `hits` what the weapon really does. The question names the weapon, so its name tag is
    left out: the boss stands on it anyway. */
function jump(s: Role, type: JumpWeaponType, a: number) {
  const W: JumpWeapon[] = [{ a, p: atAngle(a), type }],
    R = buildJumpSet(s, W),
    st = R.steps[0],
    b = R.states[1],
    st2 = buildJumpSet(otherLightParty(s), W).steps[0];
  if (!st.zone || !st2.zone) throw new Error("a weapon step has no zone");
  // The answer shows you on your spot, on top of the boss's ring: a close spot is under it.
  const fig: Picture = {
    overlays: [guide(CENTER, [b.x, b.y]), ...R.overlays.filter((o) => o.t !== "tag")],
    boss: b,
    after: [...(st.reveal ?? []), you(s, st.stand ?? zoneCenter(st.zone))],
    answer: [st.zone],
  };
  return {
    fig,
    b,
    at: [b.x, b.y] as Point,
    zone: st.zone,
    zoneOther: st2.zone,
    hits: st.reveal ?? [],
    stand: st.stand,
    standOther: st2.stand,
  };
}

/** An order number on the edge of weapon w's icon: its place in the order, or "?". */
const numAt = (w: JumpWeapon, n: number | "?"): Overlay => orderOnEdge(w.p, WEAPON_BADGE_R, n);
/** The boss's jumps, from the middle through the given spots in turn. */
const path = (spots: Point[]): Overlay[] => spots.map((p, i) => guide(i ? spots[i - 1] : CENTER, p));
/** Order labels on weapons, given as places in W (order[0] goes first), and his jumps in that order. */
const inOrder = (W: JumpWeapon[], order: number[]): Overlay[] => [
  ...path(order.map((i) => W[i].p)),
  ...order.map((i, n) => numAt(W[i], n + 1)),
];

/* Ultimate Trophy Weapons, clockwise: the first spawns south and slightly west, the last north. */
const ULT: Array<[number, JumpWeaponType]> = [
  [200, "sword"],
  [315, "axe"],
  [90, "scythe"],
  [180, "axe"],
  [270, "sword"],
  [0, "scythe"],
];
const ultSet = (s: Role) => buildJumpSet(s, weapons(ULT));
/** The pieces of the weapons whose spawn index passes `keep`, with their order numbers. */
function ultPart(s: Role, keep: (i: number) => boolean): Overlay[] {
  const R = ultSet(s);
  return [...R.overlays.filter((o) => o.spawn != null && keep(o.spawn)), ...R.W.map((w, i) => numAt(w, i + 1)).filter((_o, i) => keep(i))];
}
/** Order numbers for weapon spots with no weapon drawn yet ([angle, number] pairs), each where a
    weapon's number would sit, and the boss's jumps through those spots after the first weapon
    (south, slightly west). */
const spotTags = (list: Array<[number, number | "?"]>, jumps = true): Overlay[] => [
  ...(jumps ? path([atAngle(200), ...list.map(([a]) => atAngle(a))]).slice(1) : []),
  ...list.map(([a, n]) => orderOnEdge(atAngle(a), WEAPON_BADGE_R, n)),
];

/* Raw Steel Trophy: where the tanks and the party stand for each weapon. */
const TANKS_APART = [mark(37, 36, "MT", "T"), mark(63, 36, "OT", "T")];
const TANKS_TOGETHER = [mark(AXE_TANKS[0] - 3, AXE_TANKS[1], "MT", "T"), mark(AXE_TANKS[0] + 3, AXE_TANKS[1], "OT", "T")];
/** The axe spread: each of the six at their wtfdig spot (AXE_SPREAD_SPOTS). */
const AXE_SPREAD = NONTANK.map(([l, r]) => mark(...AXE_SPREAD_SPOTS[l], l, r));
/** The axe: the tanks share one buster, and the other six spread. */
const AXE_HITS = [rawSteelBuster(AXE_TANKS), ...spreadHits(AXE_SPREAD, rawSteelImpact)];

/** Raw Steel Trophy's axe, for the six who spread. */
function rawAxePic(s: Role): Picture {
  const d = fromDrill("m-raw-axe", s),
    co = AXE_SPREAD_SPOTS[otherLightParty(s)];
  // On the other light party's spot for your job type, a step to its side: their spread and yours
  // both hit you both.
  const onThem = [...AXE_SPREAD.filter((o) => !(o.t === "mark" && o.label === s)), you(s, [co[0] - 7, co[1]])];
  const south = cluster([50, 66], NONTANK, 3),
    front = cluster([50, 14], NONTANK, 3);
  return {
    ...d,
    options: [
      hit(youIn(s, d.zone), d.hits),
      show([rawSteelBuster(AXE_TANKS), ...spreadHits(onThem, rawSteelImpact), ...onThem]),
      show([...spreadHits(south), ...south]),
      show([...spreadHits(front), ...front]),
    ],
  };
}

/** Raw Steel Trophy's axe, for a tank: you stack with the other tank in front for the Shared Tank Buster. */
function tankAxePic(s: Role): Picture {
  const d = fromDrill("m-raw-axe", s),
    far: Point = [50, 92],
    south = [...cluster([50, 66], NONTANK, 3), you(s, [61.5, 66])];
  const others = (marks: Overlay[]): Overlay[] => marks.filter((o) => !(o.t === "mark" && o.label === s));
  const mine = s === "MT" ? TANKS_APART[0] : TANKS_APART[1],
    apart: Point = mine.t === "mark" ? [mine.x, mine.y] : CENTER;
  return {
    ...d,
    options: [
      hit(youIn(s, d.zone), d.hits),
      // Spread far out like the party: the other tank takes the whole buster alone.
      show([rawSteelBuster(AXE_TANKS), rawSteelImpact(far), ...others(TANKS_TOGETHER), you(s, far)], [circle(far, 6)]),
      show([stackHit(south), ...south]),
      show([rawSteelBuster(apart), rawSteelBuster(TANK_SPOT_OTHER(s)), ...others(TANKS_APART), you(s, apart)]),
    ],
  };
}

/** The other tank's Raw Steel scythe spot, for a picture where the tanks stand apart. */
const TANK_SPOT_OTHER = (s: Role): Point => (s === "MT" ? [63, 36] : [37, 36]);

/** These Learn pictures, by card id. */
export const WEAPONS_PICTURES: Partial<Record<string, (s: Role) => Picture>> = {
  "k-raw-first": (s) => {
    const d = fromDrill("m-raw-scythe", s),
      north = cluster([50, 35], NONTANK, 3),
      all = clockRing(33);
    // The tanks' spots are part of the answer, so they show only after it.
    return {
      overlays: heldWeapon("scythe"),
      boss: d.boss,
      // A tank's own mark is the drill's, on their spot; the cluster draws the others.
      after: [
        ...d.overlays.filter((o) => o.t === "mark"),
        ...d.hits,
        ...cluster([50, 66], NONTANK, 3),
        ...(isTank(s) ? yourMark(d, s) : []),
      ],
      answer: d.answer,
      options: [
        show([...SCYTHE_CLEAVES, ...TANKS_APART, ...cluster([50, 66], NONTANK, 3)]),
        show([...AXE_HITS, ...TANKS_TOGETHER, ...AXE_SPREAD]),
        show([...proteans(CENTER, all), ...all]),
        show([tankCone(CENTER, 317), tankCone(CENTER, 43), sharedCone(CENTER, 0), ...TANKS_APART, ...north]),
      ],
    };
  },
  "k-raw-axe": (s) => (isTank(s) ? tankAxePic(s) : rawAxePic(s)),
  "k-raw-second": (s) => {
    const d = fromDrill("m-raw-scythe", s);
    return {
      overlays: [tag(50, 8, "0:18 WAS AXE")],
      boss: d.boss,
      before: [tag(...HELD_TAG, "?")],
      after: [...d.overlays, ...d.hits, ...cluster([50, 66], NONTANK, 3), ...(isTank(s) ? yourMark(d, s) : [])],
      answer: d.answer,
      options: [
        show([...SCYTHE_CLEAVES, ...heldWeapon("scythe"), ...TANKS_APART]),
        show([...AXE_HITS, ...heldWeapon("axe"), ...TANKS_TOGETHER, ...AXE_SPREAD]),
        show([tag(...HELD_TAG, "AXE OR SCYTHE")]),
        show([...swordCross(CENTER, [0, -1]), ...heldWeapon("sword")]),
      ],
    };
  },
  // The reverse of k-raw-second: the first was a scythe, so the second is the axe.
  "k-raw-second-axe": (s) => {
    const d = fromDrill("m-raw-axe", s);
    return {
      overlays: [tag(50, 8, "0:18 WAS SCYTHE")],
      boss: d.boss,
      before: [tag(...HELD_TAG, "?")],
      after: [...d.overlays, ...(d.after ?? [])],
      answer: d.answer,
      options: [
        show([...AXE_HITS, ...heldWeapon("axe"), ...TANKS_TOGETHER, ...AXE_SPREAD]),
        show([...SCYTHE_CLEAVES, ...heldWeapon("scythe"), ...TANKS_APART]),
        show([tag(...HELD_TAG, "AXE OR SCYTHE")]),
        show([...swordCross(CENTER, [0, -1]), ...heldWeapon("sword")]),
      ],
    };
  },
  "k-first-weapon": (s) => {
    const R = buildJumpSet(
        s,
        faceApproach(
          weapons([
            [315, "scythe"],
            [90, "axe"],
            [180, "sword"],
          ]),
        ),
      ),
      W = R.W;
    return {
      overlays: R.overlays,
      boss: R.states[0],
      after: inOrder(W, [0, 1, 2]),
      answer: [circle(W[0].p, 9)],
      options: [
        show(inOrder(W, [0, 1, 2]), [circle(W[0].p, 9)]),
        show([...path([W[2].p]), numAt(W[2], 1), say("ALWAYS THE SWORD FIRST", 8)], [circle(W[2].p, 9)]),
        show([mark(66, 42, "MT", "T"), ...inOrder(W, [1, 0, 2])], [circle(W[1].p, 9)]),
        show(W.map((w) => numAt(w, "?"))),
      ],
    };
  },
  "k-sword": (s) => {
    const j = jump(s, "sword", 270),
      around = clockRing(14, j.at, j.b.f ?? 0),
      mid = cluster(CENTER);
    return {
      ...j.fig,
      options: [
        hit(youIn(s, j.zone, j.stand), j.hits),
        hit(youIn(s, j.zoneOther, j.standOther), j.hits),
        show([...proteans(j.at, around), ...around]),
        show([axeHit(j.at), stackHit(mid), ...mid]),
      ],
    };
  },
  "k-axe": (s) => {
    const j = jump(s, "axe", 90),
      mid = cluster(zoneCenter(j.zone)),
      spread = clockRing(14, j.at, j.b.f ?? 0);
    const lp = [cluster([62, 30], G1, 2), cluster([62, 70], G2, 2)],
      close = cluster([66, 50], ALL, 2);
    return {
      ...j.fig,
      options: [
        // The drill's own hits: the axe's circle and its Party Stack in the middle.
        show([...j.hits, ...mid], [j.zone]),
        show([...spreadHits(spread), ...spread]),
        show([...lp.map((g) => stackHit(g)), ...lp.flat()]),
        show([fakeDonut(j.at, FAKE.axeDonut), stackHit(close), ...close]),
      ],
    };
  },
  "k-scythe": (s) => {
    const j = jump(s, "scythe", 180),
      lp = cluster([30, 66], byLp(s, G1, G2), 2);
    return {
      ...j.fig,
      options: [
        hit(youIn(s, j.zone), j.hits),
        hit(youIn(s, j.zoneOther), j.hits),
        hit(youAt(s, [50, 8]), [fakeCircle(j.at, FAKE.circle)]),
        show([stackHit(lp), ...lp]),
      ],
    };
  },
  "k-assault-2": (s) => {
    const R = buildJumpSet(
        s,
        faceApproach(
          weapons([
            [135, "scythe"],
            [270, "axe"],
            [0, "sword"],
          ]),
        ),
      ),
      W = R.W;
    return {
      overlays: R.overlays,
      boss: STILL,
      after: inOrder(W, [0, 1, 2]),
      answer: [circle(W[0].p, 9)],
      options: [
        show(inOrder(W, [0, 1, 2]), [circle(W[0].p, 9)]),
        show([...inOrder(W, [1, 2, 0]), say("THE ONE HE FACED IN SET 1", 94)], [circle(W[1].p, 9)]),
        show(inOrder(W, [2, 1, 0]), [circle(W[2].p, 9)]),
        show([you(s, [24, 33]), ...path([W[1].p]), numAt(W[1], 1)], [circle(W[1].p, 9)]),
      ],
    };
  },
  "k-ult-spawn": (s) => {
    const R = ultSet(s),
      cw: Array<[number, number]> = [
        [315, 2],
        [90, 3],
        [180, 4],
        [270, 5],
        [0, 6],
      ];
    return {
      overlays: ultPart(s, (i) => i === 0),
      boss: STILL,
      after: ultPart(s, (i) => i > 0),
      answer: [circle(R.W[1].p, 9)],
      options: [
        show(spotTags(cw), [circle(at(315, 29), 7)]),
        show(
          spotTags([
            [45, 2],
            [270, 3],
            [180, 4],
            [90, 5],
            [0, 6],
          ]),
          [circle(at(45, 29), 7)],
        ),
        show(
          spotTags(
            [
              [60, "?"],
              [110, "?"],
              [250, "?"],
              [300, "?"],
              [20, "?"],
            ],
            false,
          ),
        ),
        show([...spotTags(cw, false), say("ALL SIX AT ONCE", 8)]),
      ],
    };
  },
  // Each tornado cones its two closest players, so a bait draws a cone from that tornado to you.
  "k-ult-tornado": (s) => {
    const d = fromDrill("m-tornado", s),
      d2 = fromDrill("m-tornado", otherLightParty(s));
    const own = byRole<Point>(s, {
        H1: [20, 50],
        H2: [80, 50],
        M1: [20, 50],
        M2: [50, 84],
        R1: [50, 16],
        R2: [80, 50],
        MT: [50, 16],
        OT: [50, 84],
      }),
      oth = byRole<Point>(s, {
        H1: [80, 50],
        H2: [20, 50],
        M1: [50, 84],
        M2: [20, 50],
        R1: [80, 50],
        R2: [50, 16],
        MT: [50, 84],
        OT: [50, 16],
      });
    // The third answer: the north tornado's west side, or for a ranged the south one's west side.
    const [third, from] = byJobType<[Point, Point]>(s, {
      Healer: [
        [40, 16],
        [50, 16],
      ],
      Melee: [
        [40, 16],
        [50, 16],
      ],
      Ranged: [
        [40, 84],
        [50, 84],
      ],
      Tank: [
        [40, 16],
        [50, 16],
      ],
    });
    return {
      ...d,
      options: [
        hit(youIn(s, d.zone), gustsFrom(own)),
        hit(youIn(s, d2.zone), gustsFrom(oth)),
        hit(youAt(s, third, 6.5), gust(from, third)),
        youAt(s, [57, 57], 9),
      ],
    };
  },
  "k-ult-touch": (s) => {
    const d = fromDrill("m-tornado", s),
      me = zoneCenter(d.zone);
    // Your tornado: the one you bait.
    const into = TORNADO_BAITS.find((b) => [b.support, b.dps].some((q) => q[0] === me[0] && q[1] === me[1]))?.tornado;
    if (!into) throw new Error("no tornado has its bait at " + me.join(","));
    // The words go on the side of the tornado away from your mark and from the waymarks: below it
    // for H1 and R2, above it for H2 and M1, west of it for M2 (waymark C is above the south
    // tornado), east of it for R1 (waymark A is below the north one).
    const [first, second] = byRole<[Point, Point]>(s, {
      H1: [
        [0, 9],
        [0, 14],
      ],
      H2: [
        [0, -9],
        [0, -14],
      ],
      M1: [
        [0, -9],
        [0, -14],
      ],
      M2: [
        [-17, -2.5],
        [-17, 2.5],
      ],
      R1: [
        [17, -2.5],
        [17, 2.5],
      ],
      R2: [
        [0, 9],
        [0, 14],
      ],
      MT: [
        [-17, -2.5],
        [-17, 2.5],
      ],
      OT: [
        [17, -2.5],
        [17, 2.5],
      ],
    });
    const near = (a: string, b?: string): Overlay[] => [
      tag(into[0] + first[0], into[1] + first[1], a),
      ...(b ? [tag(into[0] + second[0], into[1] + second[1], b)] : []),
    ];
    // After the answer, your tornado's cones on its two baits show what the green spot is for.
    return {
      overlays: [...d.overlays, you(s, me), guide(me, into)],
      boss: d.boss,
      after: [...gustsFrom(into), ...near("KNOCKBACK", "DAMAGE DOWN")],
      answer: d.answer,
      note: "The green spot is where you bait: at the edge of your tornado, not in it.",
      options: [show(near("KNOCKBACK", "DAMAGE DOWN")), show(near("NOTHING HAPPENS")), show(near("YOU DIE")), show(near("YOU GET HEALED"))],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const WEAPONS_PARTY: Partial<Record<string, (s: Role) => Partial<Record<Role, Point>>>> = {
  "k-sword": (s) => jumpParty(s, "sword", 270),
  "k-axe": (s) => jumpParty(s, "axe", 90),
  "k-scythe": (s) => jumpParty(s, "scythe", 180),
  "k-ult-touch": (s) => fromDrill("m-tornado", s).party ?? {},
};
