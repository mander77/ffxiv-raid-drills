// The fight you are on, for a component.
import { useContext } from "react";
import { FightDataContext } from "../lib/fightScope";
import type { FightData } from "../types";

/** The data of the fight you are on. FightGate loads it before any fight page draws, so it is
    there on every page of a fight; anywhere else this throws. */
export function useFight(): FightData {
  const fight = useContext(FightDataContext);
  if (!fight) throw new Error("useFight needs a fight: draw the component inside FightGate or a FightDataContext");
  return fight;
}
