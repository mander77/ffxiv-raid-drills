import { type ReactNode, useRef, useState } from "react";
import type { CastControls } from "../../hooks/useCastTimeline";
import { useFightClock } from "../../hooks/useFightClock";
import { FightFrameContext } from "../../hooks/useFightFrame";
import { useFightKeys } from "../../hooks/useFightKeys";
import { activeSeg, askTime, CAST_GO_LEAD, crowdAt, nextMechanic, pauseClock, stepGoTime } from "../../lib/fight";
import type { Speed } from "../../stores/settings";
import type { Fight, FightSeg, Role } from "../../types";
import { PlayLayout } from "../PlayLayout";
import { CastBar } from "./CastBar";
import { CastList } from "./CastList";
import { FightArena } from "./FightArena";
import { FightPanel } from "./FightPanel";
import { FightPlayBar } from "./FightPlayBar";
import { HitLabel } from "./HitLabel";

export interface WatchScreenProps {
  fight: Fight;
  you: Role;
  /** Open paused at this moment (a shared link to the player). */
  startTime?: number;
  speed: Speed;
  onSpeed: (speed: Speed) => void;
  /** Called once, when the fight ends. */
  onDone: () => void;
  /** Called when it pauses (with the moment) or plays (null), for the address. */
  onPause?: (t: number | null) => void;
  /** The Settings button and its sheet, in the play bar. */
  settings?: ReactNode;
  /** New fight, at this moment. */
  onNewFight: (t: number) => void;
}

/** Watch the Correct Moves: the full fight on the fight clock, played correctly for your role,
    like a video. The clock is useFightClock; this screen adds the play bar, the mechanic panel,
    the casts coming up you can click and drag, and the keys. */
export function WatchScreen({ fight, you: role, startTime, speed, onSpeed, onDone, onPause, settings, onNewFight }: WatchScreenProps) {
  const { clockRef, frames, view, hit, refresh, togglePause, seekTo, pauseAt, restart } = useFightClock({
    mode: "watch",
    fight,
    startTime,
    speed,
    onPause,
    onDone,
  });
  /** Whether the clock was paused when you took hold of the casts coming up. */
  const pausedBeforeHold = useRef(false);
  /** Counts "Watch the Spawns Again": the arena draws anew, so its spawns play again. */
  const [replays, setReplays] = useState(0);

  /** Go to a mechanic. Paused, it opens where its first step is asked. */
  function goToSeg(seg: FightSeg): void {
    seekTo(clockRef.current.paused ? askTime(clockRef.current.fight, seg, 0) : seg.from);
  }
  /** Paused at the end of a mechanic, or on a crowd mechanic (nothing to watch you do): go to the
      next one, the crowd ones too. Returns whether it went. */
  function goToNextSeg(): boolean {
    const s = clockRef.current;
    if (!s.paused) return false;
    const si = activeSeg(s.fight, s.time);
    const on = si >= 0 ? s.fight.segs[si] : crowdAt(s.fight, s.time);
    const upNext = on ? nextMechanic(s.fight, on) : null;
    if (!upNext || (si >= 0 && s.results[si].length < s.fight.segs[si].due.length)) return false;
    goToSeg(upNext);
    return true;
  }
  /** What the casts coming up let you do. A click on a cast pauses a few seconds before it, so you
      see it come; a drag moves the clock, which waits while you hold the timer and plays on after
      if it was playing. */
  const castControls: CastControls = {
    goTo: (t) => pauseAt(t - CAST_GO_LEAD),
    hold(holding) {
      const s = clockRef.current;
      if (holding) {
        pausedBeforeHold.current = s.paused;
        pauseClock(s, true);
      } else {
        pauseClock(s, pausedBeforeHold.current);
        onPause?.(s.paused ? s.time : null);
      }
      refresh();
    },
    scrub: seekTo,
  };

  // The keys: Space plays or pauses, the arrows go 5 seconds back or on, and paused at the end of
  // a mechanic, Enter goes to the next one.
  useFightKeys({
    onPlayPause: togglePause,
    onSkip: (seconds) => seekTo(clockRef.current.time + seconds),
    onEnter: goToNextSeg,
  });

  return (
    <FightFrameContext value={frames}>
      {/* The boss's cast bar shows over the mechanic. */}
      <PlayLayout
        head={<CastBar />}
        panel={
          <FightPanel
            view={view}
            fight={fight}
            onGoTo={goToSeg}
            // A click on a step chip goes to that step, paused.
            onGoToStep={(seg, j) => pauseAt(stepGoTime(clockRef.current.fight, seg, j))}
            onSpawns={() => setReplays((n) => n + 1)}
          />
        }
        bar={
          <FightPlayBar
            fight={fight}
            paused={view.paused}
            speed={speed}
            onPlay={togglePause}
            onSeek={seekTo}
            onGoTo={goToSeg}
            onSpeed={onSpeed}
            settings={settings}
            onRestart={restart}
            onNewFight={() => onNewFight(clockRef.current.time)}
          />
        }
        list={(place) => <CastList {...place} controls={castControls} />}
      >
        {/* A click on the map pauses it or plays it again, like a video. */}
        <FightArena
          view={view}
          you={role}
          correctLabel={false}
          pickSpot={false}
          hit={hit}
          replay={replays}
          onPointClick={togglePause}
          className="h-auto w-full"
        />
        {hit && hit.si === view.si && <HitLabel key={hit.n} hit={hit} />}
        {view.paused && (
          <div className="pointer-events-none absolute top-0 left-[4%] rounded-full bg-foreground px-3 py-1 text-sm text-background">
            Paused<span className="max-sm:hidden"> · click the map to play</span>
          </div>
        )}
      </PlayLayout>
    </FightFrameContext>
  );
}
