import type { ReactNode } from "react";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { arenaPieces, type ClockFacts } from "../../lib/arenaPieces";
import { round2 } from "../../lib/geometry";
import { portalEdgeOf, type SplitEase, type SplitView, shownX, splitFramingOf } from "../../lib/splitFraming";
import { cn } from "../../lib/utils";
import type { Point, Scene, StepResult, Zone } from "../../types";
import { Arena } from "./Arena";
import { HeadMarker } from "./HeadMarker";
import { Pieces } from "./Pieces";
import { PortalEdge } from "./PortalEdge";
import { Shape } from "./Shape";
import { TakenTether } from "./TakenTether";
import { Tether } from "./Tether";
import { TurningBoss } from "./TurningBoss";
import { YouMark } from "./YouMark";
import { ZoneArea } from "./ZoneArea";
import { ZoneLabel } from "./ZoneLabel";

/** What the full fight gives the arena: what the clock decides, and what it draws itself. */
export interface LiveArenaClock extends ClockFacts {
  /** Your moving marker, on top of everything. It draws your tether too. */
  runner: ReactNode;
  /** The other players moving on the clock, under your marker. */
  party?: ReactNode;
  /** Label the last correct answer "Correct spot". Watch the correct moves says false: your
      marker walks into each spot. */
  correctLabel?: boolean;
  /** A click picks your spot, so the arena's name says "Click where you stand". Watch the correct
      moves says false: there a click pauses the player. */
  pickSpot?: boolean;
  /** The correct area of your marker's next spot, in blue (Watch the correct moves). */
  target?: Zone | null;
  /** Attacks the fight draws on the floor (a fire trail going off), clipped to the arena. */
  floor?: ReactNode;
  /** What the fight draws over the arena: the flash of a hit, the countdown ring, a tank buster. */
  effects?: ReactNode;
  /** What the split arena frames, from your moving marker. */
  splitView?: SplitView;
  /** The fight clock's ease to a new framing (see Arena). */
  ease?: SplitEase;
}

export interface LiveArenaProps {
  scene: Scene;
  /** How many quarter turns the arena is turned. */
  quarterTurns: number;
  results: readonly StepResult[];
  /** Show the last answer on the floor: its area, its label and your click. */
  showLast: boolean;
  /** Show me: the correct area for the step asked, in blue with "Go here". */
  hint: boolean;
  /** Called with the spot you click, in arena units. Leave it out when the arena takes no clicks. */
  onPointClick?: (p: Point) => void;
  className?: string;
  /** The full fight. Left out, the arena is a Practice mechanic's: your answers move the boss,
      the party, the tethers and the frame. */
  clock?: LiveArenaClock;
}

/** The live arena: a mechanic's pattern, your answers, the puddles you dropped and the boss, in a
    Practice mechanic or on the full fight's clock (FightArena). Each weapon is its own group, so it
    fades once it has resolved, and in a mechanic that shows its spawns, the weapons appear one at
    a time. */
export function LiveArena({ scene: sc, quarterTurns, results, showLast, hint, onPointClick, className, clock }: LiveArenaProps) {
  const sizes = useArenaSizes();
  const drawn = arenaPieces({ scene: sc, quarterTurns, results, showLast, hint, sizes, clock });
  const { last, hint: shown, head } = drawn;
  const bossSpot: Point | null = drawn.boss ? [drawn.boss.x, drawn.boss.y] : null;
  const lastLook = last && (last.step.lookAhead ? "later" : last.result.correct ? "correct" : "missedCorrect");
  const hintLook = shown && (shown.step.lookAhead ? "later" : "pick");
  const pickSpot = onPointClick !== undefined && (clock?.pickSpot ?? true);
  const correctLabel = clock?.correctLabel ?? true;
  const view = clock?.splitView ?? drawn.splitView;
  // Your tether's portal off the picture (on the other platform's side): a mark where your tether
  // leaves the picture. On the clock your moving marker draws it.
  const mine = drawn.yourTether;
  const edge =
    mine && drawn.split && sizes.split
      ? portalEdgeOf(mine.portal, mine.to, shownX(splitFramingOf(sizes.split, view, drawn.pastEnds)))
      : null;

  return (
    <Arena
      label={arenaLabel(drawn.done, pickSpot)}
      split={drawn.split}
      view={view}
      ease={clock?.ease}
      pastEnds={drawn.pastEnds}
      gone={drawn.gone}
      className={cn("live", drawn.done && "locked", sc.spawning?.play && "play", className)}
      onPointClick={drawn.done ? undefined : onPointClick}
      layers={{
        ground: (
          <>
            <Pieces pieces={drawn.reveal.ground} />
            <Pieces pieces={drawn.base.ground} />
            {clock?.floor}
          </>
        ),
        weapons: (
          <>
            <Pieces pieces={drawn.base.weapons} />
            {drawn.spawns.map((w, i) => (
              <g
                // biome-ignore lint/suspicious/noArrayIndexKey: a weapon's spawn index is its identity.
                key={i}
                className={cn("spawn", w.gone && "gone", w.later && "later")}
                style={w.delay != null ? { animationDelay: `${w.delay}s` } : undefined}
              >
                <Pieces pieces={w.pieces} />
                {w.order && (
                  <text className="ord" x={round2(w.order[0])} y={round2(w.order[1])}>
                    {i + 1}
                  </text>
                )}
              </g>
            ))}
          </>
        ),
        pushes: (
          <>
            <Pieces pieces={drawn.base.pushes} />
            <Pieces pieces={drawn.reveal.pushes} />
          </>
        ),
        drops: (
          <>
            {drawn.drops.map((d) =>
              "leave" in d ? (
                <Shape key={`leave-${d.step}`} overlay={d.leave} />
              ) : (
                <circle
                  key={`drop-${d.step}`}
                  className={cn("drop", d.fading && "fading")}
                  cx={round2(d.at[0])}
                  cy={round2(d.at[1])}
                  r={d.r}
                />
              ),
            )}
            <Pieces pieces={drawn.cues.ground} />
          </>
        ),
        tethers: (
          <>
            <Pieces pieces={drawn.base.tethers} />
            <Pieces pieces={drawn.reveal.tethers} />
            <Pieces pieces={drawn.cues.tethers} />
            {drawn.otherTethers.map(({ who, portal, at, mark }) => (
              <Tether key={who} portal={portal} to={mark} stands={at} other />
            ))}
            {drawn.yourTether && <Tether portal={drawn.yourTether.portal} to={drawn.yourTether.to} fixed={drawn.yourTether.fixed} />}
            {edge && <PortalEdge at={edge.at} half={edge.half} />}
            {drawn.taken.map(({ line, to }) => (
              <TakenTether key={line.by} tether={line} to={to} other={line.by !== sc.party?.role} />
            ))}
          </>
        ),
        zones: (
          <>
            {last && lastLook && <ZoneArea zone={last.result.zone} look={lastLook} />}
            {shown && hintLook && <ZoneArea zone={shown.zone} look={hintLook} />}
            {clock?.target && <ZoneArea zone={clock.target} look="pick" />}
          </>
        ),
        boss: drawn.boss && <TurningBoss boss={drawn.boss} />,
        party: (
          <>
            {drawn.others.map(([who, [x, y]]) => (
              // A mark over the boss's facing arrow fades while a step asks about his facing (arena.css).
              <g key={who} data-faded={drawn.faded.has(who) || undefined}>
                <Shape overlay={{ t: "mark", x, y, label: who }} />
              </g>
            ))}
            {drawn.marked.map(([who, [x, y]]) => (
              <HeadMarker key={`marker-${who}`} marker={sc.headMark?.marker} x={x} y={y} n={sc.headMark?.n} />
            ))}
            {clock?.party}
          </>
        ),
        labels: (
          <>
            {/* The areas' outlines again, over the players and the waymarks that stand in them. */}
            {last && lastLook && <ZoneArea zone={last.result.zone} look={lastLook} edge />}
            {shown && hintLook && <ZoneArea zone={shown.zone} look={hintLook} edge />}
            {clock?.target && <ZoneArea zone={clock.target} look="pick" edge />}
            <Pieces pieces={drawn.base.labels} />
            <Pieces pieces={drawn.reveal.labels} />
            <Pieces pieces={drawn.cues.labels} />
            {last && (last.step.lookAhead || correctLabel) && (
              <ZoneLabel zone={last.result.zone} kind={last.step.lookAhead ? "later" : "correct"} boss={bossSpot} avoid={drawn.tags} />
            )}
            {shown && <ZoneLabel zone={shown.zone} kind={shown.step.lookAhead ? "later" : "go"} boss={bossSpot} avoid={drawn.tags} />}
          </>
        ),
        marks: (
          <>
            <Pieces pieces={drawn.base.marks} />
            <Pieces pieces={drawn.reveal.marks} />
            <Pieces pieces={drawn.cues.marks} />
            {drawn.tetherMark && <Shape overlay={drawn.tetherMark} />}
            {head && (
              <>
                <Shape overlay={head.mark} />
                <HeadMarker marker={head.marker.marker} x={head.mark.x} y={head.mark.y} n={head.marker.n} />
              </>
            )}
          </>
        ),
        effects: clock?.effects,
        me: (
          <>
            {drawn.myStart && sc.party && (
              <g
                className="start"
                transform={`translate(${round2(drawn.myStart[0])} ${round2(drawn.myStart[1])})`}
                data-faded={drawn.faded.has(sc.party.role) || undefined}
              >
                <YouMark you={sc.party.role} x={0} y={0} />
              </g>
            )}
            {last && !last.result.missed && (
              <g
                className={cn("pick", last.result.correct ? "correct" : "incorrect")}
                transform={`translate(${round2(last.result.spot[0])} ${round2(last.result.spot[1])})`}
              >
                <circle className="halo" r="2.6" />
                <circle className="dot" r="1.1" />
              </g>
            )}
            {clock?.runner}
          </>
        ),
      }}
    />
  );
}

/** The arena's name for screen readers. A click picks a spot on a map, which keys cannot, so
    the name says what a click does. */
function arenaLabel(done: boolean, pickSpot: boolean): string {
  if (done) return "Arena map. The mechanic is done.";
  return pickSpot ? "Arena map. Click where you stand." : "Arena map.";
}
