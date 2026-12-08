import type { ReactNode } from "react";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { arenaPieces, type ClockFacts } from "../../lib/arenaPieces";
import { HALO_R } from "../../lib/drawSizes";
import { round2 } from "../../lib/geometry";
import { markJobType, partyOf } from "../../lib/party";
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
  const a = arenaPieces({ scene: sc, quarterTurns, results, showLast, hint, sizes, clock });
  const { last, hint: shown, head } = a;
  const bossSpot: Point | null = a.boss ? [a.boss.x, a.boss.y] : null;
  const lastLook = last && (last.step.lookAhead ? "later" : last.result.correct ? "correct" : "missedCorrect");
  const hintLook = shown && (shown.step.lookAhead ? "later" : "pick");
  const pickSpot = onPointClick !== undefined && (clock?.pickSpot ?? true);
  const correctLabel = clock?.correctLabel ?? true;
  const view = clock?.splitView ?? a.splitView;
  // Your tether's portal off the picture (on the other platform's side): a mark where your tether
  // leaves the picture. On the clock your moving marker draws it.
  const mine = a.yourTether;
  const edge =
    mine && a.split && sizes.split ? portalEdgeOf(mine.portal, mine.to, shownX(splitFramingOf(sizes.split, view, a.pastEnds))) : null;

  return (
    <Arena
      label={arenaLabel(a.done, pickSpot)}
      split={a.split}
      view={view}
      ease={clock?.ease}
      pastEnds={a.pastEnds}
      gone={a.gone}
      className={cn("live", a.done && "locked", sc.spawning?.play && "play", className)}
      onPointClick={a.done ? undefined : onPointClick}
      layers={{
        ground: (
          <>
            <Pieces pieces={a.reveal.ground} />
            <Pieces pieces={a.base.ground} />
            {clock?.floor}
          </>
        ),
        weapons: (
          <>
            <Pieces pieces={a.base.weapons} />
            {a.spawns.map((w, i) => (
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
            <Pieces pieces={a.base.pushes} />
            <Pieces pieces={a.reveal.pushes} />
          </>
        ),
        drops: (
          <>
            {a.drops.map((d) =>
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
            <Pieces pieces={a.cues.ground} />
          </>
        ),
        tethers: (
          <>
            <Pieces pieces={a.base.tethers} />
            <Pieces pieces={a.reveal.tethers} />
            <Pieces pieces={a.cues.tethers} />
            {a.otherTethers.map(({ who, portal, at }) => (
              <Tether key={who} portal={portal} to={at} other />
            ))}
            {a.yourTether && <Tether portal={a.yourTether.portal} to={a.yourTether.to} fixed={a.yourTether.fixed} />}
            {edge && <PortalEdge at={edge.at} half={edge.half} />}
            {a.taken.map(({ line, to }) => (
              <TakenTether key={line.by} tether={line} to={to} other={line.by !== sc.party?.slot} />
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
        boss: a.boss && <TurningBoss boss={a.boss} />,
        party: (
          <>
            {a.others.map(([who, [x, y]]) => (
              // A mark over the boss's facing arrow fades while a step asks about his facing (arena.css).
              <g key={who} data-faded={a.faded.has(who) || undefined}>
                <Shape overlay={{ t: "mark", x, y, label: who, jobType: markJobType(partyOf(who).jobType) }} />
              </g>
            ))}
            {a.marked.map(([who, [x, y]]) => (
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
            <Pieces pieces={a.base.labels} />
            <Pieces pieces={a.reveal.labels} />
            <Pieces pieces={a.cues.labels} />
            {last && (last.step.lookAhead || correctLabel) && (
              <ZoneLabel zone={last.result.zone} kind={last.step.lookAhead ? "later" : "correct"} boss={bossSpot} avoid={a.tags} />
            )}
            {shown && <ZoneLabel zone={shown.zone} kind={shown.step.lookAhead ? "later" : "go"} boss={bossSpot} avoid={a.tags} />}
          </>
        ),
        marks: (
          <>
            <Pieces pieces={a.base.marks} />
            <Pieces pieces={a.reveal.marks} />
            <Pieces pieces={a.cues.marks} />
            {a.tetherMark && <Shape overlay={a.tetherMark} />}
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
            {a.myStart && sc.party && (
              <g
                className="start"
                transform={`translate(${round2(a.myStart[0])} ${round2(a.myStart[1])})`}
                data-faded={a.faded.has(sc.party.slot) || undefined}
              >
                <circle className="runhalo" r={HALO_R} />
                <Shape overlay={{ t: "mark", x: 0, y: 0, label: sc.party.slot, jobType: markJobType(partyOf(sc.party.slot).jobType) }} />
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
