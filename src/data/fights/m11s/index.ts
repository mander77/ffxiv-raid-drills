// M11S, The Tyrant (Savage), as the site reads it: one FightData built from the files in this
// folder. The files keep their own names and shapes; this file only joins them up.
import { finishFight, timelineCategories } from "../../../lib/fightBuild";
import type { FightData } from "../../../types";
import { ABILITIES, ENRAGE, PHASES } from "./abilities";
import {
  busterPieces,
  COMET_R,
  floorAttacks,
  HITBOX,
  MELEE_R,
  PLATFORM_X,
  PORTAL_OUT,
  SPLIT_HALF_W,
  TETHER_STRETCH,
  TORNADO_R,
  TOWER_R,
} from "./attacks";
import { LEARN_CARDS, LEARN_GROUPS, TIMELINE_CARDS } from "./cards";
import { DRILLS } from "./drills";
import { buildFight, CHOICE_ROWS, m11sChoices, RANDOM, TURN_AFTER } from "./fight";
import { FIGHT_INFO } from "./fightInfo";
import { LEARN_PICTURES } from "./pictures";
import { REFERENCE } from "./reference";
import { BOSSMOD, CACTBOT, SOURCES, WTFDIG } from "./sources";
import { TIMELINE } from "./timeline";

/** The three weapons, for the weapon order picks: each one's value and its name. */
const WEAPONS = [
  ["sword", "Sword"],
  ["axe", "Axe"],
  ["scythe", "Scythe"],
] as const;

export const M11S: FightData = {
  id: "m11s",
  info: FIGHT_INFO,
  links: { guide: WTFDIG, cactbot: CACTBOT, bossmod: BOSSMOD },
  sources: SOURCES,
  arena: {
    hitbox: HITBOX,
    melee: MELEE_R,
    tower: TOWER_R,
    tornado: TORNADO_R,
    rockR: COMET_R,
    split: { platformX: PLATFORM_X, halfWidth: SPLIT_HALF_W, portalOut: PORTAL_OUT, tetherStretch: TETHER_STRETCH },
  },
  drills: DRILLS,
  learnCards: LEARN_CARDS,
  learnGroups: LEARN_GROUPS,
  hero: { card: "k-raw-first", label: "Raw Steel Trophy on the arena: your spot is the green area" },
  pictures: LEARN_PICTURES,
  timelineCards: TIMELINE_CARDS,
  timeline: TIMELINE,
  timelineNote: "Times are from the cactbot fight timeline. Some phase 1 times move by a second or two with the axe or scythe opener.",
  reference: REFERENCE,
  phases: PHASES,
  abilities: ABILITIES,
  timelineCategories: (row) => timelineCategories(ABILITIES, TIMELINE, row),
  enrage: ENRAGE,
  fullFight: {
    random: RANDOM,
    rows: CHOICE_ROWS.map((r) => (r.key === "set1" || r.key === "set2" ? { ...r, order: WEAPONS } : r)),
    help: "Pick a part to practice it on purpose. For a weapon order, press Set order, then drag the cards into the order the boss takes them.",
    clean: m11sChoices,
    build: (role, code, choices) => finishFight(buildFight(role, code, m11sChoices(choices)), role, M11S),
    turnAfter: TURN_AFTER,
    // At the pull the boss faces the MT, north: the static pulls him there (the owner, 2026-12-14).
    pullFacing: 0,
    busterPieces,
    floorAttacks,
  },
};
