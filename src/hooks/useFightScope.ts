// The fight scope: the fight in the address, for a component.
import { useContext } from "react";
import { FightContext, type FightScope } from "../lib/fightScope";

/** The fight scope: the fight (or null on an address that names none, when there are several)
    and the base of its addresses. */
export const useFightScope = (): FightScope => useContext(FightContext);
