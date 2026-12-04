import "./arena.css";
import { Fragment, type MouseEvent, type ReactNode, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ArenaSizes } from "../../data/fights/types";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { useFightFrame } from "../../hooks/useFightFrame";
import { prefersLessMotion } from "../../lib/dom";
import { round2 } from "../../lib/geometry";
import { frameTransform, type SplitEase, type SplitFrame, SQUARE_FRAME, sameFrame } from "../../lib/splitFrame";
import type { Overlay, Point } from "../../types";
import { hitsFirst, isWeapon, Shape } from "./Shape";

/** The layers of an arena picture, from the bottom up. Every picture draws in this order, so a
    piece looks the same everywhere.
    ground: the attacks, then the other pieces on the floor (clipped to the arena).
    drops: puddles and other pieces that stay on the floor after a step (clipped to the arena).
    zones: where to stand, as the correct answer, a preview or a target (clipped to the arena).
    tethers: each tether, from its portal to its player. Not clipped: a portal stands outside the
    wall, and the whole cord shows, so you see which portal is yours.
    waymarks, then boss: the boss and his ring.
    weapons: the boss's weapons, over the waymarks they often land next to, and over the boss
    when he stands on one (his dot shows through the clear badge).
    pushes: knockback arrows, over the waymarks and the boss so the push is never hidden.
    party: the other players at their spots, under the labels, so a stack around you never hides
    the name of the spot.
    labels: name tags for weapons and zones, over the boss so they stay readable.
    effects: what the full fight adds over the arena (the flash, the countdown ring, a tank buster).
    marks: one-off player marks. me: your own click and your moving marker, on top of everything. */
export const LAYERS = [
  "ground",
  "drops",
  "zones",
  "tethers",
  "waymarks",
  "boss",
  "weapons",
  "pushes",
  "party",
  "labels",
  "effects",
  "marks",
  "me",
] as const;
// TS note: `typeof LAYERS[number]` is the union of the array's values: "ground" | "drops" | ...
export type Layer = (typeof LAYERS)[number];
const CLIPPED: ReadonlySet<Layer> = new Set<Layer>(["ground", "drops", "zones"]);

export interface Waymark {
  id: string;
  x: number;
  y: number;
  c: "red" | "yellow" | "blue" | "purple";
  /** Square (1 to 4) or round (A to D). */
  sq: boolean;
}

/** The waymarks of the fight, in arena units: the "Kindred Outside" preset (A to D 10 yalms from
    the middle; 1 to 4 at x 84 and 116, z 89 and 111 in the game), the set Hector's video uses so a
    Fire Breath marker can stand on the outer corner. */
export const WAYMARKS: readonly Waymark[] = [
  { id: "A", x: 50, y: 25, c: "red", sq: false },
  { id: "B", x: 75, y: 50, c: "yellow", sq: false },
  { id: "C", x: 50, y: 75, c: "blue", sq: false },
  { id: "D", x: 25, y: 50, c: "purple", sq: false },
  { id: "1", x: 10, y: 22.5, c: "red", sq: true },
  { id: "2", x: 90, y: 22.5, c: "yellow", sq: true },
  { id: "3", x: 90, y: 77.5, c: "blue", sq: true },
  { id: "4", x: 10, y: 77.5, c: "purple", sq: true },
];

function Waymarks() {
  return WAYMARKS.map((w) => (
    <g key={w.id} className={`wm wm-${w.c}`}>
      {w.sq ? <rect x={w.x - 3} y={w.y - 3} width="6" height="6" rx=".6" /> : <circle cx={w.x} cy={w.y} r="3.2" />}
      <text x={w.x} y={w.y + 0.2}>
        {w.id}
      </text>
    </g>
  ));
}

// TS note: NonNullable drops undefined from a type: the split sizes, when the arena has them.
type SplitSizes = NonNullable<ArenaSizes["split"]>;

interface FloorProps {
  /** The two platforms of a split arena, or undefined for one square. */
  split: SplitSizes | undefined;
  /** The id of the tile pattern. */
  tiles: string;
  /** A platform that is gone, drawn as void. */
  gone?: "west" | "east";
}

/** The floor: one square, or the two platforms of the Arena Split with the void between them. */
function Floor({ split, tiles, gone }: FloorProps) {
  const rects: (readonly [number, number])[] = split
    ? (["west", "east"] as const).filter((side) => side !== gone).map((side) => split.platformX[side])
    : [[0, 100]];
  const lost = split && gone ? split.platformX[gone] : undefined;
  return (
    <>
      {split && (
        <rect className="voidr" x={split.platformX.west[1]} y="0" width={split.platformX.east[0] - split.platformX.west[1]} height="100" />
      )}
      {lost && <rect className="voidr" x={lost[0]} y="0" width={lost[1] - lost[0]} height="100" />}
      {rects.map(([x0, x1]) => (
        <Fragment key={x0}>
          <rect className="floor" x={x0} y="0" width={x1 - x0} height="100" />
          <rect x={x0} y="0" width={x1 - x0} height="100" fill={`url(#${tiles})`} />
          <rect className="edge" x={x0} y="0" width={x1 - x0} height="100" />
        </Fragment>
      ))}
    </>
  );
}

/** The picture's viewBox, in arena units: the 100 by 100 floor, with room around it for the
    compass (6 above, 4 on the other sides). */
export const ARENA_VIEW = { x: -4, y: -6, width: 108, height: 110 } as const;
/** How far past a portal a split arena's picture reaches: a portal's thickness (2.2 units each
    way), with a little room. The app's choice. */
const PORTAL_ROOM = 3;
/** How far in from the picture's edge your spots must stay for a framed platform: a mark and
    its halo, with a little room. The app's choice. */
const MARK_ROOM = 5;

/** What a split arena's picture shows: one platform ("west" or "east"), framed at the square
    arena's size, or the whole split, drawn smaller to fit. */
export type SplitView = "west" | "east" | "whole";

/** How far the split arena reaches out from its center, each way: a platform, its portals and
    their room. */
const reachOf = ({ halfWidth, portalOut }: SplitSizes): number => halfWidth + portalOut + PORTAL_ROOM;

/** The west and east edges of what a framed platform's picture shows at the square arena's size,
    in arena units: from the platform's outer portals, across the gap and the boss, toward the
    other platform. Zoomed out, it shows more of the other side, never less. */
function framedX(split: SplitSizes, side: "west" | "east"): readonly [number, number] {
  const reach = reachOf(split);
  return side === "west" ? [50 - reach, 50 - reach + 100] : [50 + reach - 100, 50 + reach];
}

/** How far past the north or south wall the portals in `os` stand, in arena units: 0 when none
    does. A framed platform zooms out to show them (the portals of the side portal lines). */
export function pastEndsOf(os: readonly Overlay[]): number {
  return os.reduce((most, o) => (o.t === "portal" ? Math.max(most, -o.y, o.y - 100) : most), 0);
}

/** The scale of a framed platform: the square arena's size, or smaller so that portals
    `pastEnds` past the north or south wall fit the floor's height too. */
function framedScale(pastEnds: number): number {
  return pastEnds > 0 ? Math.min(1, round2(50 / (50 + pastEnds + PORTAL_ROOM))) : 1;
}

/** What a split arena's picture frames, given the spots that must stay in view (yours: where you
    stand, your last click, the spot shown): the platform they are on, when one framed platform
    holds them all, or else the whole split. No spots, the whole split. */
export function splitViewOf(keep: readonly Point[], split: SplitSizes | undefined): SplitView {
  if (!split || keep.length === 0) return "whole";
  const fits = (side: "west" | "east"): boolean => {
    const [x0, x1] = framedX(split, side);
    return keep.every(([x]) => x >= x0 + MARK_ROOM && x <= x1 - MARK_ROOM);
  };
  const west = fits("west");
  const east = fits("east");
  // Near the boss both framings hold the spots: the side they lean to wins.
  if (west && east) return keep.reduce((sum, [x]) => sum + x, 0) / keep.length <= 50 ? "west" : "east";
  return west ? "west" : east ? "east" : "whole";
}

/** How the split arena is framed. Everything shown fits the square floor's 0 to 100, as the
    picture is clipped there: what sits beside the floor (Practice's panel and list, Pressure's
    casts) lines up with that square, and covers the picture's room outside it. The whole split
    is wider than the square arena (its platforms reach past 0 and 100, and its portals further),
    so it is drawn smaller about the arena's center. A framed platform keeps the square arena's
    size and slides sideways, so its outer portals' room meets the floor's outer edge; with
    portals past its north or south wall (`pastEnds`), it is drawn smaller about the arena's
    middle row too, so they fit. Either way every piece is drawn at one scale, so each size stays
    true to the others. */
export function splitFrameOf(split: SplitSizes, view: SplitView, pastEnds: number): SplitFrame {
  const reach = reachOf(split);
  if (view === "whole") {
    const s = round2(50 / reach);
    const t = round2(50 * (1 - s));
    return { x: t, y: t, s };
  }
  const s = framedScale(pastEnds);
  // The outer edge (50 - reach for the west, 50 + reach for the east) lands on 0 or on 100.
  const x = round2(view === "west" ? s * (reach - 50) : 100 - s * (50 + reach));
  const y = round2(50 * (1 - s));
  return { x, y, s };
}

/** Draw `frame` on the floor's group, and clip its wrapper to the floor's width (`clip`, the
    clip's address) while the picture is moved, so nothing it slides draws under what sits beside
    the floor. A frame-loop write: it changes only what changed. */
function drawFrame(world: SVGGElement, wrap: SVGGElement, frame: SplitFrame, clip: string): void {
  const square = sameFrame(frame, SQUARE_FRAME);
  const transform = square ? "" : frameTransform(frame);
  if (world.style.transform !== transform) world.style.transform = transform;
  if (square) wrap.removeAttribute("clip-path");
  else if (wrap.getAttribute("clip-path") !== clip) wrap.setAttribute("clip-path", clip);
}
/** The picture's width over its height. */
export const ARENA_ASPECT = ARENA_VIEW.width / ARENA_VIEW.height;

export interface ArenaProps {
  /** What the picture shows, for screen readers. */
  label: string;
  /** What to draw in each layer. */
  layers: Partial<Record<Layer, ReactNode>>;
  /** The Arena Split: two platforms with the void between them. */
  split?: boolean;
  /** With `split`: one platform framed at the square arena's size, or the whole split drawn
      smaller to fit (the default). See splitViewOf. */
  view?: SplitView;
  /** With a framed platform: how far past the north or south wall its portals stand, so the
      picture zooms out to show them. See pastEndsOf. */
  pastEnds?: number;
  /** With `split`: the platform that is gone, drawn as void. */
  gone?: "west" | "east";
  /** On the fight clock: moves the picture to a new framing over the clock, kept by the fight
      screen across arenas. Left out, the picture slides there with a CSS transition. */
  ease?: SplitEase;
  className?: string;
  /** Called with the spot you click, in arena units (0 to 100 on each side; on a split arena,
      past 0 and 100 on the platforms). */
  onPointClick?: (p: Point) => void;
}

/** An arena picture: the floor, the compass, the waymarks, then one group per layer in LAYERS order.
    The arena is 100 by 100 units, with a little room around it for the compass. */
export function Arena({ label, layers, split = false, view = "whole", pastEnds = 0, gone, ease, className, onPointClick }: ArenaProps) {
  // Each picture gets its own ids, so two pictures on one page never share a clip or a pattern.
  const id = useId();
  const clip = `${id}-clip`;
  const frame = `${id}-frame`;
  const tiles = `${id}-tiles`;
  // The group that holds the floor and the pieces: a click is read in its units.
  const world = useRef<SVGGElement>(null);
  // The group around it, which clips a moved picture to the floor's width.
  const wrap = useRef<SVGGElement>(null);
  /** The split's sizes, when the picture is split and the fight's arena can split. */
  const sizes = useArenaSizes();
  const platforms = split ? sizes.split : undefined;
  const target = platforms ? splitFrameOf(platforms, view, pastEnds) : SQUARE_FRAME;
  // On the fight clock the frame loop moves the picture (drawFrame). React draws only the frame
  // the picture starts at, which never changes, so it never undoes the frame loop's writes.
  const [start] = useState(() => ease?.shown ?? target);
  useFightFrame((s) => {
    if (!ease || !world.current || !wrap.current) return;
    drawFrame(world.current, wrap.current, ease.at(target, s.t, prefersLessMotion()), `url(#${frame})`);
  });
  const drawn = ease ? start : target;
  const moved = !sameFrame(drawn, SQUARE_FRAME);
  const all: Partial<Record<Layer, ReactNode>> = { ...layers, waymarks: <Waymarks /> };
  return (
    // Choosing a spot on the arena is a pointing task with no keyboard form; the page's buttons
    // (Show me, Next step, Again) all work from the keyboard.
    // biome-ignore lint/a11y/useKeyWithClickEvents: a click picks a spot on a map, which keys cannot.
    <svg
      className={cn("arena", className)}
      aria-label={label}
      viewBox={`${ARENA_VIEW.x} ${ARENA_VIEW.y} ${ARENA_VIEW.width} ${ARENA_VIEW.height}`}
      role="img"
      onClick={onPointClick && ((e) => onPointClick(toArena(e, world.current)))}
    >
      <defs>
        <clipPath id={clip}>
          {platforms ? (
            // The floor of a split arena: from the west platform's outer edge to the east one's.
            <rect x={50 - platforms.halfWidth} y="0" width={platforms.halfWidth * 2} height="100" />
          ) : (
            <rect x="0" y="0" width="100" height="100" />
          )}
        </clipPath>
        {(platforms || ease) && (
          // What a moved picture shows: the square floor's width, the picture's whole height.
          <clipPath id={frame}>
            <rect x="0" y={ARENA_VIEW.y} width="100" height={ARENA_VIEW.height} />
          </clipPath>
        )}
        <pattern id={tiles} width="12.5" height="12.5" patternUnits="userSpaceOnUse">
          <path className="tileline" d="M12.5 0H0V12.5" />
        </pattern>
      </defs>
      <text className="compass" x="50" y="-2.2">
        N
      </text>
      {/* The floor's group sits in this wrapper whether the arena is split or not, so React keeps
          it when the arena splits and the picture slides there instead of jumping. A moved
          picture is clipped to the floor's width outside its transform, so nothing it slides or
          scales draws under what sits beside the floor. */}
      <g ref={wrap} clipPath={moved ? `url(#${frame})` : undefined}>
        <g
          ref={world}
          // Off the fight clock the picture slides to a new framing (a CSS transition), unless
          // the player asks for less motion. A click is read through the transform as it is drawn.
          className={!ease && moved ? "motion-safe:transition-transform motion-safe:duration-500" : undefined}
          style={moved ? { transform: frameTransform(drawn) } : undefined}
        >
          <Floor split={platforms} tiles={tiles} gone={gone} />
          {LAYERS.map((l) => (
            <g key={l} data-layer={l} clipPath={CLIPPED.has(l) ? `url(#${clip})` : undefined}>
              {all[l]}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

/** The spot of a click on the picture, in arena units. The screen matrix of the group that holds
    the floor turns page pixels into its units, whatever size the picture has on screen and
    however the split arena is scaled. */
function toArena(e: MouseEvent<SVGSVGElement>, world: SVGGElement | null): Point {
  const ctm = (world ?? e.currentTarget).getScreenCTM();
  if (!ctm) return [Number.NaN, Number.NaN];
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
  return [q.x, q.y];
}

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

/** Overlays sorted into their layers: name tags, order numbers and portals are labels, tethers are tethers,
    knockback arrows are pushes, role marks are marks, the boss's weapons are weapons, and the rest
    is ground, with the attacks under the other pieces. Portals, tethers and knockback arrows stay
    out of the ground, which is clipped to the floor: a tether portal stands outside the wall, and
    a knockback arrow must show over the waymarks (owner's choice). */
export function pieceLayers(
  os: readonly Overlay[],
): Pick<Record<Layer, ReactNode>, "ground" | "tethers" | "weapons" | "pushes" | "labels" | "marks"> {
  const draw = (list: readonly Overlay[]): ReactNode =>
    // biome-ignore lint/suspicious/noArrayIndexKey: a picture's pieces never change order.
    list.map((o, i) => <Shape key={i} overlay={o} />);
  return {
    ground: draw(
      hitsFirst(
        os.filter(
          (o) =>
            o.t !== "tag" &&
            o.t !== "order" &&
            o.t !== "mark" &&
            o.t !== "stackMark" &&
            o.t !== "meteorMark" &&
            o.t !== "portal" &&
            o.t !== "tether" &&
            o.t !== "knockback" &&
            !isWeapon(o),
        ),
      ),
    ),
    tethers: draw(os.filter((o) => o.t === "tether")),
    weapons: draw(os.filter(isWeapon)),
    pushes: draw(os.filter((o) => o.t === "knockback")),
    labels: draw(os.filter((o) => o.t === "tag" || o.t === "order" || o.t === "portal")),
    marks: draw(os.filter((o) => o.t === "mark" || o.t === "stackMark" || o.t === "meteorMark")),
  };
}
