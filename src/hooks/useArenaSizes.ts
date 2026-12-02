// The arena's sizes for the fight you are on, for a component.
import { FIGHTS } from "../data/fights";
import type { ArenaSizes } from "../data/fights/types";
import { useFightScope } from "./useFightScope";

/** The arena's sizes for the fight you are on. A page with no fight (the styles page, with more
    than one fight) draws with the first fight's sizes. */
export const useArenaSizes = (): ArenaSizes => (useFightScope().fight ?? FIGHTS[0]).arena;
