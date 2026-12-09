import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CastControls } from "../../hooks/useCastTimeline";
import { useFight } from "../../hooks/useFight";
import { FightFrameContext, FightFrames } from "../../hooks/useFightFrame";
import { useFightKeys } from "../../hooks/useFightKeys";
import {
  type Answered,
  activeSeg,
  answerFightStep,
  askTime,
  CAST_GO_LEAD,
  type FightMode,
  type FightState,
  type FightView,
  newFightState,
  nextSeg,
  seek,
  segOpenToClick,
  stepGoTime,
  tanksAt,
  tickFight,
  viewOf,
} from "../../lib/fight";
import { CENTER } from "../../lib/geometry";
import { useProgressStore } from "../../stores/progress";
import type { Speed } from "../../stores/settings";
import type { Fight, FightSeg, Point, Role } from "../../types";
import { BarBox } from "../BarBox";
import { PlayLayout } from "../PlayLayout";
import { CastBar } from "./CastBar";
import { CastList } from "./CastList";
import { Countdown } from "./Countdown";
import { FightArena, type ShownHit } from "./FightArena";
import { FightHud } from "./FightHud";
import { FightPanel } from "./FightPanel";
import { FightPlayBar } from "./FightPlayBar";
import { HitLabel } from "./HitLabel";
import { RunProgress } from "./RunProgress";
import { RunResult } from "./RunResult";

export interface FightScreenProps {
  /** run: you click your spots. watch: the correct moves play by themselves. */
  mode: FightMode;
  fight: Fight;
  you: Role;
  /** Open paused at this moment (a shared link to the player). */
  startTime?: number;
  /** The run: stop at each new mechanic, so you can look first. */
  pauseAtMechanics?: boolean;
  /** The player's speed. */
  speed?: Speed;
  onSpeed?: (speed: Speed) => void;
  /** Called once, when the fight ends. */
  onDone: (s: FightState) => void;
  /** The run: Quit. */
  onQuit?: (s: FightState) => void;
  /** The player: called when it pauses (with the moment) or plays (null), for the address. */
  onPause?: (t: number | null) => void;
  /** The player: the Settings button and its sheet, in the play bar. */
  settings?: ReactNode;
  /** The player: New fight, at this moment. */
  onNewFight?: (t: number) => void;
}

/** The full fight on the fight clock. The clock and its rules live in src/lib/fight/; this
    component runs the frame loop, takes your clicks and keys, and draws the screen. The arena and
    the panel draw again only when what they show changes (viewOf's key); the parts that move on
    every frame (the cast bar, the timeline, your marker) move through refs (useFightFrame).
    A new `fight` prop (new picks, another role) goes on at the same moment; give the component a
    `key` to start a fight from the pull instead. */
export function FightScreen({
  mode,
  fight,
  you: role,
  startTime,
  pauseAtMechanics = false,
  speed = 1,
  onSpeed,
  onDone,
  onQuit,
  onPause,
  settings,
  onNewFight,
}: FightScreenProps) {
  // TS note: the fight clock is a plain object that changes on every frame, outside React, so it
  // lives in a ref. The first draw makes it once (the function passed to useState runs once).
  const [first] = useState(() => {
    const s = newFightState(mode, fight, { paused: startTime !== undefined, pauseAtMechanics });
    if (startTime !== undefined) seek(s, startTime);
    return s;
  });
  const clockRef = useRef(first);
  /** The fight the clock runs, to see when the fight prop changes. */
  const built = useRef(fight);
  const [frames] = useState(() => new FightFrames());
  const [view, setView] = useState<FightView>(() => viewOf(first));
  // A hit's name and a result show over the arena with the mechanic they came in (`si`, -1 between
  // mechanics). They fade by themselves, and go at the latest when another mechanic starts.
  // TS note: `A & { si: number }` is ShownHit with one more field.
  const [hit, setHit] = useState<(ShownHit & { si: number }) | null>(null);
  const [result, setResult] = useState<{ n: number; si: number; kind: Answered["kind"] } | null>(null);
  const ended = useRef(false);
  /** The player: whether the clock was paused when you took hold of the casts coming up. */
  const pausedBeforeHold = useRef(false);
  /** Counts "Watch the Spawns Again": the arena draws anew, so its spawns play again. */
  const [replays, setReplays] = useState(0);
  const score = useProgressStore((s) => s.score);
  const fightId = useFight().id;

  /** Draw what changed: the view when its key changed, and every part that moves. */
  function refresh(): void {
    const s = clockRef.current;
    const v = viewOf(s);
    setView((was) => (was.key === v.key ? was : v));
    frames.run(s);
  }
  /** The run: show the result of an answer over the arena, and count a finished mechanic. */
  function showAnswer(a: Answered | null): void {
    if (!a || mode !== "run") return;
    const s = clockRef.current;
    const si = activeSeg(s.fight, s.t);
    setResult((was) => ({ n: (was?.n ?? 0) + 1, si, kind: a.kind }));
    if (a.scored) score({ fightId, role, id: a.scored.drill, correct: a.scored.allCorrect });
  }

  // One frame of the clock per animation frame.
  const onFrame = useEffectEvent((dt: number) => {
    if (ended.current) return;
    const s = clockRef.current;
    const was = s.t;
    const tick = tickFight(s, dt, speed);
    // Paused, nothing moves, so the frame is skipped, unless a part of the screen asked for one
    // (frames.dirty). A seek, an answer or a click draws at once (refresh), so it needs no frame.
    const still = s.paused && s.t === was && tick.hits.length === 0 && tick.answers.length === 0 && !tick.done;
    if (still && !frames.dirty) return;
    const last = tick.hits.at(-1);
    if (last) {
      const v = viewOf(s);
      const at: Point = v.boss ? [v.boss.x, v.boss.y] : CENTER;
      // The clock moves on before React runs the updater, so the tanks are read now.
      const tanks = tanksAt(s);
      const si = activeSeg(s.fight, s.t);
      setHit((was) => ({ n: (was?.n ?? 0) + 1, hit: last, at, tanks, si }));
    }
    for (const a of tick.answers) showAnswer(a);
    if (tick.done) {
      ended.current = true;
      onDone(s);
      return;
    }
    refresh();
  });
  // The frame loop runs outside React, like a game loop. A long gap (a hidden tab) does not jump
  // the fight: a frame moves the clock at most a quarter of a second.
  useEffect(() => {
    let last = performance.now();
    let id = requestAnimationFrame(function loop(now: number) {
      onFrame(Math.max(0, Math.min(0.25, (now - last) / 1000)));
      last = now;
      id = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  function togglePause(): void {
    const s = clockRef.current;
    s.paused = !s.paused;
    // Go, after a stop at a new mechanic, works the same way.
    s.waitingForGo = false;
    onPause?.(s.paused ? s.t : null);
    refresh();
  }
  function seekTo(t: number): void {
    const s = clockRef.current;
    seek(s, t);
    if (s.paused) onPause?.(s.t);
    refresh();
  }
  /** The player: go to a mechanic. Paused, it opens where its first step is asked. */
  function goToSeg(seg: FightSeg): void {
    seekTo(clockRef.current.paused ? askTime(clockRef.current.fight, seg, 0) : seg.from);
  }
  /** The player: a click on a step chip goes to that step, paused. */
  function goToStep(seg: FightSeg, j: number): void {
    const s = clockRef.current;
    s.paused = true;
    s.waitingForGo = false;
    seekTo(stepGoTime(s.fight, seg, j));
  }
  /** The player: what the casts coming up let you do. A click on a cast pauses a few seconds
      before it, so you see it come; a drag moves the clock, which waits while you hold the timer
      and plays on after if it was playing. */
  const castControls: CastControls = {
    goTo(t) {
      const s = clockRef.current;
      s.paused = true;
      s.waitingForGo = false;
      seekTo(t - CAST_GO_LEAD);
    },
    hold(holding) {
      const s = clockRef.current;
      if (holding) {
        pausedBeforeHold.current = s.paused;
        s.paused = true;
      } else {
        s.paused = pausedBeforeHold.current;
        onPause?.(s.paused ? s.t : null);
      }
      refresh();
    },
    scrub: seekTo,
  };
  function restart(): void {
    clockRef.current = newFightState(mode, fight, { paused: clockRef.current.paused, pauseAtMechanics });
    onPause?.(clockRef.current.paused ? 0 : null);
    refresh();
  }
  function handlePointClick(p: Point): void {
    // On the player, a click on the map pauses it or plays it again, like a video.
    if (mode === "watch") {
      togglePause();
      return;
    }
    const s = clockRef.current;
    const si = segOpenToClick(s);
    if (si < 0) return;
    showAnswer(answerFightStep(s, si, p));
    refresh();
  }

  // The keys: Space plays or pauses. On the player, the arrows go 5 seconds back or on, and
  // paused at the end of a mechanic, Enter goes to the next one.
  /** The player, paused at the end of a mechanic: go to the next one. Returns whether it went. */
  function goToNextSeg(): boolean {
    const s = clockRef.current;
    const si = activeSeg(s.fight, s.t);
    const upNext = si >= 0 ? nextSeg(s.fight, si) : null;
    if (!s.paused || !upNext || s.results[si].length < s.fight.segs[si].due.length) return false;
    goToSeg(upNext);
    return true;
  }
  useFightKeys({
    onPlayPause: togglePause,
    onSkip: mode === "watch" ? (seconds) => seekTo(clockRef.current.t + seconds) : undefined,
    onEnter: mode === "watch" ? goToNextSeg : undefined,
  });
  // A new fight (new picks, another role) is built again at the same moment, paused or playing.
  // The clock is outside React, so an effect keeps it in step with the fight prop.
  const rebuild = useEffectEvent((next: Fight) => {
    if (built.current === next) return;
    built.current = next;
    const was = clockRef.current;
    const s = newFightState(mode, next, { paused: was.paused, pauseAtMechanics });
    seek(s, was.t);
    clockRef.current = s;
    refresh();
  });
  useEffect(() => rebuild(fight), [fight]);

  /** The run's bar, in the place and the look of the player's play bar. */
  const runBar = (
    <BarBox>
      <RunProgress />
      <Button variant="outline" size="sm" onClick={togglePause}>
        {view.waitingForGo ? "Go" : view.paused ? "Resume" : "Pause"}
      </Button>
      <Button variant="outline" size="sm" onClick={() => onQuit?.(clockRef.current)}>
        Quit
      </Button>
    </BarBox>
  );
  const playBar = (
    <FightPlayBar
      fight={fight}
      paused={view.paused}
      speed={speed}
      onPlay={togglePause}
      onSeek={seekTo}
      onGoTo={goToSeg}
      onSpeed={(v) => onSpeed?.(v)}
      settings={settings}
      onRestart={restart}
      onNewFight={() => onNewFight?.(clockRef.current.t)}
    />
  );
  const mechanicPanel = (
    <FightPanel view={view} fight={fight} onGoTo={goToSeg} onGoToStep={goToStep} onSpawns={() => setReplays((n) => n + 1)} />
  );
  /** The bar for the mode: the player's play bar, or the run's bar. */
  const controls = mode === "watch" ? playBar : runBar;

  const arena = (
    // What sits against the floor is the same in the run and the player but for the head: the run
    // asks with its prompt, which sticks below lg like a prompt bar; the player shows the boss's
    // cast bar over the mechanic.
    <PlayLayout
      head={mode === "watch" ? <CastBar /> : <FightHud />}
      stickyHead={mode === "run"}
      panel={mode === "watch" ? mechanicPanel : undefined}
      bar={controls}
      list={(place) => <CastList {...place} controls={mode === "watch" ? castControls : undefined} />}
    >
      <FightArena
        view={view}
        you={role}
        correctLabel={mode === "run"}
        pickSpot={mode === "run"}
        hit={hit}
        replay={replays}
        onPointClick={handlePointClick}
        className="h-auto w-full"
      />
      {hit && hit.si === view.si && <HitLabel key={hit.n} hit={hit} />}
      {mode === "run" ? (
        <>
          {result && result.si === view.si && <RunResult key={result.n} kind={result.kind} />}
          <Countdown />
          {view.paused && !view.waitingForGo && (
            <div className="absolute inset-0 grid place-items-center bg-background/75">
              <Button onClick={togglePause}>Resume</Button>
            </div>
          )}
          {view.waitingForGo && view.si >= 0 && (
            // A stop at a new mechanic: a bar at the bottom of the arena, which leaves the floor in view.
            <div className="absolute inset-x-2 bottom-2 flex items-center gap-3 rounded-lg border bg-card p-3 text-sm shadow-md">
              <span className="flex-1">
                New mechanic: <b>{fight.segs[view.si].title}</b>. Look at the floor, then press Go.
              </span>
              <Button onClick={togglePause}>Go</Button>
            </div>
          )}
        </>
      ) : (
        view.paused && (
          <div className="pointer-events-none absolute top-0 left-[4%] rounded-full bg-foreground px-3 py-1 text-sm text-background">
            Paused<span className="max-sm:hidden"> · click the map to play</span>
          </div>
        )
      )}
    </PlayLayout>
  );

  return <FightFrameContext value={frames}>{arena}</FightFrameContext>;
}
