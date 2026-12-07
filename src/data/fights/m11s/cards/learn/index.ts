// The Learn cards: one quiz card per mechanic question, one file per area of the fight.

import type { QuizItem } from "../../../../../types";
import { DANCE } from "./dance";
import { ECLIPTIC, HEARTBREAK } from "./ecliptic";
import { METEORAIN } from "./meteorain";
import { CHARYBDISTOPIA } from "./others";
import type { LearnGroup } from "./shared";
import { ARENA_SPLIT } from "./split";
import { ORBITAL_OMEN, VOID_STARDUST } from "./void";
import { WALL_OF_FIRE } from "./wall";
import { RAW_STEEL, ULTIMATE, WEAPONS } from "./weapons";

/** Every mechanic's cards, in the order of the chips over a card. */
const GROUPS: LearnGroup[] = [
  RAW_STEEL,
  WEAPONS,
  VOID_STARDUST,
  DANCE,
  CHARYBDISTOPIA,
  ULTIMATE,
  WALL_OF_FIRE,
  ORBITAL_OMEN,
  METEORAIN,
  ARENA_SPLIT,
  ECLIPTIC,
  HEARTBREAK,
];

/** Every Learn card, in fight order. */
export const LEARN_CARDS: QuizItem[] = GROUPS.flatMap((g) => g.cards).sort((a, b) => a.order - b.order);

/** The Learn cards by mechanic, for the chips over a card. */
export const LEARN_GROUPS: Array<{ name: string; ids: string[] }> = GROUPS.map((g) => ({
  name: g.name,
  ids: g.cards.map((c) => c.id),
}));
