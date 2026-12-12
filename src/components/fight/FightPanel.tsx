import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { useFight } from "../../hooks/useFight";
import { useFightFrame } from "../../hooks/useFightFrame";
import { categoryNames } from "../../lib/categoryStyle";
import { activeSeg, CROWD_LINE, crowdAt, type FightView, nextMechanic, upcoming, watchQuestion } from "../../lib/fight";
import { clock } from "../../lib/time";
import type { Fight, FightSeg } from "../../types";
import { CategoryIcons } from "../CategoryIcons";
import { LastAnswer } from "../LastAnswer";
import { LineList } from "../LineList";
import { RuleBox } from "../RuleBox";
import { SetupText } from "../SetupText";
import { StepChips } from "../StepChips";

export interface FightPanelProps {
  view: FightView;
  fight: Fight;
  /** Go to a Mechanic. */
  onGoTo: (seg: FightSeg) => void;
  /** Go to step j of a mechanic, paused. */
  onGoToStep: (seg: FightSeg, j: number) => void;
  /** Watch the spawns of the mechanic again. */
  onSpawns: () => void;
}

/** The mechanic on the arena, in the player. Its setup shows in full, the steps show as
    chips, and at the end the rule shows with the way on to the next mechanic. Between mechanics,
    or during a crowd mechanic you do not play: the next mechanic and the next ability. */
export function FightPanel({ view: v, fight, onGoTo, onGoToStep, onSpawns }: FightPanelProps) {
  const seg = v.si >= 0 ? fight.segs[v.si] : null;
  return (
    <section aria-label="The correct moves">
      {seg ? (
        <Mechanic view={v} fight={fight} seg={seg} onGoTo={onGoTo} onGoToStep={onGoToStep} onSpawns={onSpawns} />
      ) : (
        <Between paused={v.paused} onGoTo={onGoTo} />
      )}
    </section>
  );
}

interface MechanicProps {
  view: FightView;
  fight: Fight;
  seg: FightSeg;
  onGoTo: (seg: FightSeg) => void;
  /** Go to step j of a mechanic, paused. */
  onGoToStep: (seg: FightSeg, j: number) => void;
  onSpawns: () => void;
}

/** The mechanic on the arena: its setup, its steps, the step asked and the last answer. */
function Mechanic({ view: v, fight, seg, onGoTo, onGoToStep, onSpawns }: MechanicProps) {
  const res = v.results;
  const j = res.length;
  const n = seg.due.length;
  const done = j >= n;
  const upNext = nextMechanic(fight, seg);
  return (
    <div className="space-y-3">
      <h2 className="font-display text-xl tracking-wide">{seg.title}</h2>
      {seg.scene.setup.length > 0 && <SetupText lines={seg.scene.setup} ordered={seg.scene.ordered} />}
      {/* The player tests nothing, so its chips always go to a step. */}
      {n > 1 && <StepChips count={n} results={res} stepIndex={done ? undefined : j} onPick={(i) => onGoToStep(seg, i)} />}
      {!done && (
        <div className="rounded-lg border p-3 text-sm">
          <p className="text-muted-foreground">
            Step {j + 1} of {n}
            {!v.paused && (
              <>
                {" "}
                · hits in <DueIn />
              </>
            )}
          </p>
          <p className="font-medium">{watchQuestion(seg.scene.steps[j].question)}</p>
          {/* The player shows the correct move with its question; your marker walks there. */}
          <p className="mt-1.5 font-semibold text-success-foreground">Correct move:</p>
          <LineList lines={seg.scene.steps[j].answer} />
        </div>
      )}
      {j > 0 && <LastAnswer correct={res[j - 1].correct} answer={seg.scene.steps[j - 1].answer} why={res[j - 1].why} />}
      {done ? (
        <>
          {seg.scene.rule.length > 0 && <RuleBox rule={seg.scene.rule} />}
          <div className="flex flex-wrap items-center gap-3">
            {upNext && (
              // A mechanic's name can be longer than the column: the button wraps, which shadcn's does not.
              <Button className="h-auto min-h-9 py-2 text-left whitespace-normal" onClick={() => onGoTo(upNext)}>
                Next: {upNext.title}
              </Button>
            )}
            <Button variant="outline" onClick={() => onGoTo(seg)}>
              Watch It Again
            </Button>
            {upNext && v.paused && (
              <span className="text-sm text-muted-foreground pointer-coarse:hidden">
                <Kbd>Enter</Kbd> next
              </span>
            )}
          </div>
        </>
      ) : (
        seg.scene.spawning?.play && (
          <Button variant="outline" onClick={onSpawns}>
            Watch the Spawns Again
          </Button>
        )
      )}
    </div>
  );
}

/** The seconds to the hit of the step asked, moved on every frame. */
function DueIn() {
  const text = useRef<HTMLElement>(null);
  useFightFrame((s) => {
    const si = activeSeg(s.fight, s.time);
    const seg = si >= 0 ? s.fight.segs[si] : null;
    const j = si >= 0 ? s.results[si].length : 0;
    const t = seg && j < seg.due.length ? `${Math.max(0, seg.due[j] - s.time).toFixed(1)} s` : "";
    if (text.current && text.current.textContent !== t) text.current.textContent = t;
  });
  return <b ref={text} className="tabular-nums" />;
}

interface BetweenProps {
  paused: boolean;
  onGoTo: (seg: FightSeg) => void;
}

/** What Between shows: the crowd mechanic on the arena (one you do not play), the next mechanic,
    and the next ability's place in the ability list (-1 when none is left). */
interface BetweenNow {
  crowd: FightSeg | null;
  upNext: FightSeg | null;
  ability: number;
}

/** Between mechanics, or during a crowd mechanic you do not play: the next mechanic, with a button
    to go there, and the next ability. A crowd mechanic shows its name and that you do nothing. */
function Between({ paused, onGoTo }: BetweenProps) {
  // They change as the clock runs, so a frame function keeps them current.
  const [now, setNow] = useState<BetweenNow>({ crowd: null, upNext: null, ability: -1 });
  const { abilities } = useFight();
  useFightFrame((s) => {
    const crowd = crowdAt(s.fight, s.time);
    const upNext = upcoming(s.fight, s.time) ?? null;
    const ability = abilities.findIndex((x) => x.time >= s.time);
    setNow((was) => (was.crowd === crowd && was.upNext === upNext && was.ability === ability ? was : { crowd, upNext, ability }));
  });
  const { crowd, upNext } = now;
  const a = now.ability >= 0 ? abilities[now.ability] : null;
  return (
    <div className="space-y-3">
      <h2 className="font-display text-xl tracking-wide">{crowd ? crowd.title : "Between mechanics"}</h2>
      {crowd && <p className="text-sm font-medium">{CROWD_LINE}</p>}
      {upNext && (
        <>
          <p className="text-sm">
            Next mechanic: {upNext.title} at {clock(upNext.from)}.
          </p>
          {/* The line above names the mechanic, so the button stays short. */}
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => onGoTo(upNext)}>Jump to Next Mechanic</Button>
            {crowd && paused && (
              <span className="text-sm text-muted-foreground pointer-coarse:hidden">
                <Kbd>Enter</Kbd> next
              </span>
            )}
          </div>
        </>
      )}
      {a && (
        <div className="space-y-1 rounded-lg border p-3 text-sm">
          <p className="text-muted-foreground">Next ability · {clock(a.time)}</p>
          <p className="font-semibold">{a.name}</p>
          <p className="flex items-center gap-2 text-muted-foreground">
            <CategoryIcons cats={a.cats} />
            {categoryNames(a.cats)}
          </p>
          <p>{a.note}</p>
        </div>
      )}
      {paused && <p className="text-sm text-muted-foreground">Paused. Press Play to run the fight clock.</p>}
    </div>
  );
}
