import { type Ref, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { useFight } from "../../hooks/useFight";
import { useFightFrame } from "../../hooks/useFightFrame";
import { setAttr, setFaded, setShown } from "../../lib/dom";
import { YOU_HALF } from "../../lib/drawSizes";
import { coversFacing, type FacingBoss, facingAsked } from "../../lib/facing";
import type { FightView } from "../../lib/fight";
import { partyRoutesOf, playerAt, promptOf, takeTethersShown, tethersResolved, youAt } from "../../lib/fight";
import { CENTER, dist, rotTakeTether, takeTetherEnd } from "../../lib/geometry";
import { ROLE_NAMES } from "../../lib/party";
import {
  portalEdgeOf,
  portalHalf,
  SplitEase,
  type SplitView,
  SQUARE_FRAMING,
  sameFraming,
  shownX,
  splitViewOf,
} from "../../lib/splitFraming";
import { spreadMarks } from "../../lib/spreadMarks";
import type { Hit, Marker, Overlay, Point, Role, Scene, TakeTether, TankSpots } from "../../types";
import { HeadMarker } from "../arena/HeadMarker";
import { LiveArena } from "../arena/LiveArena";
import { PortalEdge } from "../arena/PortalEdge";
import { Shape } from "../arena/Shape";
import { TakenTether } from "../arena/TakenTether";
import { Tether } from "../arena/Tether";
import { YouMark } from "../arena/YouMark";

/** A hit to show over the arena: `n` counts the hits, so each one draws (and animates) anew. */
export interface ShownHit {
  n: number;
  hit: Hit;
  /** Where the boss stood, for a tank buster. */
  at: Point;
  /** Where the tanks stood, for a tank buster. */
  tanks: TankSpots;
}

export interface FightArenaProps {
  view: FightView;
  you: Role;
  /** The run: label the last correct answer "Correct spot". */
  correctLabel: boolean;
  /** The run: a click picks your spot. On the player, a click pauses it. */
  pickSpot: boolean;
  /** The last hit, for its flash or tank buster. */
  hit: ShownHit | null;
  /** A new number draws the arena anew, so a mechanic's spawns play again. */
  replay: number;
  onPointClick: (p: Point) => void;
  className?: string;
}

/** The arena of the full fight: the mechanic on the clock, with the flash of each hit, the
    countdown ring around the boss and your moving marker. */
export function FightArena({ view, you: role, correctLabel, pickSpot, hit, replay, onPointClick, className }: FightArenaProps) {
  const segIndex = view.si;
  const bossSpot: Point = view.boss ? [view.boss.x, view.boss.y] : CENTER;
  const tether = view.scene.tethers?.you;
  // The tethers a player takes: each frame shows them only while they are up (takeTethersShown).
  const taken = view.scene.tethers?.take?.lines.map((t) => rotTakeTether(t, view.quarterTurns));
  // Your head marker (stack, spread or meteor) rides on your moving marker while its step is asked.
  const head = view.scene.headMark;
  const myMarker = head?.you && view.results.length === (head.stepIndex ?? 0) ? head : undefined;
  // A bait circle rides on your moving marker while its step is asked.
  const bait = view.scene.steps[view.results.length]?.bait;
  // While a step asks about the boss's facing, the marks over the arrow on his ring fade.
  const facing = facingAsked(view.scene.steps[view.results.length], view.boss);
  // The other players' markers while their step is asked: on the one who has it and those it
  // `also` names, or on everyone.
  const headAsked = head && view.results.length === (head.stepIndex ?? 0) ? head : undefined;
  const marked = headAsked
    ? {
        on: headAsked.all ? null : [...(headAsked.you ? [] : [headAsked.on.label]), ...(headAsked.also ?? [])],
        marker: headAsked.marker,
        n: headAsked.n,
      }
    : undefined;
  // During the split the arena frames the platform your marker is on, and where it runs to.
  const split = useArenaSizes().split;
  const [splitView, setSplitView] = useState<SplitView>("whole");
  // One ease for the whole fight: a new mechanic draws a new arena, and the picture keeps
  // moving from where the last one was.
  const [ease] = useState(() => new SplitEase());
  useFightFrame((s) => {
    const { at, target } = youAt(s);
    const next = splitViewOf(target ? [at, target.spot] : [at], split);
    // A state setter draws again only when the value changes: when the marker crosses the gap.
    setSplitView(next);
  });
  return (
    <LiveArena
      // A new mechanic draws a new arena, so its weapons spawn in again.
      key={`${segIndex >= 0 ? segIndex : view.scene.platforms ? "split" : "idle"}-${replay}`}
      scene={view.scene}
      quarterTurns={view.quarterTurns}
      results={view.results}
      showLast={view.showLast}
      hint={false}
      onPointClick={onPointClick}
      className={cn("cursor-pointer", className)}
      clock={{
        boss: view.boss,
        spawned: view.spawned,
        wentOff: (i) => view.wentOff[i] ?? false,
        correctLabel,
        pickSpot,
        target: view.target,
        splitView,
        ease,
        floor: <FloorAttacks at={bossSpot} />,
        effects: (
          <>
            {hit && <HitEffect key={hit.n} hit={hit.hit} at={hit.at} tanks={hit.tanks} split={view.scene.platforms !== undefined} />}
            <CountdownRing at={bossSpot} />
          </>
        ),
        runner: (
          <Runner
            you={role}
            portal={tether && view.results.length >= (tether.fromStep ?? 0) ? tether.portal : undefined}
            fixed={tether?.fixed}
            head={myMarker}
            bait={bait}
            facing={facing}
            ease={ease}
          />
        ),
        // A mechanic that does not draw the party yet leaves them off the arena.
        party: (segIndex < 0 || view.scene.party) && (
          <PartyRunners you={role} marker={marked} tethers={view.scene.tethers?.party} takes={taken} facing={facing} />
        ),
      }}
    />
  );
}

interface PartyRunnersProps {
  /** Your role: every other role gets a runner. */
  you: Role;
  /** A head marker on other players while its step is asked: `on` are the players who have it,
      or null when every player has one. */
  marker?: { on: readonly string[] | null; marker?: Marker; n?: number };
  /** The other players' tethers: each tethered player's portal. */
  tethers?: Partial<Record<Role, Point>>;
  /** The tethers a player takes, you or another: while they show (takeTethersShown), each runs to
      its player once they stand on its line, else to its rock. */
  takes?: readonly TakeTether[];
  /** The boss, while a step asks about his facing: a mark over the arrow on his ring fades. */
  facing: FacingBoss | null;
}

/** The other players. Each runs their own route: on the player, to their correct spots with the
    clock; in the run, to each spot only once you have answered its step. A tethered player's
    tether follows them, and so does a tether one of them, or you, took. */
function PartyRunners({ you: role, marker, tethers, takes, facing }: PartyRunnersProps) {
  const ring = useArenaSizes().hitbox;
  const others = ROLE_NAMES.filter((who) => who !== role);
  const marks = useRef(new Map<Role, SVGGElement>());
  const tetherEls = useRef(new Map<Role, SVGGElement>());
  const takenTetherEls = useRef(new Map<Role, SVGGElement>());
  const stretch = useArenaSizes().split?.tetherStretch ?? Number.POSITIVE_INFINITY;
  useFightFrame((s) => {
    // Built again only when they can change (partyRoutesOf keeps them).
    const routes = partyRoutesOf(s);
    const resolved = tethersResolved(s);
    const takesShown = takeTethersShown(s);
    const where = new Map<Role, Point>([[role, youAt(s).at]]);
    for (const who of others) where.set(who, playerAt(s, who, routes));
    // The marks are drawn a little apart where players stand on top of each other; yours stays put.
    const players = [...where];
    const spread = spreadMarks(players.map(([who, at]) => ({ who, at, fixed: who === role })));
    const drawnAt = new Map(players.map(([who], i) => [who, spread[i]]));
    for (const [who, at] of players) {
      const drawn = drawnAt.get(who) ?? at;
      if (who === role) continue;
      const mark = marks.current.get(who);
      if (mark) {
        setAttr(mark, "transform", `translate(${drawn[0].toFixed(2)} ${drawn[1].toFixed(2)})`);
        setFaded(mark, facing !== null && coversFacing(drawn, facing, ring));
      }
      // A tether runs to the player's mark, but stretches by where they stand.
      const tetherEl = tetherEls.current.get(who);
      const portal = tethers?.[who];
      if (tetherEl && portal) moveTether(tetherEl, portal, at, stretch, false, resolved, drawn);
    }
    for (const t of takes ?? []) {
      const el = takenTetherEls.current.get(t.by);
      if (!el) continue;
      setShown(el, takesShown);
      const at = where.get(t.by),
        end = takeTetherEnd(t, at);
      // Taken, it runs to the player's mark.
      const [x, y] = (end === at ? (drawnAt.get(t.by) ?? end) : end).map((v) => v.toFixed(2));
      for (const line of el.lastElementChild?.querySelectorAll("line") ?? []) {
        setAttr(line, "x2", x);
        setAttr(line, "y2", y);
      }
    }
  });
  return (
    <g className="party">
      {/* The tethers go under every player's mark. */}
      {takes?.map((t) => (
        <TakenTether
          key={`take-${t.by}`}
          tether={t}
          to={t.rock}
          other={t.by !== role}
          ref={(el) => {
            if (el) takenTetherEls.current.set(t.by, el);
            return () => {
              takenTetherEls.current.delete(t.by);
            };
          }}
        />
      ))}
      {others.flatMap((who) => {
        const portal = tethers?.[who];
        if (!portal) return [];
        return [
          <ClockTether
            key={`tether-${who}`}
            portal={portal}
            other
            ref={(el) => {
              if (el) tetherEls.current.set(who, el);
              return () => {
                tetherEls.current.delete(who);
              };
            }}
          />,
        ];
      })}
      {others.map((who) => (
        <g
          key={who}
          // A ref callback per player (react.dev: "manage a list of refs"); its cleanup forgets them.
          ref={(el) => {
            if (el) marks.current.set(who, el);
            return () => {
              marks.current.delete(who);
            };
          }}
        >
          <Shape overlay={{ t: "mark", x: 0, y: 0, label: who }} />
          {marker && (marker.on === null || marker.on.includes(who)) && <HeadMarker marker={marker.marker} x={0} y={0} n={marker.n} />}
        </g>
      ))}
    </g>
  );
}

interface HitEffectProps {
  hit: Hit;
  at: Point;
  tanks: TankSpots;
  /** The Arena Split: the flash covers both platforms, which reach past 0 and 100. */
  split: boolean;
}

/** Damage going out: a flash over the floor in the category's colour, or for a tank buster, the
    hit on the tanks where they stand. Its CSS animation fades it out. */
function HitEffect({ hit, at, tanks, split }: HitEffectProps) {
  const { busterPieces } = useFight().fullFight;
  const halfWidth = useArenaSizes().split?.halfWidth;
  const clip = useId();
  // The floor: one square, or both platforms of the Arena Split.
  const [x, width] = split && halfWidth ? [50 - halfWidth, halfWidth * 2] : [0, 100];
  if (hit.kind === "tank") {
    const pieces = busterPieces(hit.name, at, tanks);
    // A buster its mechanic draws itself (Raw Steel) has no pieces here.
    if (pieces.length === 0) return null;
    // A buster's line (Great Wall of Fire) reaches past the wall, so it is clipped to the floor.
    return (
      <g className="buster">
        <clipPath id={clip}>
          <rect x={x} y="0" width={width} height="100" />
        </clipPath>
        <g clipPath={`url(#${clip})`}>
          {pieces.map((o, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a buster's pieces never change order.
            <Shape key={i} overlay={o} />
          ))}
        </g>
      </g>
    );
  }
  if (hit.kind === "aoe") return null;
  if (hit.area) return <circle className={cn("hitfx", hit.kind, hit.cat)} cx={hit.area.c[0]} cy={hit.area.c[1]} r={hit.area.r} />;
  return <rect className={cn("hitfx", hit.kind, hit.cat)} x={x} y="0" width={width} height="100" />;
}

interface FloorAttacksProps {
  /** The middle of the boss. */
  at: Point;
}

/** The attacks on the floor that no mechanic draws, such as a fire trail while it casts. They
    come and go with the fight clock. */
function FloorAttacks({ at }: FloorAttacksProps) {
  const { floorAttacks } = useFight().fullFight;
  const [shown, setShown] = useState<{ key: string; overlays: Overlay[] }>({ key: "[]", overlays: [] });
  useFightFrame((s) => {
    const overlays = floorAttacks(s.t, at);
    const key = JSON.stringify(overlays);
    // A state setter draws again only when the value changes, so this draws only when one comes or goes.
    setShown((was) => (was.key === key ? was : { key, overlays }));
  });
  return (
    <g className="pointer-events-none">
      {shown.overlays.map((o, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the attacks at one time never change order.
        <Shape key={i} overlay={o} />
      ))}
    </g>
  );
}

interface CountdownRingProps {
  /** The middle of the boss. */
  at: Point;
}

/** The ring around the boss: it empties as your hit comes closer, and turns red at the end. */
function CountdownRing({ at }: CountdownRingProps) {
  const ring = useRef<SVGCircleElement>(null);
  useFightFrame((s) => {
    const el = ring.current;
    if (!el) return;
    const r = promptOf(s).ring;
    setShown(el, r != null);
    if (r) {
      setAttr(el, "stroke-dashoffset", (100 * r.empty).toFixed(1));
      const stroke = r.urgent ? "var(--arena-miss)" : "";
      if (el.style.stroke !== stroke) el.style.stroke = stroke;
    }
  });
  // It starts at the top, so it turns -90 degrees round its middle.
  return (
    <circle
      ref={ring}
      className="tring"
      cx={at[0]}
      cy={at[1]}
      r="16"
      pathLength={100}
      strokeDasharray="100"
      transform={`rotate(-90 ${at[0]} ${at[1]})`}
      style={{ display: "none" }}
    />
  );
}

interface RunnerProps {
  you: Role;
  /** Your tether's portal, when you have a tether: the tether runs from it to your marker. */
  portal?: Point;
  /** The tether is never shown as stretched. */
  fixed?: boolean;
  /** Your head marker (a stack, spread or meteor marker), when you have one. */
  // TS note: Pick<T, "a" | "b"> is T with only those fields, here the marker and its hits.
  head?: Pick<NonNullable<Scene["headMark"]>, "marker" | "n">;
  /** The radius of the attack you bait, drawn as a circle around you. */
  bait?: number;
  /** The boss, while a step asks about his facing: your marker fades when it covers the arrow on
      his ring. */
  facing: FacingBoss | null;
  /** The arena's frame on the clock: with your portal off the picture, a mark shows where your
      tether leaves it. */
  ease: SplitEase;
}

/** Your marker: it runs the correct spots on the player, and to your clicks in the run. It waits on
    each spot until the hit lands, then runs to the next one. While it has to get there, a dotted
    line goes to the spot, and a ring marks it. With a tether, the tether follows it. */
function Runner({ you: role, portal, fixed = false, head, bait, facing, ease }: RunnerProps) {
  const ring = useArenaSizes().hitbox;
  const me = useRef<SVGGElement>(null);
  const path = useRef<SVGLineElement>(null);
  const next = useRef<SVGCircleElement>(null);
  const tetherEl = useRef<SVGGElement>(null);
  const edgeEl = useRef<SVGGElement>(null);
  /** How long a tether is before it counts as stretched. */
  const stretch = useArenaSizes().split?.tetherStretch ?? Number.POSITIVE_INFINITY;
  useFightFrame((s) => {
    const { at, target } = youAt(s);
    const to = target?.spot;
    const x = at[0].toFixed(2),
      y = at[1].toFixed(2);
    if (me.current) {
      setAttr(me.current, "transform", `translate(${x} ${y})`);
      setFaded(me.current, facing !== null && coversFacing(at, facing, ring, YOU_HALF));
    }
    if (portal && tetherEl.current) moveTether(tetherEl.current, portal, at, stretch, fixed, tethersResolved(s));
    if (portal && edgeEl.current) {
      // The frame the arena shows now, as it eases: a moved picture shows only part of the split.
      const frame = ease.shown;
      const moved = frame && !sameFraming(frame, SQUARE_FRAMING);
      const edge = moved && !tethersResolved(s) ? portalEdgeOf(portal, at, shownX(frame)) : null;
      setShown(edgeEl.current, edge !== null);
      if (edge) setAttr(edgeEl.current, "transform", `translate(${edge.at[0]} ${edge.at[1]})`);
    }
    const away = to != null && Math.hypot(to[0] - at[0], to[1] - at[1]) > 0.5;
    if (path.current) {
      setShown(path.current, away);
      if (to) {
        setAttr(path.current, "x1", x);
        setAttr(path.current, "y1", y);
        setAttr(path.current, "x2", to[0].toFixed(2));
        setAttr(path.current, "y2", to[1].toFixed(2));
      }
    }
    if (next.current) {
      setShown(next.current, to != null);
      if (to) {
        setAttr(next.current, "cx", to[0].toFixed(2));
        setAttr(next.current, "cy", to[1].toFixed(2));
      }
    }
  });
  return (
    <g className="runner">
      {portal && <ClockTether ref={tetherEl} portal={portal} fixed={fixed} />}
      {portal && <PortalEdge ref={edgeEl} at={null} half={portalHalf(portal)} />}
      <line ref={path} className="runpath" style={{ display: "none" }} />
      <circle ref={next} className="runnext" r="2.6" style={{ display: "none" }} />
      <g ref={me}>
        {bait != null && <circle className="bait" r={bait} />}
        <YouMark you={role} x={0} y={0} />
        {head && <HeadMarker marker={head.marker} x={0} y={0} n={head.n} />}
      </g>
    </g>
  );
}

interface ClockTetherProps {
  portal: Point;
  /** The tether is never shown as stretched. */
  fixed?: boolean;
  /** Another player's tether: thinner and lighter. */
  other?: boolean;
  /** The group moveTether moves on each frame. */
  ref?: Ref<SVGGElement>;
}

/** A tether on the fight clock, drawn twice, red and stretched: each frame shows the one that fits
    its length (moveTether). */
function ClockTether({ portal, fixed = false, other = false, ref }: ClockTetherProps) {
  return (
    <g ref={ref}>
      <g>
        <Tether portal={portal} to={portal} stretched={false} fixed={fixed} other={other} />
      </g>
      <g style={{ display: "none" }}>
        <Tether portal={portal} to={portal} stretched other={other} />
      </g>
    </g>
  );
}

/** Moves a ClockTether's player end to `end` (the player's mark, `at` by default), and shows its
    red or its stretched tether, by where the player stands (`at`), or neither once the tethers
    have resolved. */
function moveTether(el: SVGGElement, portal: Point, at: Point, stretch: number, fixed: boolean, resolved: boolean, end: Point = at): void {
  const stretched = !fixed && dist(portal, at) >= stretch;
  const [short, long] = el.children;
  const x = end[0].toFixed(2),
    y = end[1].toFixed(2);
  for (const [g, show] of [
    [short, !resolved && !stretched],
    [long, !resolved && stretched],
  ] as const) {
    if (!(g instanceof SVGGElement)) continue;
    setShown(g, show);
    for (const line of g.querySelectorAll("line")) {
      setAttr(line, "x2", x);
      setAttr(line, "y2", y);
    }
  }
}
