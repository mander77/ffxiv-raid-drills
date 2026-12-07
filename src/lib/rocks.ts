// The rock rules: which rocks are on the floor, as their last change left them. A rock lands, a hit
// cracks it ("broken") or removes it ("gone"), and a Line Stack leaves it burning. In Practice a
// scene's cues and answers change it; on the fight clock, Fight.rocks does.

import type { FightSeg, Overlay, Point, RockChange, Scene } from "../types";
import { GREEN_FOR } from "./fight/times";
import { rot, round2 } from "./geometry";

/** The pieces of `os` without the whole rocks that `shown` changes (breaks or removes) at the same
    spot, so a broken rock replaces its rock and a gone one leaves the arena. */
export const withoutChangedRocks = (os: readonly Overlay[], shown: readonly Overlay[]): Overlay[] =>
  os.filter((o) => o.t !== "rock" || o.state || !shown.some((b) => b.t === "rock" && b.state && b.x === o.x && b.y === o.y));

/** The rocks in `pieces` (in the order they came), the last piece at each spot: a later piece
    breaks the rock there, or removes it ("gone"). */
export function latestRocks(pieces: readonly Overlay[]): Overlay[] {
  const at = new Map<string, Overlay>();
  for (const o of pieces) if (o.t === "rock") at.set(`${round2(o.x)},${round2(o.y)}`, o);
  return [...at.values()];
}

/** The rocks on the floor once step j of the scene is answered, turned `quarterTurns` quarter turns: the
    scene's own, and those the steps up to j drop, less those gone. */
export function sceneRocksAt(sc: Scene, j: number, quarterTurns: number): Point[] {
  const rocks = [...sc.overlays, ...sc.steps.slice(0, j + 1).flatMap((st) => st.reveal ?? [])].filter((o) => o.t === "rock");
  const gone = (o: (typeof rocks)[number]): boolean => rocks.some((g) => g.state === "gone" && g.x === o.x && g.y === o.y);
  return rocks.filter((o) => !gone(o)).map((o) => rot([o.x, o.y], quarterTurns));
}

/** The rocks that have changed on the clock by time t (Fight.rocks), each as its last change left
    it, and what goes off with a change, for GREEN_FOR seconds from it (the app's choice: as long as
    an answer's green shows). `key` changes when they do. */
export function clockRocksAt(changes: readonly RockChange[], t: number): { pieces: Overlay[]; key: string } {
  const past = changes.filter((c) => c.at <= t);
  const now = past.filter((c) => t < c.at + GREEN_FOR);
  const last = new Map(past.map((c) => [String(c.rock), c]));
  return {
    pieces: [
      ...[...last.values()].map(
        (c): Overlay =>
          c.state === "whole" ? { t: "rock", x: c.rock[0], y: c.rock[1] } : { t: "rock", x: c.rock[0], y: c.rock[1], state: c.state },
      ),
      ...now.flatMap((c) => c.overlays ?? []),
    ],
    key: `${past.length}/${now.length}`,
  };
}

/** A scene's segment for the clock: the pieces of a rock that changes on the clock (Fight.rocks),
    and what goes off with it, leave its overlays, cues and reveals, since the clock draws them at
    their own time. A step's hits keep them: its spot must still miss them. */
export function withoutClockRocks(seg: FightSeg, rocks: readonly RockChange[]): FightSeg {
  if (!rocks.length) return seg;
  // A piece is the same whatever step it shows until (`until`).
  const same = ({ until: _, ...o }: Overlay): string => JSON.stringify(o);
  const off = rocks.flatMap((c) => c.overlays ?? []).map(same);
  const keep = (o: Overlay): boolean =>
    !(o.t === "rock" && rocks.some((c) => c.rock[0] === o.x && c.rock[1] === o.y)) && !off.includes(same(o));
  const sc = seg.scene;
  return {
    ...seg,
    scene: {
      ...sc,
      overlays: sc.overlays.filter(keep),
      steps: sc.steps.map((st) => ({
        ...st,
        ...(st.cue && { cue: st.cue.filter(keep) }),
        ...(st.reveal && { reveal: st.reveal.filter(keep) }),
        ...(st.revealOnSpot && { revealOnSpot: (p: Point) => (st.revealOnSpot?.(p) ?? []).filter(keep) }),
      })),
    },
  };
}
