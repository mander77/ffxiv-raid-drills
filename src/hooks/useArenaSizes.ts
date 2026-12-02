// The arena's sizes for the fight you are on, for a component.
import type { ArenaSizes } from "../data/fights/types";
import { useFight } from "./useFight";

/** The arena's sizes for the fight you are on. */
export const useArenaSizes = (): ArenaSizes => useFight().arena;
