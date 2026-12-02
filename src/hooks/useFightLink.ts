// The address of each page in the fight you are on, for a component.
import { useCallback } from "react";
import { inFight } from "../lib/fightScope";
import { useFightScope } from "./useFightScope";

/** The address of a page in the fight you are on: link("/learn/k-sword"). */
export function useFightLink(): (path: string) => string {
  const { base } = useFightScope();
  return useCallback((path: string) => inFight(base, path), [base]);
}
