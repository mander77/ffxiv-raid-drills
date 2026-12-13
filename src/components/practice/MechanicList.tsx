import { type MouseEvent, type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import { useFight } from "../../hooks/useFight";
import { useFightLink } from "../../hooks/useFightLink";
import { useLineDrag } from "../../hooks/useLineDrag";
import { prefersLessMotion } from "../../lib/dom";
import { drillsFor, kindsOf, soakedByOf, soakOf } from "../../lib/practice";
import { useRoleStore } from "../../stores/role";
import type { Drill, Role } from "../../types";
import { CastSquare } from "../CastSquare";
import { Button } from "../ui/button";

/** The mechanics, given in fight order, under their phases. */
// TS note: reduce builds the list of phases, each with its mechanics, in fight order.
const phasesOf = (drills: readonly Drill[]): { name: Drill["phase"]; drills: Drill[] }[] =>
  drills.reduce<{ name: Drill["phase"]; drills: Drill[] }[]>((acc, d) => {
    const last = acc[acc.length - 1];
    if (last && last.name === d.phase) last.drills.push(d);
    else acc.push({ name: d.phase, drills: [d] });
    return acc;
  }, []);

/** No square has a category: a mechanic's square shows its kind. */
const NO_CATS = [] as const;

/** The classes of each part, down the box ("y") and across it ("x"). Complete class names, so
    Tailwind finds them. The line runs through the middle of the squares. */
const LOOK = {
  y: {
    box: "min-h-0 flex-1 overflow-y-auto",
    track: "",
    heading: "sticky top-0 z-10 border-b bg-card px-3 py-1.5",
    list: "py-1",
    line: "inset-y-0 left-5.25 w-0.5",
    row: "flex items-center gap-2.5 px-2 py-1 text-sm",
    name: "min-w-0",
  },
  x: {
    box: "overflow-x-auto",
    track: "flex w-max",
    heading: "sticky left-0 w-max px-2 pt-1.5",
    list: "flex px-1 pb-1",
    line: "inset-x-0 top-4.25 h-0.5",
    row: "flex w-20 flex-col items-center gap-1 px-0.5 pt-1 pb-1 text-center text-xs leading-tight",
    name: "line-clamp-2",
  },
} as const;

/** The tilt of each square in a fan of squares, by how many there are: the outer ones lean out,
    the middle one sits a little higher, like a hand of cards. Complete class names, so Tailwind
    finds them. */
const FAN: Record<number, readonly string[]> = {
  2: ["-rotate-6", "rotate-6"],
  3: ["-rotate-12 translate-y-0.5", "-translate-y-0.5", "rotate-12 translate-y-0.5"],
};

export interface MechanicListProps {
  /** Which way the list runs: "y" down the box, beside the arena; "x" across it, under the arena
      on a narrow screen. */
  axis: "x" | "y";
  /** The mechanic on screen: marked, and kept in view. */
  current: string;
  /** Open a mechanic. */
  onPick: (drill: string) => void;
  className?: string;
}

/** What the list down the box shows: the phase at its top, and whether more is below. */
interface InView {
  phase: number;
  more: boolean;
}

/** The Practice mechanics in fight order, under their phases, each with a square that shows what
    you do in it, on a line like the casts coming up on Watch. A click opens a mechanic; the one
    on screen is marked and kept in view. You scroll the list, or drag it with the mouse. Down the
    box, a row of phase buttons over it (P1 to P4) shows every phase, and its bottom fades while
    more is below, so a player sees that the list goes on. */
export function MechanicList({ axis, current, onPick, className }: MechanicListProps) {
  const look = LOOK[axis];
  const { drills } = useFight();
  const role = useRoleStore((s) => s.role);
  // Only the mechanics your job type plays.
  const phases = useMemo(() => phasesOf(drillsFor(drills, role)), [drills, role]);
  const box = useRef<HTMLElement>(null);
  const on = useRef<HTMLAnchorElement>(null);
  /** The box's scroll when a drag started. */
  const dragFrom = useRef(0);
  const [inView, setInView] = useState<InView>({ phase: 0, more: false });

  // The phase at the top of the box, and whether more is below it, read from the box as it
  // scrolls. Scrolled to the end, the last phase that shows is the one in view, since a short last
  // phase never reaches the top.
  const measure = (): void => {
    const b = box.current;
    if (!b || axis !== "y") return;
    const br = b.getBoundingClientRect();
    const more = b.scrollTop + b.clientHeight < b.scrollHeight - 1;
    let phase = 0;
    b.querySelectorAll("section").forEach((sec, i) => {
      const top = sec.getBoundingClientRect().top;
      if (more ? top <= br.top + 1 : top < br.bottom) phase = i;
    });
    setInView((was) => (was.phase === phase && was.more === more ? was : { phase, more }));
  };
  const measureEvent = useEffectEvent(measure);

  // The mechanic on screen stays in view. When it is in view already, the list does not move, so
  // a click never shifts it under your pointer; when only a part of it shows, the list moves just
  // enough to show the rest. Out of view (a new page, Next mechanic), it comes to the middle
  // (across) or just under its phase heading (down). Only the box scrolls, never the page.
  // `_mechanic` is the mechanic on screen, whose row `on` holds: the effect passes it, as
  // react.dev's "Separating Events from Effects" does, so it is plain what the effect runs for.
  const showCurrent = useEffectEvent((_mechanic: string, along: "x" | "y") => {
    const b = box.current;
    const el = on.current;
    if (!b || !el) return;
    const br = b.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    if (along === "x") {
      if (er.right <= br.left || er.left >= br.right) b.scrollLeft += er.left + er.width / 2 - (br.left + br.width / 2);
      else if (er.left < br.left) b.scrollLeft -= br.left - er.left;
      else if (er.right > br.right) b.scrollLeft += er.right - br.right;
      return;
    }
    const top = br.top + (el.closest("section")?.querySelector("h3")?.offsetHeight ?? 0);
    if (er.bottom <= top || er.top >= br.bottom) b.scrollTop += er.top - top;
    else if (er.top < top) b.scrollTop -= top - er.top;
    else if (er.bottom > br.bottom) b.scrollTop += er.bottom - br.bottom;
  });
  const onResize = useEffectEvent(() => {
    showCurrent(current, axis);
    measure();
  });
  // For each new mechanic, and when the box changes size: the arena sizes itself to the screen
  // after the first draw, and the list beside it with it.
  useEffect(() => {
    showCurrent(current, axis);
    measureEvent();
  }, [current, axis]);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const sized = new ResizeObserver(() => onResize());
    sized.observe(b);
    return () => sized.disconnect();
  }, []);

  // With a mouse, drag the list to scroll it, as you drag the casts coming up in Watch's
  // player. A finger scrolls it the browser's own way.
  const scroll = (): number => (axis === "y" ? (box.current?.scrollTop ?? 0) : (box.current?.scrollLeft ?? 0));
  const drag = useLineDrag(
    axis,
    {
      start: () => {
        dragFrom.current = scroll();
      },
      move: (moved) => {
        box.current?.scrollTo(axis === "y" ? { top: dragFrom.current - moved } : { left: dragFrom.current - moved });
      },
      end: () => {},
    },
    true,
  );

  function handleClick(e: MouseEvent, drill: string): void {
    e.preventDefault();
    onPick(drill);
  }

  /** Scroll the box, never the page, so the phase's heading is at its top. */
  function handlePhase(i: number): void {
    const b = box.current;
    const sec = b?.querySelectorAll("section")[i];
    if (!b || !sec) return;
    const top = b.scrollTop + sec.getBoundingClientRect().top - b.getBoundingClientRect().top;
    b.scrollTo({ top, behavior: prefersLessMotion() ? "auto" : "smooth" });
  }

  const list = (
    // isolate: the sticky phase headings stack inside the list, never over the page header.
    <nav
      ref={box}
      aria-label="Mechanics"
      className={cn(
        "isolate cursor-grab rounded-lg border bg-card select-none active:cursor-grabbing",
        look.box,
        // The bottom fades while more of the list is below.
        axis === "y" && inView.more && "mask-b-from-90%",
        axis === "x" && className,
      )}
      onScroll={measure}
      {...drag}
    >
      <div className={look.track}>
        {phases.map((ph) => {
          const [num, name = ""] = ph.name.split(": ");
          return (
            <section key={ph.name}>
              <h3 className={look.heading}>
                <span className="block text-2xs font-semibold tracking-widest text-muted-foreground uppercase">{num}</span>
                {axis === "y" && <span className="text-sm font-semibold">{name}</span>}
              </h3>
              {/* isolate and -z-10: the line paints under the squares. */}
              <div className="relative isolate">
                <div className={cn("absolute -z-10 bg-border", look.line)} aria-hidden="true" />
                <ol className={look.list}>
                  {ph.drills.map((d) => (
                    <li key={d.id}>
                      <Row drill={d} you={role} axis={axis} current={d.id === current} onRef={on} onClick={handleClick} />
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          );
        })}
      </div>
    </nav>
  );
  // Sideways, on a narrow screen, the list has no phase buttons.
  if (axis === "x") return list;
  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      {/* A list of one phase has nothing to go to. */}
      {phases.length > 1 && <PhaseButtons phases={phases.map((ph) => ph.name)} inView={inView.phase} onPick={handlePhase} />}
      {list}
    </div>
  );
}

interface PhaseButtonsProps {
  /** The phases' names, such as "Phase 1: Trophy Weapons". */
  phases: readonly string[];
  /** The phase at the top of the list. */
  inView: number;
  onPick: (phase: number) => void;
}

/** One button per phase, P1 to P4, over the list: every phase shows before you scroll, and a
    click scrolls the list to it. The phase at the top of the list is marked in celery. */
function PhaseButtons({ phases, inView, onPick }: PhaseButtonsProps) {
  return (
    <nav aria-label="Phases" className="flex gap-1">
      {phases.map((name, i) => (
        <Button
          key={name}
          variant={i === inView ? "current" : "outline"}
          size="sm"
          title={name}
          aria-current={i === inView ? "location" : undefined}
          onClick={() => onPick(i)}
          className="flex-1"
        >
          {name.split(":")[0].replace("Phase ", "P")}
        </Button>
      ))}
    </nav>
  );
}

interface RowProps {
  drill: Drill;
  /** Your role: its job type's kinds show. */
  you: Role;
  axis: "x" | "y";
  current: boolean;
  onRef: RefObject<HTMLAnchorElement | null>;
  onClick: (e: MouseEvent, drill: string) => void;
}

/** One mechanic: its square, when it happens and its name, as a link to it. */
function Row({ drill: d, you, axis, current, onRef, onClick }: RowProps) {
  const look = LOOK[axis];
  const kinds = kindsOf(d, you);
  const link = useFightLink();
  return (
    <Link
      ref={current ? onRef : undefined}
      to={link(`/practice/${d.id}`)}
      aria-current={current ? "page" : undefined}
      draggable={false}
      onClick={(e) => onClick(e, d.id)}
      className={cn(
        "group rounded-md outline-hidden hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        "aria-[current=page]:bg-highlight aria-[current=page]:font-semibold aria-[current=page]:text-highlight-foreground",
        look.row,
      )}
    >
      {/* One square per kind it can be, fanned like a hand of cards when there are several. */}
      <span className={cn("flex shrink-0", kinds.length > 1 && "-space-x-4 px-1")}>
        {kinds.map((kind, i) => (
          <CastSquare
            key={kind}
            mark={{ cats: NO_CATS, kind, soak: soakOf(d, you), soakedBy: soakedByOf(d, you) }}
            className={FAN[kinds.length]?.[i]}
          />
        ))}
      </span>
      <span className={look.name}>
        {axis === "y" && (
          <span className="block font-mono text-2xs text-muted-foreground group-aria-[current=page]:text-highlight-foreground">
            {d.time}
          </span>
        )}
        {d.title}
      </span>
    </Link>
  );
}
