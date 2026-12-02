import { useMemo } from "react";
import type { FightData } from "../../data/fights/types";
import { useFight } from "../../hooks/useFight";
import { clock, sec } from "../../lib/time";
import { cn } from "../../lib/utils";
import type { Category, QuizItem } from "../../types";
import { CategoryIcons } from "../CategoryIcons";

/** At least this many rows show after the one that just happened, and at most MAX_ROWS. */
const MIN_ROWS = 5;
const MAX_ROWS = 8;
/** A row's bar fills as its time comes closer: empty a minute out, full at its time. The app's
    choice, not a fight time. */
const FILL_AT = 60;

/** The phases with their start and end in seconds, for the strip. */
const stripOf = ({ phases, enrage }: FightData): { name: string; start: number; end: number }[] =>
  phases.map((p, k) => {
    const start = k === 0 ? 0 : Math.min(...p.rows.map((a) => a.t));
    const next = phases[k + 1];
    const end = next ? Math.min(...next.rows.map((a) => a.t)) : enrage;
    return { name: p.name.split(": ")[1] ?? p.name, start, end };
  });

/** The phase (0 for the first) of the ability nearest to `now`. Timeline times are rounded to the
    second, so a row at the start of a phase can sit a fraction before the phase's exact first
    time; comparing it with the phase bounds would put it in the phase before. */
function phaseAt({ abilities, phases }: FightData, now: number): number {
  const nearest = abilities.reduce((best, a) => (Math.abs(a.t - now) < Math.abs(best.t - now) ? a : best));
  return phases.findIndex((p) => p.name === nearest.phase);
}

/** The timeline row a Timeline card asks about (ids "n-<row>" and "r-<row>": row <row> just
    happened; "h-<row>": the raidwide in row <row> just hit), or null for any other card. */
export function timelineRowOf(item: QuizItem): number | null {
  const m = /^[nrh]-(\d+)$/.exec(item.id);
  return m ? Number(m[1]) : null;
}

export interface TimelinePictureProps {
  /** The timeline row that just happened, or is still going on. */
  row: number;
  /** The card's moment, such as "2:26". The countdowns count from it. */
  time: string;
  answered: boolean;
  /** The name of the correct answer, outlined after the answer. It may end with " again". */
  correctName: string;
}

/** The picture on a Timeline card: the fight timeline at that moment, the way the cactbot overlay
    shows it, and a strip of the four phases with where you are in the fight. Before the answer
    the coming rows show their bars and countdowns but not their names. */
export function TimelinePicture({ row, time, answered, correctName }: TimelinePictureProps) {
  const fight = useFight();
  const { timeline, timelineCategories, enrage } = fight;
  const strip = useMemo(() => stripOf(fight), [fight]);
  const now = sec(time);
  // The row going on now can be the answer: its raidwide comes after the boss's cast. With
  // " again", the answer is a later row of the same name.
  const name = correctName.replace(/ again$/, "");
  const correct = correctName === timeline[row].n ? row : timeline.findIndex((e, x) => x > row && e.n === name);
  const last = Math.min(timeline.length - 1, row + MAX_ROWS, Math.max(row + MIN_ROWS, correct));
  const phase = phaseAt(fight, now);
  const rows = Array.from({ length: last - row }, (_x, k) => row + 1 + k);

  return (
    <div className="space-y-3 rounded-lg border bg-card p-3">
      {/* The phase strip: each phase as wide as it lasts, and a mark where you are now. */}
      <div aria-hidden="true" className="relative flex h-6 overflow-hidden rounded-md text-xs font-medium">
        {strip.map((p, x) => (
          <span
            key={p.name}
            title={p.name}
            className={cn(
              "flex items-center justify-center border-r border-background",
              x === phase ? "bg-primary text-primary-foreground" : "bg-muted",
            )}
            style={{ width: `${((p.end - p.start) / enrage) * 100}%` }}
          >
            P{x + 1}
          </span>
        ))}
        <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-destructive" style={{ left: `${(now / enrage) * 100}%` }} />
      </div>
      <p className="text-sm">
        <span className="font-semibold">
          P{phase + 1} · {strip[phase].name}
        </span>{" "}
        <span className="text-muted-foreground">
          {clock(now)} of {clock(enrage)}
        </span>
      </p>
      {!answered && <p className="text-xs text-muted-foreground">Coming up: the names show after you answer.</p>}
      <ol aria-label="Fight timeline" className="space-y-1 text-sm">
        <TimelineRow
          fill={1}
          name={timeline[row].n}
          cats={timelineCategories(row)}
          when={timeline[row].t}
          now
          correct={answered && correct === row}
        />
        {rows.map((x) => {
          const left = sec(timeline[x].t) - now;
          return (
            <TimelineRow
              key={x}
              fill={Math.max(0, Math.min(1, 1 - left / FILL_AT))}
              name={answered ? timeline[x].n : null}
              cats={timelineCategories(x)}
              when={`in ${left < 60 ? `${left} s` : clock(left)}`}
              correct={answered && x === correct}
            />
          );
        })}
      </ol>
    </div>
  );
}

interface TimelineRowProps {
  /** How full the bar is, from 0 to 1. */
  fill: number;
  /** The ability's name, or null to hide it until the answer. */
  name: string | null;
  cats: Category[];
  when: string;
  /** The row that just happened. */
  now?: boolean;
  /** The correct answer, outlined. */
  correct?: boolean;
}

/** One row of the timeline: a bar that fills as its time comes, its name and when it comes. */
function TimelineRow({ fill, name, cats, when, now = false, correct = false }: TimelineRowProps) {
  return (
    <li
      className={cn(
        "relative flex items-center justify-between gap-3 overflow-hidden rounded-md border px-2 py-1",
        now && "font-semibold",
        correct && "ring-2 ring-success-foreground",
      )}
    >
      <i aria-hidden="true" className={cn("absolute inset-y-0 left-0", now ? "bg-muted" : "bg-hint")} style={{ width: `${fill * 100}%` }} />
      <span className="relative flex items-center gap-2">
        {name === null ? (
          <span className="tracking-widest text-muted-foreground">? ? ?</span>
        ) : (
          <>
            <CategoryIcons cats={cats} />
            {name}
          </>
        )}
      </span>
      <span className="relative font-mono text-xs tabular-nums">{when}</span>
    </li>
  );
}
