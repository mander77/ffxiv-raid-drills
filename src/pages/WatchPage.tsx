// The Watch page (/watch): Watch the Correct Moves, the player. The whole fight plays with the
// correct moves for your role. Its address holds the fight: /watch/<code>[/<picks>][?t=<seconds>],
// after the fight's id when the address has one. /watch alone opens a new fight with your saved
// picks, ready to play.
import { useMemo, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { FightScreen } from "../components/fight/FightScreen";
import { FightSettings } from "../components/fight/FightSettings";
import { WatchDone } from "../components/fight/WatchDone";
import { PageContainer } from "../components/PageContainer";
import { PageTitle } from "../components/PageTitle";
import { useFight } from "../hooks/useFight";
import { useFightLink } from "../hooks/useFightLink";
import { isCode, newCode } from "../lib/random";
import { tabOf } from "../lib/tabs";
import { parseChoices, playerLink } from "../lib/watch";
import { useRoleStore } from "../stores/role";
import { choicesOf, useSettingsStore } from "../stores/settings";
import type { Choices, RunRequest } from "../types";

export function WatchPage() {
  const { code, picks } = useParams();
  const fight = useFight();
  const link = useFightLink();
  const saved = useSettingsStore((s) => s.choices[fight.id]);
  /** A new code for /watch alone, made once when the page opens, so every draw sends to the same one. */
  const [fresh] = useState(newCode);

  // /watch alone, or a code that is not one: a new fight with your saved picks.
  if (code === undefined || !isCode(code)) return <Navigate to={link(playerLink(fight, fresh, choicesOf(saved, fight)))} replace />;
  return (
    <main>
      <PageTitle />
      <PageContainer className="space-y-6 py-6">
        <p className="text-muted-foreground">{tabOf("/watch")?.lede}</p>
        <Player key={code.toUpperCase()} code={code.toUpperCase()} picks={picks} />
      </PageContainer>
    </main>
  );
}

interface PlayerProps {
  code: string;
  /** The picks part of the address, such as "raw=axe,ult=cw". */
  picks: string | undefined;
}

/** The player for the fight in the address. New picks or another role (H1 or H2) build the same
    fight again, with its own spots, at the same moment. The address follows the player: paused,
    it holds the moment, so a copied link opens the same place. */
function Player({ code, picks }: PlayerProps) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const role = useRoleStore((s) => s.role);
  const data = useFight();
  const link = useFightLink();
  /** The player's address for a fight code and picks, and the moment. */
  const player = (c: string, ch: Choices, at?: number): string => link(playerLink(data, c, ch, at));
  const speed = useSettingsStore((s) => s.speed);
  const setSpeed = useSettingsStore((s) => s.setSpeed);
  const setChoices = useSettingsStore((s) => s.setChoices);
  const [done, setDone] = useState(false);
  const linkChoices = useMemo(() => (picks ? parseChoices(data, picks) : data.fullFight.random), [data, picks]);
  const fight = useMemo(() => data.fullFight.build(role, code, linkChoices), [data, role, code, linkChoices]);
  const t = Number(params.get("t"));
  const startTime = Number.isFinite(t) && t > 0 ? Math.min(t, fight.end) : undefined;

  /** The same fight with new picks: the player builds it again at the same moment. They become
      your saved picks too. */
  function changePicks(next: Choices): void {
    setChoices(data.id, next);
    navigate({ pathname: player(code, next), search: params.toString() }, { replace: true });
  }
  /** Run this same fight on Challenge: Back from the run comes back here. */
  function handleRun(): void {
    const run: RunRequest = { code, choices: linkChoices };
    navigate(link("/challenge/run"), { state: { run } });
  }

  if (done)
    return (
      <WatchDone
        summary={fight.summary}
        onRun={handleRun}
        onWatch={() => {
          setDone(false);
          navigate(player(code, linkChoices), { replace: true });
        }}
      />
    );
  return (
    <FightScreen
      mode="watch"
      fight={fight}
      you={role}
      startTime={startTime}
      speed={speed}
      onSpeed={setSpeed}
      settings={<FightSettings code={code} choices={linkChoices} onChange={changePicks} />}
      onDone={() => setDone(true)}
      onPause={(at) => setParams(at === null ? {} : { t: String(Math.round(at * 10) / 10) }, { replace: true })}
      onNewFight={(at) => navigate(player(newCode(), linkChoices, at))}
    />
  );
}
