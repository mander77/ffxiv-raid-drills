// The rules of the Watch tab's address, as plain functions: the picks in a link, the address of
// the player for a fight and a moment, and the address that opens one Practice mechanic in it.
import type { ChoiceRow, Choices, FightData, Role } from "../types";

/** For a link: "raw=axe,ult=cw", in the order of the rows. Choices left on "random" are left out. */
export const choicesText = (rows: readonly ChoiceRow[], c: Choices): string =>
  rows
    .filter((r) => c[r.key] !== undefined && c[r.key] !== "random")
    .map((r) => `${r.key}=${c[r.key]}`)
    .join(",");

/** The choices in a link's text, checked by the fight's `clean`. */
export const parseChoices = (fight: FightData, text: string): Choices =>
  fight.fullFight.clean(Object.fromEntries(text.split(",").map((p) => p.split("="))));

/** A moment of the fight as the address's `?t=` value: seconds, to a tenth. */
export const momentText = (t: number): string => String(Math.round(t * 10) / 10);

/** The address of the player for a fight, after the fight's base: its code, its picks (when any
    is set) and the moment. */
export function playerLink(fight: FightData, code: string, choices: Choices, t?: number): string {
  const picks = choicesText(fight.fullFight.rows, choices);
  return `/watch/${code}${picks ? `/${picks}` : ""}${t ? `?t=${momentText(t)}` : ""}`;
}

/** The picks to try, in turn, for a fight that holds one mechanic: your own picks first, then
    your picks with one pick set to each of its values, then every other pick on random with one
    pick set. A mechanic that only some values of a pick bring (Ecliptic Stampede's puddles)
    turns up in the second or the third. */
function picksToTry(data: FightData, mine: Choices): Choices[] {
  const { rows, random } = data.fullFight;
  const oneSet = (base: Choices): Choices[] =>
    rows.flatMap((r) => r.options.map(([value]) => ({ ...base, [r.key]: value })).filter((c) => c[r.key] !== base[r.key]));
  return [mine, ...oneSet(mine), ...oneSet(random)];
}

/** The player's address for a fight with Practice mechanic `drill` in it, paused where the
    mechanic shows on the arena: built from `code`, with your picks when the mechanic is in that
    fight, or with the first change to them that brings it. Undefined when no fight tried has it.
    It builds fights, so call it from a click, not while drawing. */
export function mechanicLink(data: FightData, role: Role, drill: string, code: string, mine: Choices): string | undefined {
  for (const choices of picksToTry(data, mine)) {
    const seg = data.fullFight.build(role, code, choices).segs.find((s) => s.drills.includes(drill));
    if (seg) return playerLink(data, code, choices, seg.from);
  }
  return undefined;
}
