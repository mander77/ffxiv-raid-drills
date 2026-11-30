import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { addVec, dist, polar, round2, unit } from "../../geometry";
import { useArenaSizes } from "../../hooks/useFight";
import { UNKNOWN_R } from "../../lib/attacks";
import type { Overlay, Point } from "../../types";
import { Weapon } from "./Weapon";

/** "x,y" for an SVG points or path list, to 2 decimals. */
const pt = (p: Point): string => `${round2(p[0])},${round2(p[1])}`;

/** A circle as a path, so two of them make a donut with fill-rule evenodd. */
function circlePath(cx: number, cy: number, r: number): string {
  return `M${round2(cx - r)},${round2(cy)} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
}

/** How far inside its true edge a safe ring is drawn, in arena units. The scythe's safe edge is
    5 yalms, the same as the boss's hitbox ring, so without this the green ring would hide under
    it. Inside, not outside, so the ring never makes the safe ground look bigger than it is. */
export const SAFE_INSET = 1.6;

/** A name tag's box, as [x0, y0, x1, y1] in arena units: as wide as its text, centred on its spot. */
export function tagBox(o: Extract<Overlay, { t: "tag" }>): readonly [number, number, number, number] {
  const w = o.s.length * 1.75 + 2.4;
  return [o.x - w / 2, o.y - 1.9, o.x + w / 2, o.y + 1.9];
}

export interface ShapeProps {
  overlay: Overlay;
}

/** One piece on the arena: an attack, a weapon, a tower, a label, a player mark and so on. */
export function Shape({ overlay: o }: ShapeProps) {
  const sizes = useArenaSizes();
  // TS note: `switch (o.t)` narrows the union: in each case TypeScript knows which overlay `o` is,
  // so `o.r` is allowed for "aoe" and an error for "tag".
  switch (o.t) {
    case "aoe":
      return <circle className="aoe" cx={round2(o.x)} cy={round2(o.y)} r={o.r} />;
    case "raidwide":
      return (
        <g className="raidwide">
          {o.cover ? (
            <path className="tint" fillRule="evenodd" d={`M-60,0 H160 V100 H-60 Z M${o.cover.map(pt).join(" L")} Z`} />
          ) : (
            <rect className="tint" x="-60" y="0" width="220" height="100" />
          )}
          <rect className="glow" x="0" y="0" width="100" height="100" />
        </g>
      );
    case "donut":
      return <path className="aoe" fillRule="evenodd" d={`${circlePath(o.x, o.y, o.r2)} ${circlePath(o.x, o.y, o.r1)}`} />;
    case "lineaoe":
      return <line className="lineaoe" x1={round2(o.x)} y1={round2(o.y)} x2={round2(o.x2)} y2={round2(o.y2)} strokeWidth={o.w || 1.3} />;
    case "tornado":
      return (
        <g className="tornado" transform={`translate(${round2(o.x)} ${round2(o.y)})`}>
          <circle r={sizes.tornado} />
          <path d="M-3.4,-2.6 h6.8 M-2.7,-0.9 h5.4 M-2,0.8 h4 M-1.3,2.5 h2.6" />
        </g>
      );
    case "rock":
      if (o.state === "gone") return null;
      return o.state === "broken" ? (
        /* The rock cracked by a hit: still in one place, split by jagged cracks into four pieces that
           have shifted only a hair apart. Every cracked rock looks the same. It is gone at the next hit. */
        <g className="rock broken" transform={`translate(${round2(o.x)} ${round2(o.y)})`}>
          <path
            transform="translate(-0.25 -0.2) rotate(-3)"
            d="M-2.6,-0.5 L-2.2,-2 L-0.7,-2.5 L-0.4,-1.7 L-0.1,-1.1 L-0.3,-0.4 L0.2,0.1 L-0.6,0.2 L-1.2,0.5 L-1.9,0 Z"
          />
          <path
            transform="translate(0.2 -0.25) rotate(2)"
            d="M-0.7,-2.5 L0.8,-3 L3,-1.2 L2.8,0.4 L2.1,-0.1 L1.4,-0.4 L0.8,-0.1 L0.2,0.1 L-0.3,-0.4 L-0.1,-1.1 L-0.4,-1.7 Z"
          />
          <path
            transform="translate(0.25 0.2) rotate(-2)"
            d="M2.8,0.4 L2.6,2 L1,2.5 L1.2,1.8 L0.9,1.2 L0.5,0.7 L0.2,0.1 L0.8,-0.1 L1.4,-0.4 L2.1,-0.1 Z"
          />
          <path
            transform="translate(-0.2 0.25) rotate(3)"
            d="M1,2.5 L-0.6,3 L-3,1 L-2.6,-0.5 L-1.9,0 L-1.2,0.5 L-0.6,0.2 L0.2,0.1 L0.5,0.7 L0.9,1.2 L1.2,1.8 Z"
          />
        </g>
      ) : (
        <path className="rock" transform={`translate(${round2(o.x)} ${round2(o.y)})`} d="M-3,1 L-2.2,-2 L0.8,-3 L3,-1.2 L2.6,2 L-0.6,3 Z" />
      );
    case "tower":
      return (
        <g className="tower" transform={`translate(${round2(o.x)} ${round2(o.y)})`}>
          <circle className="out" r={o.r ?? sizes.tower} />
          <circle className="in" r="1.1" />
          {o.soak != null && <SoakMark r={o.r ?? sizes.tower} soak={o.soak} tank={o.tank} />}
        </g>
      );
    case "unknown":
      return (
        <g className="unknown" transform={`translate(${round2(o.x)} ${round2(o.y)})`} aria-label="Attack, size unknown">
          <title>Attack, size unknown</title>
          <circle r={UNKNOWN_R} />
          <text>?</text>
        </g>
      );
    case "target":
      return <circle className="target" cx={round2(o.x)} cy={round2(o.y)} r="4.2" />;
    case "stackMark":
      return <StackMark x={o.x} y={o.y} n={o.n} />;
    case "meteorMark":
      return <MeteorMark x={o.x} y={o.y} />;
    case "puddle":
      return <circle className="puddle" cx={round2(o.x)} cy={round2(o.y)} r={o.r} />;
    case "tag": {
      const [x0, y0, x1, y1] = tagBox(o);
      return (
        <g className="tag">
          <rect x={round2(x0)} y={round2(y0)} width={round2(x1 - x0)} height={round2(y1 - y0)} rx=".8" />
          <text x={round2(o.x)} y={round2(o.y)}>
            {o.s}
          </text>
        </g>
      );
    }
    case "mark":
      return (
        <g className={`mk ${o.r}`}>
          <rect x={round2(o.x - 2.4)} y={round2(o.y - 2.4)} width="4.8" height="4.8" rx=".9" />
          <text x={round2(o.x)} y={round2(o.y)}>
            {o.l}
          </text>
        </g>
      );
    case "scythe":
    case "axe":
    case "sword":
      return <Weapon overlay={o} />;
    case "band": {
      const band = (
        <line
          className={o.faint ? "aoeband faint" : "aoeband"}
          x1={round2(o.x)}
          y1={round2(o.y)}
          x2={round2(o.x2)}
          y2={round2(o.y2)}
          strokeWidth={o.w}
        />
      );
      return o.stack ? (
        <g className="linestack" aria-label="Line stack">
          {band}
          <LineStackArrows from={[o.x, o.y]} to={[o.x2, o.y2]} w={o.w} />
        </g>
      ) : (
        band
      );
    }
    case "lane":
      return (
        <rect
          className={o.soft ? "lanesoft" : "aoe"}
          x={o.rect[0]}
          y={o.rect[1]}
          width={o.rect[2] - o.rect[0]}
          height={o.rect[3] - o.rect[1]}
        />
      );
    case "poly":
      return <polygon className="aoe" points={o.pts.map(pt).join(" ")} />;
    case "safe":
      // Drawn SAFE_INSET inside its true edge, so it never sits under the boss's ring.
      return <circle className="safe" cx={round2(o.x)} cy={round2(o.y)} r={round2(o.r - SAFE_INSET)} />;
    case "aim":
      return <Aim from={[o.x, o.y]} to={[o.x2, o.y2]} />;
    case "turn":
      return <Turn at={[o.x, o.y]} r={o.r} from={o.from} to={o.to} />;
    case "knockback":
      return <Push from={[o.x, o.y]} to={[o.x2, o.y2]} />;
    case "guide":
      return <line className="guide" x1={round2(o.x)} y1={round2(o.y)} x2={round2(o.x2)} y2={round2(o.y2)} />;
    case "tether":
      return <Tether portal={[o.x, o.y]} to={[o.x2, o.y2]} fixed={o.fixed} />;
    case "portal":
      return (
        <g className="portal" transform={`translate(${round2(o.x)} ${round2(o.y)})`}>
          <ellipse rx={o.vert ? 6 : 2.2} ry={o.vert ? 2.2 : 6} />
          {o.n != null && <text>{o.n}</text>}
        </g>
      );
  }
}

interface TetherProps {
  portal: Point;
  to: Point;
  /** Whether the tether is stretched. By default, from its length and the fight's stretch distance. */
  stretched?: boolean;
  /** A tether that is never stretched: always red, named only "Tether". */
  fixed?: boolean;
}

/** A tether from its portal to a player: a solid cord on a light outline, red until it is long
    enough, then blue. Its name says which, for a screen reader, and its title shows on hover. */
export function Tether({ portal, to, stretched, fixed = false }: TetherProps) {
  const reach = useArenaSizes().split?.tetherStretch ?? Number.POSITIVE_INFINITY;
  const isStretched = !fixed && (stretched ?? dist(portal, to) >= reach);
  const ends = { x1: round2(portal[0]), y1: round2(portal[1]), x2: round2(to[0]), y2: round2(to[1]) };
  const name = fixed ? "Tether" : isStretched ? "Tether, stretched" : "Tether, not stretched";
  return (
    <g className={cn("tether", isStretched && "stretched")} aria-label={name}>
      <title>{name}</title>
      <line className="halo" {...ends} />
      <line className="cord" {...ends} />
    </g>
  );
}

interface AimProps {
  from: Point;
  to: Point;
}

/** How long the arrowhead of an aim is, and how wide each side of it is, in arena units. The
    app's choice, for the picture. */
const HEAD_LEN = 4.2;
const HEAD_HALF = 2.8;

/** An arrow from a cone's source along its middle, so a wide cone shows where it comes from. It
    is drawn twice: a light outline first, so it stands out on the cone, then the arrow. */
function Aim({ from, to }: AimProps) {
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const back: Point = [to[0] - d[0] * HEAD_LEN, to[1] - d[1] * HEAD_LEN];
  const side = (s: number): Point => [back[0] - d[1] * HEAD_HALF * s, back[1] + d[0] * HEAD_HALF * s];
  const shaft = `M${pt(from)} L${pt(back)}`;
  const head = `M${pt(to)} L${pt(side(1))} L${pt(side(-1))} Z`;
  return (
    <g className="aim">
      <path className="halo" d={`${shaft} ${head}`} />
      <path className="shaft" d={shaft} />
      <path className="head" d={head} />
    </g>
  );
}

interface TurnProps {
  at: Point;
  r: number;
  from: number;
  to: number;
}

/** How far back from its tip a turn's arrowhead starts, in degrees of its arc. The app's choice,
    for the picture. */
const TURN_HEAD_DEG = 14;

/** The boss turning: an arc around him from his old facing to his new one, with an arrowhead at
    its end. A bright core on a dark outline, so it shows on the sand and on the dark floor
    between the platforms alike. */
function Turn({ at, r, from, to }: TurnProps) {
  const dir = to >= from ? 1 : -1;
  const tip = polar(to, r, at);
  const base = to - dir * TURN_HEAD_DEG;
  const large = Math.abs(base - from) > 180 ? 1 : 0;
  const arc = `M${pt(polar(from, r, at))} A${r},${r} 0 ${large},${dir > 0 ? 1 : 0} ${pt(polar(base, r, at))}`;
  const head = `M${pt(tip)} L${pt(polar(base, r - HEAD_HALF, at))} L${pt(polar(base, r + HEAD_HALF, at))} Z`;
  return (
    <g className="turnarrow">
      <path className="halo" d={`${arc} ${head}`} />
      <path className="shaft" d={arc} />
      <path className="head" d={head} />
    </g>
  );
}

interface SoakMarkProps {
  /** The tower's radius, in arena units. */
  r: number;
  soak: number;
  /** Only tanks soak it. */
  tank?: boolean;
}

/** The radius of each player dot on a tower's ring, in arena units. The app's choice, for the
    picture. */
const SOAK_DOT_R = 1.3;
/** How far the first dot is turned from the top of the ring, in degrees clockwise, so the dots sit
    a little off the tower's centre lines. The app's choice, for the picture. */
const SOAK_TURN = 30;

/** Half the side of a tank tower's "T" mark, in arena units: the size of a player mark. */
const SOAK_MARK_HALF = 2.4;

/** How many players soak a tower: one dot per player, spaced evenly around its ring, turned a
    little from the top (SOAK_TURN). A dot is a player, in the players' highlight colour, as in
    the mechanic icons (icons.tsx, rule 2). A tower only tanks soak shows a tank's "T" mark, as
    the arena marks a tank, in place of each dot. On the ring, not in the middle, so a waymark or
    a player in the tower never covers it. */
function SoakMark({ r, soak, tank }: SoakMarkProps) {
  return (
    <g className="soak" aria-label={tank ? `Soaked by ${soak} tank${soak === 1 ? "" : "s"}` : `Soaked by ${soak}`}>
      {Array.from({ length: soak }, (_, i) => {
        const [x, y] = polar(SOAK_TURN + (360 * i) / soak, r, [0, 0]);
        return tank ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: the marks of a tower never change order.
          <g key={i} className="mk T">
            <rect
              x={round2(x - SOAK_MARK_HALF)}
              y={round2(y - SOAK_MARK_HALF)}
              width={2 * SOAK_MARK_HALF}
              height={2 * SOAK_MARK_HALF}
              rx=".9"
            />
            <text x={round2(x)} y={round2(y)}>
              T
            </text>
          </g>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: the dots of a tower never change order.
          <circle key={i} className="player" cx={round2(x)} cy={round2(y)} r={SOAK_DOT_R} />
        );
      })}
    </g>
  );
}

interface PushProps {
  from: Point;
  to: Point;
}

/** The half widths of a knockback's arrow, its shaft and its head, and the length of its head, in
    arena units. The app's choice, for the picture. */
const PUSH_SHAFT_HALF = 1.3;
const PUSH_HEAD_HALF = 3;
const PUSH_HEAD_LEN = 3.6;

/** Where a knockback pushes you: a wide, hollow arrow from `from` to `to`, like the push in the
    knockback icons (icons.tsx, rule 5). A thin arrow is a move you make; this one throws you. */
function Push({ from, to }: PushProps) {
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const across: Point = [-d[1], d[0]];
  const back = addVec(to, d, -PUSH_HEAD_LEN);
  const at = (p: Point, w: number): Point => addVec(p, across, w);
  const pts = [
    at(from, PUSH_SHAFT_HALF),
    at(back, PUSH_SHAFT_HALF),
    at(back, PUSH_HEAD_HALF),
    to,
    at(back, -PUSH_HEAD_HALF),
    at(back, -PUSH_SHAFT_HALF),
    at(from, -PUSH_SHAFT_HALF),
  ];
  return <polygon className="push" points={pts.map(pt).join(" ")} />;
}

/** A line stack's arrows, the app's choice for the picture: a pair every `spacing` units along the
    line, one from each edge pointing in at its middle line, as on the stack marker. Each runs from
    `from` to `to` of the half width out from the middle, with a head `head` units long. */
const LINE_STACK = { spacing: 15, from: 0.85, to: 0.3, head: 1.3 };

interface LineStackArrowsProps {
  from: Point;
  to: Point;
  /** The line's width, in arena units. */
  w: number;
}

/** The arrows of a line stack: pairs from both edges pointing in at its middle line. */
function LineStackArrows({ from, to, w }: LineStackArrowsProps) {
  const { spacing, head } = LINE_STACK;
  const d = unit([to[0] - from[0], to[1] - from[1]]);
  const across: Point = [-d[1], d[0]];
  const pairs = Math.floor(dist(from, to) / spacing);
  const arrows: ReactNode[] = [];
  for (let i = 0; i < pairs; i++) {
    const mid = addVec(from, d, spacing * (i + 0.5));
    for (const side of [1, -1]) {
      const start = addVec(mid, across, (side * LINE_STACK.from * w) / 2);
      const end = addVec(mid, across, (side * LINE_STACK.to * w) / 2);
      // The head: two short strokes back from the tip, one to each side of the arrow.
      const back = addVec(end, across, side * head);
      const left = addVec(back, d, head),
        right = addVec(back, d, -head);
      arrows.push(
        <g key={`${i},${side}`}>
          <line x1={round2(start[0])} y1={round2(start[1])} x2={round2(end[0])} y2={round2(end[1])} />
          <path d={`M${pt(left)}L${pt(end)}L${pt(right)}`} />
        </g>,
      );
    }
  }
  return <g className="stackarrows">{arrows}</g>;
}

/** True for one of the boss's weapons. */
export const isWeapon = (o: Overlay): boolean => o.t === "axe" || o.t === "sword" || o.t === "scythe";

/** True for the filled area of an attack. */
export const isHit = (o: Overlay): boolean =>
  o.t === "aoe" || o.t === "raidwide" || o.t === "donut" || o.t === "band" || o.t === "poly" || (o.t === "lane" && !o.soft);

/** Overlays with the attacks first, then the rest (safe rings, towers) on top, so an attack never
    covers them. */
export const hitsFirst = (os: readonly Overlay[]): Overlay[] => [...os.filter(isHit), ...os.filter((o) => !isHit(o))];

/** How far from the player a stack marker's arrows start and end, in arena units, along each
    diagonal. The player's mark is 4.8 across. The app's choice. */
const STACK_ARROW = { from: 7, to: 3.9 };
/** The four diagonals a stack marker's arrows come in along. */
const STACK_CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

interface StackMarkProps {
  x: number;
  y: number;
  /** How many times the stack hits, shown under the player. */
  n?: number;
}

/** A stack marker: four arrows from the corners pointing in at the player, as on the Stack icon. */
function StackMark({ x, y, n }: StackMarkProps) {
  const { from, to } = STACK_ARROW;
  return (
    <g className="stackmk" transform={`translate(${round2(x)} ${round2(y)})`} aria-label="Stack marker">
      <title>Stack marker</title>
      {STACK_CORNERS.map(([dx, dy]) => (
        <g key={`${dx},${dy}`}>
          <line x1={dx * from} y1={dy * from} x2={dx * to} y2={dy * to} />
          <path d={`M${dx * to} ${dy * (to + 1.6)}V${dy * to}H${dx * (to + 1.6)}`} />
        </g>
      ))}
      {n != null && <text y={from + 0.4}>{n}</text>}
    </g>
  );
}

/** A meteor marker's meteor: its middle, up and to the right of the player, its size and the
    length of its flame. The app's choice: it sits over the player's mark (4.8 units across),
    between a stack marker's arrows. */
const METEOR = { x: 3.4, y: -5.6, r: 1.8, flame: 5 };
/** The flame behind the meteor, as [along, across] pairs: `along` in flame lengths out behind
    the meteor's middle, `across` in meteor radii. Three tongues, the middle one longest. */
const FLAME = [
  [0, 1],
  [0.75, 1.25],
  [0.5, 0.4],
  [1, 0],
  [0.5, -0.4],
  [0.75, -1.25],
  [0, -1],
] as const;

interface MeteorMarkProps {
  x: number;
  y: number;
}

/** A meteor marker: a meteor over the player's head with its flame behind it, falling at them.
    A light rim keeps it clear on the sand and on the boss. */
function MeteorMark({ x, y }: MeteorMarkProps) {
  const { x: mx, y: my, r, flame } = METEOR;
  // The flame runs on away from the player, along the line from the player to the meteor.
  const len = Math.hypot(mx, my);
  const [ux, uy] = [mx / len, my / len];
  const points = FLAME.map(([along, across]) => {
    const [px, py] = [mx + ux * along * flame - uy * across * r, my + uy * along * flame + ux * across * r];
    return `${round2(px)},${round2(py)}`;
  }).join(" ");
  return (
    <g className="meteormk" transform={`translate(${round2(x)} ${round2(y)})`} aria-label="Meteor marker">
      <title>Meteor marker</title>
      <polygon className="flame" points={points} />
      <circle cx={mx} cy={my} r={r} />
    </g>
  );
}
