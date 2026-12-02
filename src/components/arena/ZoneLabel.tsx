import { useArenaSizes } from "../../hooks/useArenaSizes";
import { unit, zoneCenter, zoneCorners } from "../../lib/geometry";
import type { Point, Zone } from "../../types";
import { ArenaLabel, type LabelLook } from "./ArenaLabel";

/** The kinds of label a zone can carry: the text, the width in arena units, and the colour. A
    look-ahead step (spot the first weapon) is not a spot to go to, so it gets its own label and
    colour. */
const ZONE_LABELS = {
  correct: { text: "Correct spot", w: 17, look: "correct" },
  later: { text: "Look Ahead", w: 16, look: "later" },
  go: { text: "Go here", w: 14, look: "pick" },
} as const satisfies Record<string, { text: string; w: number; look: LabelLook }>;

/** The height of a zone's label, in arena units. */
const LABEL_H = 4.2;

/** The gap between a label and the area it names, in arena units. The app's choice. */
const GAP = 1;

/** How far past the boss's hitbox ring a label keeps clear: the ring's flank ticks. */
const RING_CLEAR = 2;

export interface ZoneLabelProps {
  zone: Zone;
  kind: keyof typeof ZONE_LABELS;
  /** The boss's middle. The label keeps out of his ring, so it never covers him or the weapon he
      stands on. */
  boss?: Point | null;
  /** Boxes the label keeps clear of, as [x0, y0, x1, y1]: the name tags on the arena. */
  avoid?: readonly (readonly number[])[];
}

/** Keep a label's middle inside the picture. */
function clampInside(p: Point, w: number): Point {
  return [Math.max(-4 + w / 2, Math.min(104 - w / 2, p[0])), Math.max(-6 + LABEL_H / 2, Math.min(104 - LABEL_H / 2, p[1]))];
}

/** Whether a label box centred on p reaches into the circle of radius r around c. */
function touches(p: Point, w: number, c: Point, r: number): boolean {
  const nx = Math.max(p[0] - w / 2, Math.min(c[0], p[0] + w / 2));
  const ny = Math.max(p[1] - LABEL_H / 2, Math.min(c[1], p[1] + LABEL_H / 2));
  return Math.hypot(nx - c[0], ny - c[1]) < r;
}

/** Whether a label box centred on p overlaps the box from (x0, y0) to (x1, y1). */
function overlaps(p: Point, w: number, [x0, y0, x1, y1]: readonly number[]): boolean {
  return p[0] + w / 2 > x0 && p[0] - w / 2 < x1 && p[1] + LABEL_H / 2 > y0 && p[1] - LABEL_H / 2 < y1;
}

/** A label beside a zone, never on it, so even a small area stays in sight: above it when there
    is room, else below it, else on its side away from the boss, else the other side, always inside
    the picture and out of the boss's ring. When no such spot is free, the label goes above or below
    and moves straight out from the boss, past his ring.
    It does not name your slot: your own marker is you, so a slot name would look like a second you. */
export function ZoneLabel({ zone: z, kind, boss, avoid = [] }: ZoneLabelProps) {
  const label = ZONE_LABELS[kind];
  /** How far from the boss's middle the label keeps clear. */
  const clear = useArenaSizes().hitbox + RING_CLEAR;
  const ctr = zoneCenter(z);
  const corners = zoneCorners(z);
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const;
  const [x0, top, x1, bottom] = box;
  const mid: Point = [(x0 + x1) / 2, (top + bottom) / 2];
  const awayRight = boss ? mid[0] >= boss[0] : true;
  const side = (right: boolean): Point => [right ? x1 + GAP + label.w / 2 : x0 - GAP - label.w / 2, mid[1]];
  const free = [[mid[0], top - 3], [mid[0], bottom + 3], side(awayRight), side(!awayRight)]
    .map((p) => clampInside(p as Point, label.w))
    .find((p) => !overlaps(p, label.w, box) && !avoid.some((b) => overlaps(p, label.w, b)) && !(boss && touches(p, label.w, boss, clear)));
  if (free) return <ArenaLabel at={free} text={label.text} w={label.w} h={LABEL_H} look={label.look} />;
  let at = clampInside([mid[0], top - 3 >= -3 ? top - 3 : bottom + 3], label.w);
  if (boss && touches(at, label.w, boss, clear)) {
    // Out from the boss through the zone's middle; straight up when the zone is on him.
    const away = Math.hypot(ctr[0] - boss[0], ctr[1] - boss[1]) > 1 ? unit([ctr[0] - boss[0], ctr[1] - boss[1]]) : ([0, -1] as Point);
    for (let d = 0; d <= 60 && touches(at, label.w, boss, clear); d += 0.5)
      at = clampInside([boss[0] + away[0] * d, boss[1] + away[1] * d], label.w);
  }
  return <ArenaLabel at={at} text={label.text} w={label.w} h={LABEL_H} look={label.look} />;
}
