import "./arena.css";
import { Fragment, type MouseEvent, type ReactNode, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { useFightFrame } from "../../hooks/useFightFrame";
import { ARENA_VIEW, WAYMARKS } from "../../lib/arenaView";
import { prefersLessMotion } from "../../lib/dom";
import { LAYERS, type Layer } from "../../lib/layers";
import {
  framingTransform,
  type SplitEase,
  type SplitFraming,
  type SplitSizes,
  type SplitView,
  SQUARE_FRAMING,
  sameFraming,
  splitFramingOf,
} from "../../lib/splitFraming";
import type { PlatformSide, Point } from "../../types";

const CLIPPED: ReadonlySet<Layer> = new Set<Layer>(["ground", "drops", "zones"]);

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

interface FloorProps {
  /** The two platforms of a split arena, or undefined for one square. */
  split: SplitSizes | undefined;
  /** The id of the tile pattern. */
  tiles: string;
  /** A platform that is gone, drawn as void. */
  gone?: PlatformSide;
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

/** Draw `frame` on the floor's group, and clip its wrapper to the floor's width (`clip`, the
    clip's address) while the picture is moved, so nothing it slides draws under what sits beside
    the floor. A frame-loop write: it changes only what changed. */
function drawFrame(world: SVGGElement, wrap: SVGGElement, frame: SplitFraming, clip: string): void {
  const square = sameFraming(frame, SQUARE_FRAMING);
  const transform = square ? "" : framingTransform(frame);
  if (world.style.transform !== transform) world.style.transform = transform;
  if (square) wrap.removeAttribute("clip-path");
  else if (wrap.getAttribute("clip-path") !== clip) wrap.setAttribute("clip-path", clip);
}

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
  gone?: PlatformSide;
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
  const target = platforms ? splitFramingOf(platforms, view, pastEnds) : SQUARE_FRAMING;
  // On the fight clock the frame loop moves the picture (drawFrame). React draws only the frame
  // the picture starts at, which never changes, so it never undoes the frame loop's writes.
  const [start] = useState(() => ease?.shown ?? target);
  useFightFrame((s) => {
    if (!ease || !world.current || !wrap.current) return;
    drawFrame(world.current, wrap.current, ease.at(target, s.time, prefersLessMotion()), `url(#${frame})`);
  });
  const drawn = ease ? start : target;
  const moved = !sameFraming(drawn, SQUARE_FRAMING);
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
          style={moved ? { transform: framingTransform(drawn) } : undefined}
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
