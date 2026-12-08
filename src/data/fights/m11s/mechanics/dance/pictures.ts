// The Learn pictures of Dance of Domination.
import { CENTER, rotOverlay, zoneCenter } from "../../../../../lib/geometry";
import { markJobType, otherLightParty, partyOf } from "../../../../../lib/party";
import { ALL, circle, cluster, mark, PAIRED, rect, ring, show, tag, target, type Who, you } from "../../../../../lib/picture";
import { bySlot } from "../../../../../lib/slots";
import type { Overlay, Picture, Point, Preview, SlotName, ZoneShape } from "../../../../../types";
import { eyeOfTheHurricane } from "../../attacks";
import { FAKE, fakeCircle, fromDrill, RAIDWIDE, stackHit } from "../../pictures/helpers";
import { DANCE_PAIRS } from "./plan";

/** Where a pair on a tank's Dance of Domination spot shows: a little in from waymark D or B, so
    the marks do not cover it. The app's choice; the correct area stays on the spot. */
const pairDrawn = (p: Point): Point => (p[1] === 50 && p[0] < 30 ? [p[0] + 4.5, p[1]] : p[1] === 50 && p[0] > 70 ? [p[0] - 4.5, p[1]] : p);

/** These Learn pictures, by card id. */
export const DANCE_PICTURES: Partial<Record<string, (s: SlotName) => Picture>> = {
  "k-dance": (s) => {
    const d = fromDrill("m-dance", s),
      pairs = [cluster(DANCE_PAIRS.H1, PAIRED.slice(4, 6), 2), cluster(DANCE_PAIRS.H2, PAIRED.slice(6, 8), 2)];
    const tankPairs = [eyeOfTheHurricane(DANCE_PAIRS.MT), eyeOfTheHurricane(DANCE_PAIRS.OT)];
    return {
      overlays: [tag(50, 8, "DANCE OF DOMINATION")],
      boss: d.boss,
      after: [
        RAIDWIDE,
        ...d.overlays,
        ...bySlot(s, {
          H1: pairs[0],
          H2: pairs[1],
          M1: cluster(pairDrawn(DANCE_PAIRS.MT), PAIRED.slice(0, 2), 1),
          M2: cluster(pairDrawn(DANCE_PAIRS.OT), PAIRED.slice(2, 4), 1),
          R1: pairs[0],
          R2: pairs[1],
          MT: cluster(pairDrawn(DANCE_PAIRS.MT), PAIRED.slice(0, 2), 1),
          OT: cluster(pairDrawn(DANCE_PAIRS.OT), PAIRED.slice(2, 4), 1),
        }),
        tag(50, 16, "7 HITS, THEN PAIRS"),
      ],
      answer: d.answer,
      options: [
        show([
          RAIDWIDE,
          ...d.hits,
          ...tankPairs,
          ...pairs.map((p) => stackHit(p)),
          ...pairs.flat(),
          tag(50, 16, "7 RAIDWIDES, THEN PAIRS"),
        ]),
        show([fakeCircle([50, 36], FAKE.buster), mark(50, 36, "MT", "T"), target([50, 36]), tag(50, 16, "ONE TANK BUSTER")]),
        show([RAIDWIDE, tag(50, 16, "PARTY TO 1 HP")]),
        show([...d.overlays, tag(50, 16, "NO DAMAGE")]),
      ],
    };
  },
  // The lines are turned so the open side is east. Then "new north" lands on a different side for each answer.
  "k-dance-north": (s) => {
    const lines = fromDrill("m-dance", s).overlays.map((o) => rotOverlay(o, 3)),
      open = rect(88, 12, 100, 88);
    const north = (p: Point): Overlay => tag(p[0], p[1], "NEW NORTH"),
      south = (p: Point): Overlay => tag(p[0], p[1], "NEW SOUTH");
    return {
      overlays: lines,
      boss: { x: 50, y: 50, f: 180 },
      after: [north([11, 50]), south([89, 50])],
      answer: [open],
      options: [
        show([north([11, 50]), south([89, 50])], [open]),
        show([north([50, 6]), south([50, 94])]),
        show([north([50, 94]), south([50, 6])]),
        show([north([17, 6])]),
      ],
    };
  },
  "k-dance-pair": (s) => {
    const d = fromDrill("m-dance", s),
      d2 = fromDrill("m-dance", otherLightParty(s));
    const partner: Who = bySlot<Who>(s, {
      H1: ["R1", "D"],
      H2: ["R2", "D"],
      M1: ["MT", "T"],
      M2: ["OT", "T"],
      R1: ["H1", "H"],
      R2: ["H2", "H"],
      MT: ["M1", "D"],
      OT: ["M2", "D"],
    });
    /** You and your pair partner at spot p, with the pair stack on you both. */
    const pair = (p: Point, z: ZoneShape, who: Who = partner): Preview => {
      const q = pairDrawn(p),
        two = cluster(q, [[s, markJobType(partyOf(s).jobType)], who], q === p ? 2 : 1);
      return show([stackHit(two), ...two], [z]);
    };
    const own = zoneCenter(d.zone),
      oth = zoneCenter(d2.zone),
      all = ring(ALL, 9, 0, 45);
    // The third answer: a healer's goes to the tank's spot, a melee's to the healer's outer spot, a
    // ranged's to the tank's inner spot.
    const third = bySlot<[Point, Who]>(s, {
      H1: [
        [62, 50],
        ["MT", "T"],
      ],
      H2: [
        [62, 50],
        ["MT", "T"],
      ],
      M1: [DANCE_PAIRS.H1, ["R1", "D"]],
      M2: [DANCE_PAIRS.H2, ["R2", "D"]],
      R1: [DANCE_PAIRS.MT, ["MT", "T"]],
      R2: [DANCE_PAIRS.OT, ["OT", "T"]],
      MT: [DANCE_PAIRS.H1, ["H1", "H"]],
      OT: [DANCE_PAIRS.H2, ["H2", "H"]],
    });
    return {
      ...d,
      after: [...d.hits, you(s, pairDrawn(own))],
      options: [
        pair(own, d.zone),
        pair(oth, d2.zone),
        pair(third[0], circle(third[0], 6), third[1]),
        show([stackHit(all), ...all], [circle(CENTER, 13)]),
      ],
    };
  },
};

/** Where the other players stand on these answer pictures, for the pictures that do not get it
    from their drill step (fromDrill). */
export const DANCE_PARTY: Partial<Record<string, (s: SlotName) => Partial<Record<SlotName, Point>>>> = {
  "k-dance": (s) => fromDrill("m-dance", s).party ?? {},
};
