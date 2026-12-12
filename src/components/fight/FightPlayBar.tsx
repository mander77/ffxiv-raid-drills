import { type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useFightFrame } from "../../hooks/useFightFrame";
import { mechanicAt, mechanicsOf, previousMechanic, upcoming } from "../../lib/fight";
import { clock } from "../../lib/time";
import { SPEEDS, type Speed } from "../../stores/settings";
import type { Fight, FightSeg } from "../../types";
import { IconButton } from "../IconButton";
import { NewFightIcon, NextMechanicIcon, OpenMenuIcon, PauseIcon, PlayIcon, PreviousMechanicIcon, ResetIcon } from "../icons";

/** The width of the slider's thumb in pixels (size-4 in slider.tsx), so a tick lines up with the
    thumb at its time: the Slider keeps its thumb inside the track, so the thumb's centre runs from
    half a thumb in at the start to half a thumb in at the end. */
const THUMB = 16;

export interface FightPlayBarProps {
  /** The fight on the clock: its end, and its mechanics for the ticks and the mechanic's row,
      the crowd mechanics you do not play too. */
  fight: Fight;
  paused: boolean;
  speed: Speed;
  onPlay: () => void;
  onSeek: (t: number) => void;
  /** Go to a mechanic, from the mechanic's row. */
  onGoTo: (seg: FightSeg) => void;
  onSpeed: (speed: Speed) => void;
  /** The Settings button and its sheet. */
  settings?: ReactNode;
  onRestart: () => void;
  onNewFight: () => void;
}

/** The play bar of Watch the correct moves, thin like a video player's: a slider for the fight
    time across the top, with a tick under it where each mechanic starts (point at one for its
    name, click it to go there), the mechanic's row (its name, with buttons for the mechanic before
    and after, so a phone can reach each one by name), then one row with play or pause, the time,
    the speed, and buttons for Start over, New fight and Settings. */
export function FightPlayBar({
  fight,
  paused,
  speed,
  onPlay,
  onSeek,
  onGoTo,
  onSpeed,
  settings,
  onRestart,
  onNewFight,
}: FightPlayBarProps) {
  const { end } = fight;
  const time = useRef<HTMLSpanElement>(null);

  // Each frame moves the time. The text changes through a ref, so the bar does not draw again.
  useFightFrame((s) => {
    const text = `${clock(s.time)} / ${clock(end)}`;
    if (time.current && time.current.textContent !== text) time.current.textContent = text;
  });

  return (
    // Thin, like a video player's controls: the slider across the top, the buttons in one row under it.
    <div className="rounded-lg border bg-card px-1.5 py-1">
      <FightTimeSlider end={end} onSeek={onSeek} />
      {/* The ticks' row is as tall as a tick's target, which is wider than the line it draws. */}
      <div className="relative h-4">
        {mechanicsOf(fight).map((seg) => (
          <Tick key={seg.from} seg={seg} left={`calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${seg.from / end})`} onSeek={onSeek} />
        ))}
      </div>
      <MechanicRow fight={fight} onGoTo={onGoTo} />
      <div className="mt-1.5 flex items-center gap-1 border-t pt-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button size="icon-sm" aria-label={paused ? "Play" : "Pause"} onClick={onPlay}>
              {paused ? <PlayIcon aria-hidden="true" /> : <PauseIcon aria-hidden="true" />}
            </Button>
          </TooltipTrigger>
          {/* The keys, for the keyboard: they show when you point at the button. */}
          <TooltipContent>Space: play or pause. ← and →: 5 seconds back or on. Or click the map.</TooltipContent>
        </Tooltip>
        <span ref={time} className="mr-auto px-1 text-sm whitespace-nowrap tabular-nums" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" aria-label={`Speed: ${speed}x`} className="tabular-nums">
              {speed}x
              <OpenMenuIcon aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup
              value={String(speed)}
              onValueChange={(v) => {
                const next = SPEEDS.find((x) => String(x) === v);
                if (next) onSpeed(next);
              }}
            >
              {SPEEDS.map((x) => (
                <DropdownMenuRadioItem key={x} value={String(x)}>
                  {x}x
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <IconButton label="Start Over" onClick={onRestart}>
          <ResetIcon aria-hidden="true" />
        </IconButton>
        <IconButton label="New Fight" onClick={onNewFight}>
          <NewFightIcon aria-hidden="true" />
        </IconButton>
        {settings}
      </div>
    </div>
  );
}

interface FightTimeSliderProps {
  end: number;
  onSeek: (t: number) => void;
}

/** The slider for the fight time. It follows the fight clock, and dragging it, clicking its track
    or the arrow keys on it move the clock. */
function FightTimeSlider({ end, onSeek }: FightTimeSliderProps) {
  const [t, setT] = useState(0);
  /** True while you drag the slider, so the clock does not move it under your finger. */
  const dragging = useRef(false);

  // Each frame moves the slider to the fight time, to its step of 1 second, as the time beside
  // Play shows it. The state changes only when that second changes, so the slider draws again
  // once a second of fight time, not every frame. A second is under 2 pixels of the slider's track.
  useFightFrame((s) => {
    if (!dragging.current) setT(Math.floor(s.time));
  });

  return (
    <Slider
      aria-label="Fight time"
      // A screen reader reads the time as the clock shows it, "1:23 of 10:45", not "83.4".
      aria-valuetext={`${clock(t)} of ${clock(end)}`}
      min={0}
      max={end}
      step={1}
      value={[t]}
      className="h-4"
      onPointerDown={() => {
        dragging.current = true;
      }}
      onValueChange={([v]) => {
        setT(v);
        onSeek(v);
      }}
      // The slider holds the pointer while you drag, so the pointer comes up on it.
      onPointerUp={() => {
        dragging.current = false;
      }}
      onPointerCancel={() => {
        dragging.current = false;
      }}
      // The slider's keys are its own: the arrows move it a step, and Space does not play or pause
      // the fight while it has the focus.
      onKeyDown={(e) => e.stopPropagation()}
    />
  );
}

interface MechanicRowProps {
  fight: Fight;
  onGoTo: (seg: FightSeg) => void;
}

/** Where the clock is among the mechanics, the crowd ones too: the one on the arena (null between
    mechanics), the one before it and the one after it. */
interface MechanicPlace {
  on: FightSeg | null;
  before?: FightSeg;
  after?: FightSeg;
}

const placeAt = (f: Fight, t: number): MechanicPlace => ({ on: mechanicAt(f, t), before: previousMechanic(f, t), after: upcoming(f, t) });

/** The mechanic's row: the name of the mechanic on the arena, between a button to the mechanic
    before and one to the mechanic after. A tick's name shows only to a pointer, and close ticks
    leave little of each to click, so this row names and reaches every mechanic, by touch too. */
function MechanicRow({ fight, onGoTo }: MechanicRowProps) {
  const [place, setPlace] = useState(() => placeAt(fight, 0));
  // The row draws again only when the clock reaches another mechanic, not every frame.
  useFightFrame((s) => {
    const next = placeAt(s.fight, s.time);
    setPlace((was) => (was.on === next.on && was.before === next.before && was.after === next.after ? was : next));
  });
  const { on, before, after } = place;
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Previous Mechanic" disabled={!before} onClick={() => before && onGoTo(before)}>
        <PreviousMechanicIcon aria-hidden="true" />
      </IconButton>
      {/* Two lines at most, so a long name keeps the row's height. */}
      <p className={cn("line-clamp-2 min-w-0 flex-1 text-center text-sm leading-4", on ? "font-medium" : "text-muted-foreground")}>
        {on ? on.title : "Between mechanics"}
      </p>
      <IconButton label="Next Mechanic" disabled={!after} onClick={() => after && onGoTo(after)}>
        <NextMechanicIcon aria-hidden="true" />
      </IconButton>
    </div>
  );
}

interface TickProps {
  seg: FightSeg;
  /** Where it sits along the slider, as CSS. */
  left: string;
  onSeek: (t: number) => void;
}

/** One mechanic's tick under the slider: its name shows when you point at it, and a click goes to
    it. The keyboard skips the ticks; the slider and the mechanic's row cover it. */
function Tick({ seg, left, onSeek }: TickProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Jump to ${seg.title}`}
          className="group absolute inset-y-0 flex w-3 -translate-x-1/2 cursor-pointer justify-center"
          style={{ left }}
          onClick={() => onSeek(seg.from)}
        >
          <span className="w-px bg-muted-foreground/60 group-hover:w-0.5 group-hover:bg-foreground" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{seg.title}</TooltipContent>
    </Tooltip>
  );
}
