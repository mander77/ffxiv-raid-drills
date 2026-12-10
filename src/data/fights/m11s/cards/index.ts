// The quiz cards: the mechanics (Learn), and questions made from the timeline (Timeline).

import { timelineCards } from "../../../../lib/timelineCard";
import { ABILITIES } from "../abilities";
import { TIMELINE } from "../timeline";

export { LEARN_CARDS, LEARN_GROUPS } from "./learn";
/** The Timeline cards, which the engine builds from the timeline and the ability list. */
export const TIMELINE_CARDS = timelineCards(ABILITIES, TIMELINE);
