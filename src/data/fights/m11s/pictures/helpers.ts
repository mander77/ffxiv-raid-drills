// What several M11S mechanics' Learn pictures share: the attacks an answer assumes, at M11S's
// sizes, and a picture built from an M11S Practice drill step. The pieces every fight draws are in
// src/lib/picture.ts; what one mechanic alone uses is in its own pictures.ts.

import { angOf, CENTER } from "../../../../lib/geometry";
import { ROLE_NAMES } from "../../../../lib/party";
import { drillPicture, type PartySizes, pictureSeed, spotsOf } from "../../../../lib/picture";
import { withSeed } from "../../../../lib/random";
import { restSpot } from "../../../../lib/rest";
import type { Boss, Overlay, Picture, Point, Role, Zone } from "../../../../types";
import { ATTACK, COMET_R, inYalms, proteanCone, REACH, raidwide, SPREAD_R, spreadHit } from "../attacks";
import { drillById } from "../drills";
import { atAngle, type JumpWeapon, type JumpWeaponType } from "../mechanics/weapons";

/* ---------- the boss attacks an answer assumes ---------- */
export const RAIDWIDE = raidwide();
/* Made-up attacks, drawn only in incorrect answers. They are not in the fight, so BossMod has no
   size for them: these sizes, in yalms, are the app's choice. The real sizes are in attacks.ts.
   `length` is how far a made-up line or donut runs: past the arena's edge. */
export const FAKE = {
  buster: 2.8,
  platformBuster: 2.4,
  circle: 14,
  bigCircle: 16,
  smallCircle: 3.6,
  axeDonut: 7.2,
  voidDonut: 4.4,
  tripleDonut: 4.8,
  line: 4,
  length: 60,
};
/** A made-up circle, r yalms. */
export const fakeCircle = (c: Point, r: number): Overlay => ATTACK.circle(c, r);
/** A made-up donut, safe within `inner` yalms of c. */
export const fakeDonut = (c: Point, inner: number): Overlay => ATTACK.donut(c, inner, FAKE.length);
/** A made-up line from the boss in the middle through `to`. */
export const fakeLine = (to: Point): Overlay => ATTACK.line(CENTER, angOf([to[0] - CENTER[0], to[1] - CENTER[1]]), FAKE.length, FAKE.line);
/** A spread: one AoE on every player, a spread's size unless `hit` draws another. */
export const spreadHits = (os: Overlay[], hit = spreadHit): Overlay[] => spotsOf(os).map((p) => hit(p));
/** A stack: one AoE that the whole group shares, centered on the group, never smaller than the
    6-yalm stack. It grows to cover the group, `pad` units past the farthest player. */
export function stackHit(os: Overlay[], pad = 4.5): Overlay {
  const ps = spotsOf(os),
    c: Point = [ps.reduce((n, p) => n + p[0], 0) / ps.length, ps.reduce((n, p) => n + p[1], 0) / ps.length];
  return ATTACK.circle(c, inYalms(Math.max(SPREAD_R, Math.max(0, ...ps.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + pad)));
}
/** Proteans: a cone from `from` toward every player. */
export const proteans = (from: Point, os: Overlay[]): Overlay[] =>
  spotsOf(os).map((p) => proteanCone(from, angOf([p[0] - from[0], p[1] - from[1]])));

/* ---------- weapons ---------- */
// TS note: Array<[number, JumpWeaponType]> is an array of pairs. Each `[a, type]` in map() unpacks
// one pair, so the code reads like the data.
export const weapons = (list: Array<[number, JumpWeaponType]>): JumpWeapon[] =>
  list.map(([a, type]): JumpWeapon => ({ a, p: atAngle(a), type }));

/* ---------- a picture from a drill ---------- */
/** M11S's sizes for the other players' routes on a picture (sceneParty in lib/picture.ts). */
export const PARTY_SIZES: PartySizes = { reach: REACH, rockR: COMET_R };

/** The drills whose pictures still draw the players the drill drew before (see drillPicture):
    from the start, and for some after the answer too. */
const LEGACY_MARKS: Record<string, { after: boolean }> = { "m-raw-axe": { after: true }, "m-raw-scythe": { after: true } };

/** Your own mark on a drill picture's answer (drillPicture draws it in `after`), for a picture
    that draws the rest itself. */
export const yourMark = (d: Picture, role: Role): Overlay[] => (d.after ?? []).filter((o) => o.t === "mark" && o.label === role);

/** Every player in the rest formation around the boss, you too: the party of a picture about an
    order or a time, with no one moment of a drill. */
export const restParty = (boss: Boss): Partial<Record<Role, Point>> =>
  Object.fromEntries(ROLE_NAMES.map((x) => [x, restSpot(x, boss, REACH)]));

/** Step k of the M11S drill `id` as a picture, built under the seed its other players use
    (pictureSeed), so your spot on it is the same every time and fits theirs. */
export const seededDrill = (id: string, role: Role, v: string | null = null, k = 0): Picture & { zone: Zone; hits: Overlay[] } =>
  withSeed(pictureSeed(id), () => fromDrill(id, role, v, k));

/** Step k of the M11S drill `id` as a picture (drillPicture in lib/picture.ts). */
export function fromDrill(id: string, role: Role, v: string | null = null, k = 0): Picture & { zone: Zone; hits: Overlay[] } {
  return drillPicture(drillById(id), role, v, k, { ...PARTY_SIZES, legacy: LEGACY_MARKS[id] });
}
