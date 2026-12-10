// The Learn cards of Arena Split, Massive Meteor and Arcadion Avalanche.

import { byJobType } from "../../../../../lib/roles";
import { firstTower } from "../../mechanics/split";
import { AVALANCHE_RULE, FLATLINER_RULE, massiveRule } from "../../rules";
import { P3 } from "../../timeline";
import { type LearnGroup, mq } from "./shared";

/** Your end of the Flatliner lineup in words: "West (light party 1), south end of the lineup." */
const lineupLine = ({ side, end }: ReturnType<typeof firstTower>): string =>
  `${side === "west" ? "West (light party 1)" : "East (light party 2)"}, ${end} end of the lineup.`;

export const ARENA_SPLIT: LearnGroup = {
  name: "Arena Split",
  cards: [
    mq("k-split-side", 18, P3, "6:02", (role) => ({
      prompt: "Flatliner splits the arena. Where do you go?",
      options: [
        { t: lineupLine(firstTower(role)), correct: true },
        // The other end, then the other platform.
        { t: lineupLine({ ...firstTower(role), end: firstTower(role).end === "north" ? "south" : "north" }) },
        { t: lineupLine({ ...firstTower(role), side: firstTower(role).side === "west" ? "east" : "west" }) },
        { t: "Stay in the middle with the boss." },
      ],
      why: ["Hector No Buddies: light party 1 west, light party 2 east.", "Tanks and ranged go north, healers and melee south."],
      rule: FLATLINER_RULE,
    })),
    mq("k-split-kb", 19, P3, "6:29", () => ({
      prompt: "Arena Split towers: your tether's portal is on your side. Where do you get knocked?",
      options: [
        { t: "To the other platform, so the tether stretches.", correct: true },
        { t: "To the same platform." },
        { t: "Do not soak a tower." },
        { t: "Into the middle." },
      ],
      why: [
        "A tether ends on the platform across from its portal.",
        "Stand on the side of your tower facing the other platform.",
        "The tower knocks you straight across.",
      ],
      rule: [
        "Tether, portal on your side: get knocked across.",
        "Tether, portal already across: stay on your platform.",
        "No tether: stay, and land at the other end.",
      ],
    })),
    mq("k-split-fb", 19.1, P3, "6:35", () => ({
      prompt: "Fire Breath: you do NOT have a tether. What do you do?",
      options: [
        { t: "Go close to the boss to bait a Fire Breath.", correct: true },
        { t: "Stay at the far edge." },
        { t: "Stack with a tethered player." },
        { t: "Stand still." },
      ],
      why: [
        "Fire Breath marks the four closest players.",
        "The four players without tethers take it, so the tethered players do not get hit twice.",
      ],
      rule: ["No tether: go in and bait Fire Breath."],
    })),
    mq("k-split-corner", 19.2, P3, "6:44", () => ({
      prompt: "Lineup: you have a Fire Breath marker. Where do you stand?",
      options: [
        { t: "On the wall-side corner of your number waymark, out of the portal lines.", correct: true },
        { t: "At the platform edge." },
        { t: "Next to a tethered player." },
        { t: "In the middle of the platform." },
      ],
      why: [
        "The portal lines cover half of each platform, its whole length.",
        "A tether stretches across: a south portal means the north wall.",
        "Markers go to the waymark's corner nearest the wall.",
        "Take the corner on the side the portal lines leave safe.",
      ],
      rule: [
        "Tether: the wall away from your portal, out of the portal lines.",
        "Marker: the waymark's wall-side corner, out of the portal lines.",
      ],
    })),
    mq("k-split-towers23", 19.3, P3, "7:01", () => ({
      prompt: "Arena Split towers 2 and 3: which tower do you soak?",
      options: [
        { t: "The tower in the quadrant where you did your last tether or marker.", correct: true },
        { t: "Always your first tower." },
        { t: "The tower closest to the boss." },
        { t: "Any free tower." },
      ],
      why: ["You do the same mechanic again from where you ended.", "This keeps four players on each platform."],
      rule: ["Towers 2 and 3: the quadrant you ended in."],
    })),
    mq("k-massive", 20, P3, "7:25", (role) => ({
      prompt: "Massive Meteor: what is it?",
      options: [
        {
          t:
            "A five-hit stack on one player per platform. All four on the platform stack. " +
            byJobType(role, { Healer: "Mitigate and heal.", Melee: "Mitigate it.", Ranged: "Mitigate it.", Tank: "Mitigate it." }),
          correct: true,
        },
        { t: "A Tank Buster." },
        { t: "Spread markers." },
        { t: "A knockback only." },
      ],
      why: [
        "All four on the platform share the damage.",
        "Stack in close, at the middle of the platform's inner edge.",
        byJobType(role, {
          Healer: "Heal between the hits.",
          Melee: "Mitigate between the hits.",
          Ranged: "Mitigate between the hits.",
          Tank: "Mitigate between the hits.",
        }),
      ],
      rule: massiveRule(role),
    })),
    mq("k-slab", 21, P3, "7:39", () => ({
      prompt: "Arcadion Avalanche: the boss faces one platform. What do you do?",
      options: [
        { t: "Get knocked to the platform he is NOT facing. Then run to the side away from where he swings.", correct: true },
        { t: "Stay on the platform he faces." },
        { t: "Stand in the middle." },
        { t: "Get knocked to the platform he faces." },
      ],
      why: [
        "He grabs the platform he faces and kills every player on it.",
        "Then he turns and slams it down.",
        "The safe spot is on the side opposite his swing.",
      ],
      rule: AVALANCHE_RULE,
    })),
  ],
};
