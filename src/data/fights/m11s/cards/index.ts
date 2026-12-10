// The quiz cards: the mechanics (Learn), and questions made from the timeline (the timeline cards, also on Learn).

import { timelineCards } from "../../../../lib/timelineCard";
import { ABILITIES } from "../abilities";
import { TIMELINE } from "../timeline";

export { LEARN_CARDS, LEARN_GROUPS } from "./learn";
/** The timeline cards, which the engine builds from the timeline and the ability list. */
export const TIMELINE_CARDS = timelineCards(ABILITIES, TIMELINE);
