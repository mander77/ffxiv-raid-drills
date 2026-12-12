import { useEffect } from "react";
import { type Round, type RoundTab, roundOf, useProgressStore } from "../stores/progress";
import { useRoleStore } from "../stores/role";
import { useFight } from "./useFight";

/** The round on a tab that counts one (Learn or Practice), in the fight you are on, for your role. */
export interface RoundOnTab {
  round: Round;
  /** Count an answer to the card or mechanic `id`. */
  record: (id: string, correct: boolean) => void;
  /** End the round: its score shows. */
  finish: () => void;
  /** Start a new round, from the first card or mechanic. */
  newRound: () => void;
}

/** The round on `tab`, which remembers `current` (the card or mechanic open now), so the tab opens
    on it again. `current` is undefined while none is open. */
export function useRound(tab: RoundTab, current: string | undefined): RoundOnTab {
  const fightId = useFight().id;
  const role = useRoleStore((s) => s.role);
  const round = useProgressStore((s) => roundOf(s, fightId, tab));
  const record = useProgressStore((s) => s.record);
  const visit = useProgressStore((s) => s.visit);
  const finish = useProgressStore((s) => s.finish);
  const newRound = useProgressStore((s) => s.newRound);

  // Keep the store in step with the address: the card or mechanic it opens is the round's current one.
  useEffect(() => {
    if (current) visit(fightId, tab, current);
  }, [current, fightId, tab, visit]);

  return {
    round,
    record: (id, correct) => record({ fightId, role, id, correct, tab }),
    finish: () => finish(fightId, tab),
    newRound: () => newRound(fightId, tab),
  };
}
