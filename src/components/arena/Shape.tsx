import { useId } from "react";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { UNKNOWN_R } from "../../lib/attacks";
import {
  BURNING_CRACKS,
  BURST_FLASH,
  BURST_STREAKS,
  BURSTING_ROCK,
  CRACKED_ROCK,
  MARK_HALF,
  ROCK_OUTLINE,
  SAFE_INSET,
  TARGET_R,
  tagBox,
} from "../../lib/drawSizes";
import { round2 } from "../../lib/geometry";
import { markJobType, partyOf } from "../../lib/party";
import type { Overlay, Point } from "../../types";
import { Aim } from "./marks/Aim";
import { LineStackArrows } from "./marks/LineStackArrows";
import { MeteorMark } from "./marks/MeteorMark";
import { OrderMark } from "./marks/OrderMark";
import { Push } from "./marks/Push";
import { SoakMark } from "./marks/SoakMark";
import { StackMark } from "./marks/StackMark";
import { Turn } from "./marks/Turn";
import { pt } from "./svg";
import { Tether } from "./Tether";
import { Weapon } from "./Weapon";

/** A circle as a path, so two of them make a donut with fill-rule evenodd. */
function circlePath(cx: number, cy: number, r: number): string {
  return `M${round2(cx - r)},${round2(cy)} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0`;
}

interface RaidwideProps {
  /** Ground the attack does not reach, such as the shadow behind a rock. */
  cover?: readonly Point[];
}

/** A raidwide: the whole floor in the attack's tint, with a glow inside its edge. Both leave out
    the ground it does not reach (`cover`), so a player hidden there is off the tint and the glow. */
function Raidwide({ cover }: RaidwideProps) {
  const clip = useId();
  if (!cover) {
    return (
      <g className="raidwide">
        <rect className="tint" x="-60" y="0" width="220" height="100" />
        <rect className="glow" x="0" y="0" width="100" height="100" />
      </g>
    );
  }
  const d = `M-60,0 H160 V100 H-60 Z M${cover.map(pt).join(" L")} Z`;
  return (
    <g className="raidwide">
      <clipPath id={clip}>
        <path clipRule="evenodd" d={d} />
      </clipPath>
      <path className="tint" fillRule="evenodd" d={d} />
      <rect className="glow" x="0" y="0" width="100" height="100" clipPath={`url(#${clip})`} />
    </g>
  );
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
      return <Raidwide cover={o.cover} />;
    case "donut":
      return <path className="aoe" fillRule="evenodd" d={`${circlePath(o.x, o.y, o.r2)} ${circlePath(o.x, o.y, o.r1)}`} />;
    case "lineaoe":
      return <line className="lineaoe" x1={round2(o.x)} y1={round2(o.y)} x2={round2(o.x2)} y2={round2(o.y2)} strokeWidth={o.w || 1.3} />;
    case "tornado":
      if (sizes.tornado === undefined) return null;
      return (
        <g className="tornado" transform={`translate(${round2(o.x)} ${round2(o.y)})`}>
          <circle r={sizes.tornado} />
          <path d="M-3.4,-2.6 h6.8 M-2.7,-0.9 h5.4 M-2,0.8 h4 M-1.3,2.5 h2.6" />
        </g>
      );
    case "rock": {
      const rock = sizes.rockR;
      if (o.state === "gone" || rock === undefined) return null;
      /* Drawn at the size it blocks (the fight's rock radius), so a player in its shadow looks it.
         A cracked rock is the same rock, split by jagged cracks into four pieces. A burning rock is
         whole, with glowing cracks across it. */
      const at = (p: Point): string => pt([o.x + p[0] * rock, o.y + p[1] * rock]);
      if (o.state === "burning")
        return (
          <g className="rock burning">
            <polygon points={ROCK_OUTLINE.map(at).join(" ")} />
            {BURNING_CRACKS.map((line) => (
              <polyline key={at(line[line.length - 1])} points={line.map(at).join(" ")} />
            ))}
          </g>
        );
      return o.state === "broken" ? (
        <g className="rock broken">
          {CRACKED_ROCK.map((piece) => (
            <polygon key={at(piece[0]) + at(piece[3])} points={piece.map(at).join(" ")} />
          ))}
        </g>
      ) : (
        <polygon className="rock" points={ROCK_OUTLINE.map(at).join(" ")} />
      );
    }
    case "burst": {
      // A burning rock in the act of exploding: the flash, its four pieces pushed apart, and
      // motion lines past them as they fly out.
      const rock = sizes.rockR;
      if (rock === undefined) return null;
      const at = (p: Point): string => pt([o.x + p[0] * rock, o.y + p[1] * rock]);
      return (
        <g className="burst">
          <circle className="flash" cx={round2(o.x)} cy={round2(o.y)} r={round2(BURST_FLASH * rock)} />
          {BURSTING_ROCK.map((piece) => (
            <polygon key={at(piece[0]) + at(piece[3])} points={piece.map(at).join(" ")} />
          ))}
          {BURST_STREAKS.map(([from, to]) => (
            <polyline key={at(from)} points={`${at(from)} ${at(to)}`} />
          ))}
        </g>
      );
    }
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
      return <circle className="target" cx={round2(o.x)} cy={round2(o.y)} r={TARGET_R} />;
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
            {o.text}
          </text>
        </g>
      );
    }
    case "order":
      return <OrderMark x={o.x} y={o.y} n={o.n} />;
    case "mark":
      return (
        <g className={`mk ${markJobType(partyOf(o.label).jobType)}`}>
          <rect x={round2(o.x - MARK_HALF)} y={round2(o.y - MARK_HALF)} width={MARK_HALF * 2} height={MARK_HALF * 2} rx=".9" />
          <text x={round2(o.x)} y={round2(o.y)}>
            {o.label}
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
