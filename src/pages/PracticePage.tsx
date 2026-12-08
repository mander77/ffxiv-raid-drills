// The Practice page (/practice/<mechanic>/<code>): one mechanic at a time, with no timer. Click where you
// stand, and the arena shows the correct area. The code names the mechanic's pattern, so a link opens
// the same one. The screen has the layout of the Watch tab's player, and its list of mechanics
// opens another one. Watch in the Fight opens the mechanic on the Watch tab.
import { useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { PageContainer } from "../components/PageContainer";
import { PageTitle } from "../components/PageTitle";
import { DrillScreen } from "../components/practice/DrillScreen";
import { RoundDone } from "../components/RoundDone";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { buildPattern, canChange, drillsFor } from "../lib/practice";
import { isCode, newCode } from "../lib/random";
import { tabOf } from "../lib/tabs";
import { mechanicLink } from "../lib/watch";
import { roundOf, useProgressStore } from "../stores/progress";
import { useRoleStore } from "../stores/role";
import { choicesOf, useSettingsStore } from "../stores/settings";

export function PracticePage() {
  const { drill, code } = useParams();
  const navigate = useNavigate();
  const role = useRoleStore((s) => s.role);
  const fight = useFight();
  const { id: fightId, drills } = fight;
  const savedPicks = useSettingsStore((s) => s.choices[fightId]);
  const link = useFightLink();
  /** The mechanics your job type plays, in fight order. */
  const inOrder = useMemo(() => drillsFor(drills, role), [drills, role]);
  /** The address of a mechanic with a new pattern. For clicks only: drawing must not make random
      codes, so a redirect uses the code the page made once (see `fresh`). */
  const withNewCode = (id: string): string => link(`/practice/${id}/${newCode()}`);
  const round = useProgressStore((s) => roundOf(s, fightId, "practice"));
  const record = useProgressStore((s) => s.record);
  const visit = useProgressStore((s) => s.visit);
  const finish = useProgressStore((s) => s.finish);
  const newRound = useProgressStore((s) => s.newRound);
  /** Counts Reset and Watch the spawns again: each one starts the same pattern fresh. */
  const [tries, setTries] = useState(0);
  /** A new code for a redirect, made once when the page opens, so every draw sends to the same one. */
  // TS note: useState(newCode) passes the function itself, so React calls it once, on the first draw.
  const [fresh] = useState(newCode);

  const i = inOrder.findIndex((m) => m.id === drill);
  const item = i >= 0 ? inOrder[i] : undefined;
  const okCode = code !== undefined && isCode(code) ? code.toUpperCase() : undefined;
  // Building a pattern runs the mechanic's own code, so it is kept until the mechanic, the code or
  // the role changes.
  const pattern = useMemo(() => (item && okCode ? buildPattern(item, role, okCode) : undefined), [item, okCode, role]);

  // Remember the mechanic, so the tab opens on it again.
  useEffect(() => {
    if (item) visit(fightId, "practice", item.id);
  }, [item, fightId, visit]);

  const lede = <p className="text-muted-foreground">{tabOf("/practice")?.lede}</p>;

  // A fight with no mechanics for your job type yet: say so, as there is no first one to open.
  if (inOrder.length === 0) {
    return (
      <main>
        <PageTitle />
        <PageContainer className="space-y-6 py-6">
          {lede}
          <p>Not yet available for your role.</p>
        </PageContainer>
      </main>
    );
  }

  // /practice with no mechanic: the round is done, or it opens on the mechanic you were on, or the first.
  if (drill === undefined) {
    if (round.finished) {
      const mine = round.role === role;
      return (
        <main>
          <PageTitle detail="Round Done" />
          <PageContainer className="space-y-6 py-6">
            {lede}
            <RoundDone
              correct={mine ? round.correct : 0}
              done={mine ? round.done : 0}
              onAgain={() => {
                newRound(fightId, "practice");
                navigate(withNewCode(inOrder[0].id));
              }}
            />
          </PageContainer>
        </main>
      );
    }
    return <Navigate to={link(`/practice/${round.current ?? inOrder[0].id}/${fresh}`)} replace />;
  }
  // A mechanic that does not exist: start from the first. A mechanic with no code (or a broken
  // one): give it a new pattern, so the address always names the pattern on screen.
  if (!item) return <Navigate to={link(`/practice/${inOrder[0].id}/${fresh}`)} replace />;
  if (!okCode || !pattern) return <Navigate to={link(`/practice/${item.id}/${fresh}`)} replace />;
  if (okCode !== code) return <Navigate to={link(`/practice/${item.id}/${okCode}`)} replace />;

  /** Watch in the Fight: the Watch tab, paused where this mechanic starts, in a fight that has it
      (with your saved picks, if they bring it). */
  function handleWatch(drillId: string): void {
    const watch = mechanicLink(fight, role, drillId, newCode(), choicesOf(savedPicks, fight));
    navigate(link(watch ?? "/watch"));
  }

  function goNext(): void {
    if (i < inOrder.length - 1) navigate(withNewCode(inOrder[i + 1].id));
    else {
      finish(fightId, "practice");
      navigate(link("/practice"));
    }
  }

  return (
    <main>
      <PageTitle detail={item.title} />
      <PageContainer className="space-y-6 py-6">
        {lede}
        <DrillScreen
          tryKey={`${item.id}-${okCode}-${role}-${tries}`}
          item={item}
          pattern={pattern}
          index={i}
          count={inOrder.length}
          canChange={canChange(item)}
          onScore={(correct) => record({ fightId, role, id: item.id, correct, tab: "practice" })}
          onNextMechanic={goNext}
          onReset={() => setTries((t) => t + 1)}
          onNewPattern={() => navigate(withNewCode(item.id))}
          onWatch={() => handleWatch(item.id)}
          onReplaySpawns={() => setTries((t) => t + 1)}
          onPick={(id) => navigate(withNewCode(id))}
        />
      </PageContainer>
    </main>
  );
}
