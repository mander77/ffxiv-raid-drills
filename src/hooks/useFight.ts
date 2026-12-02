// The fight you are on, for a component.
import type { FightData } from "../data/fights/types";
import { useFightScope } from "./useFightScope";

/** The fight you are on. The pages that read it only open once a fight is known (FightGate), so
    it is never null there. */
export function useFight(): FightData {
  const { fight } = useFightScope();
  if (!fight) throw new Error("useFight needs a fight in the address");
  return fight;
}
