// Every icon the site's own components use, named by what it means. A component imports its icons
// from here, never from lucide-react, so each icon is chosen once and changes in one place. The
// shadcn/ui components in ui/ are the exception: they import from lucide-react themselves, as the
// shadcn CLI writes them.
//
// The icons come from lucide (lucide-react). An icon lucide does not have is drawn here in its
// style with its createLucideIcon, so it takes the same size, stroke and colour as the others.
// Each one is a named export, never a lookup by a string, so the bundle keeps only the icons in
// use (lucide is tree-shaken), and an icon is passed as a component (icon={ResetIcon}), as
// shadcn/ui asks.
//
// The rules the icons follow (the owner's), so a new icon reads the same way as the others:
//
// What a shape means
// 1. A ring is a spot on the floor (the spot a bait leaves, a puddle). A tower is a column standing
//    in its ring.
// 2. A filled dot is a player, in the highlight colour (--count in app.css), as the number of
//    players is (rule 9): what stands for players stands out the same way.
// 3. Chevrons are a hit from the boss, running down the line toward the players (a line stack, a
//    wild charge).
// 4. Arrows are a move the players make themselves (spread, a dodge, a stack coming together, puddles
//    dropped in a row, a tether pulled apart or kept close).
// 5. A knockback is a burst (where it comes from) and a wide, hollow arrow (the push), never a thin
//    arrow: you do not move yourself. A knockback tower is that wide, hollow arrow bursting up out
//    of a tower's ring, with the number of players who soak it inside.
// 6. Players lined up are dots in a row (a line stack). A tank who takes the first hit for the
//    others is the tank's shield in the first player's place (a wild charge).
// 7. A shield is a tank: a tank buster, or a tank tower (a tower shaped like the shield).
// 8. A clock is timing: something you see now and act on later (look ahead).
// 9. Every stack has arrows from the corners into the middle. The middle says how many: 2 (pairs),
//    4 (light parties, or the four on a platform), R (the job types decide). The whole party's stack has no number, so its arrows
//    meet close in the middle: the inverse of spread. A shared
//    tank buster's shield takes a number the same way, and so does a tower's column: how many
//    players soak it (Drill.soak). The number is in the body font, bold, in the highlight colour
//    (--count in app.css), so it stands out (MechanicIcon draws it).
// 10. When an icon has a direction, the boss is at the top and the hit runs down, away from it.
//
// How an icon is drawn
// 11. Lucide's style: a 24 by 24 grid, a 2 pixel stroke, round ends and corners. Use a lucide icon
//    when one says it; otherwise draw one here with lucide's createLucideIcon.
// 12. Few lines, about five, eight at most: a mechanic's icon must read at 24 pixels in its square
//    on the list. Check it there, in the browser, in light and dark mode, before you keep it.
// 13. Every icon here is on the styles page (/styles, StylesPage) with what it means; a test fails
//    when one is missing. The page shows them side by side, large and at their real size.
//
// The ability categories
// 14. A category icon says what kind of hit a row of the timeline is, so a player tells the
//    categories apart by shape, not only by colour (CategoryIcons draws them). It is drawn in one
//    colour, its category's, with its players as dots in that same colour, so it reads beside a
//    name at 16 pixels. It reuses a meaning above where one fits: chevrons are the boss's hit
//    (rule 3), a shield is a tank (rule 7), a ring is a spot on the floor (rule 1).
import { createLucideIcon, type IconNode } from "lucide-react";

export type { LucideIcon } from "lucide-react";

/* ---------- answers ---------- */

export {
  // A correct answer or step: a check mark.
  Check as CorrectIcon,
  // The last answer was correct: a check mark in a circle.
  CircleCheck as CorrectAnswerIcon,
  // The last answer was incorrect: a cross in a circle.
  CircleX as IncorrectAnswerIcon,
  // The rule of a mechanic: a light bulb.
  Lightbulb as RuleIcon,
  // An incorrect answer or step: a cross.
  X as IncorrectIcon,
} from "lucide-react";

/* ---------- moving on ---------- */

export {
  // Go back to the mechanic before.
  ArrowLeft as PreviousMechanicIcon,
  // Go on to the next mechanic.
  ArrowRight as NextMechanicIcon,
  // The card before, on Learn and Timeline.
  ChevronLeft as PreviousCardIcon,
  // The card after, on Learn and Timeline.
  ChevronRight as NextCardIcon,
  // Start the same thing again: Reset in Practice, Start over in Watch's player.
  RotateCcw as ResetIcon,
} from "lucide-react";

/* ---------- the player (Watch) ---------- */

export {
  // Open a menu of choices, such as the speed.
  ChevronDown as OpenMenuIcon,
  // A handle to drag a row into another place.
  GripVertical as DragHandleIcon,
  // Pause the fight clock.
  Pause as PauseIcon,
  // Play the fight clock.
  Play as PlayIcon,
  // The settings, such as the pattern picks.
  Settings2 as SettingsIcon,
  // A new fight with new random parts.
  Shuffle as NewFightIcon,
} from "lucide-react";

/* ---------- the header ---------- */

export {
  // The choice that is picked in a menu.
  Check as PickedIcon,
  // Open the list of tabs, on a phone: three lines.
  Menu as TabMenuIcon,
  // Dark mode.
  Moon as DarkModeIcon,
  // Share the address of the page.
  Share as ShareIcon,
  // Light mode.
  Sun as LightModeIcon,
} from "lucide-react";

/* ---------- the tabs (Home's Start Here cards) ---------- */

export {
  // Watch: a play button, the whole fight played for you.
  CirclePlay as WatchTabIcon,
  // The Cheat Sheet: a list on a clipboard, everything on one page.
  ClipboardList as CheatSheetTabIcon,
  // Practice: footprints, walking to where you stand.
  Footprints as PracticeTabIcon,
  // Learn: a question in a speech bubble, a quiz card.
  MessageCircleQuestionMark as LearnTabIcon,
  // Challenge: crossed swords, the whole fight under test.
  Swords as ChallengeTabIcon,
} from "lucide-react";

/* ---------- the kinds of mechanic (see MechanicIcon) ---------- */

/** A player's dot: filled, in the highlight colour (rule 2). A class wins over the icon's own
    stroke colour, so the dot keeps its colour wherever the icon is drawn. */
const PLAYER = "fill-count stroke-count";

export {
  // Spread out: arrows out to the corners.
  Expand as SpreadIcon,
  // Look ahead: a clock that turns back.
  History as LookAheadIcon,
  // A party stack: arrows in from the corners to the middle, the inverse of spread.
  Shrink as PartyStackIcon,
} from "lucide-react";

/** A stack: four arrows from the corners, the players coming together, with the middle left open
    for the number of players in the stack (MechanicIcon puts it there). */
export const StackIcon = createLucideIcon("stack", [
  ["path", { d: "m1 1 5 5", key: "northwest" }],
  ["path", { d: "M6 2v4H2", key: "northwest-head" }],
  ["path", { d: "m23 1-5 5", key: "northeast" }],
  ["path", { d: "M18 2v4h4", key: "northeast-head" }],
  ["path", { d: "m1 23 5-5", key: "southwest" }],
  ["path", { d: "M6 22v-4H2", key: "southwest-head" }],
  ["path", { d: "m23 23-5-5", key: "southeast" }],
  ["path", { d: "M18 22v-4h4", key: "southeast-head" }],
]);

/** The hit running down a line: three chevrons on the left. */
const LINE_HIT: IconNode = [
  ["path", { d: "m2 3 4 4 4-4", key: "hit-top" }],
  ["path", { d: "m2 9 4 4 4-4", key: "hit-middle" }],
  ["path", { d: "m2 15 4 4 4-4", key: "hit-bottom" }],
];

/** A line stack: the hit running down the line, beside the players lined up in it. */
export const LineStackIcon = createLucideIcon("line-stack", [
  ...LINE_HIT,
  ["circle", { cx: "17", cy: "5", r: "2", className: PLAYER, key: "first" }],
  ["circle", { cx: "17", cy: "12", r: "2", className: PLAYER, key: "second" }],
  ["circle", { cx: "17", cy: "19", r: "2", className: PLAYER, key: "third" }],
]);

/** A wild charge: a line stack whose first player is a tank, who takes the first, biggest hit for
    the others behind: a player behind a shield, as on the tank buster (rule 7), in the highlight
    colour. The shield is an outline with a thinner stroke, so its shape reads at list size. */
export const WildChargeIcon = createLucideIcon("wild-charge", [
  ...LINE_HIT,
  [
    "path",
    {
      d: "M17 1c1.4 1 2.9 1.5 4.5 1.5v3.2c0 2.8-2 4.4-4.5 5.3-2.5-.9-4.5-2.5-4.5-5.3V2.5c1.6 0 3.1-.5 4.5-1.5z",
      className: "stroke-count",
      strokeWidth: 1.5,
      key: "tank-shield",
    },
  ],
  ["circle", { cx: "17", cy: "5.6", r: "1.2", className: "fill-count stroke-none", key: "tank" }],
  ["circle", { cx: "17", cy: "15", r: "1.8", className: PLAYER, key: "second" }],
  ["circle", { cx: "17", cy: "20.8", r: "1.8", className: PLAYER, key: "third" }],
]);

/** A bait: you are the target, a player (a filled dot) in a crosshair, and you bring the hit to
    where it should go. Lucide's LocateFixed, with the player filled in. */
export const BaitIcon = createLucideIcon("bait", [
  ["circle", { cx: "12", cy: "12", r: "7", key: "crosshair" }],
  ["circle", { cx: "12", cy: "12", r: "2.5", className: PLAYER, key: "player" }],
  ["path", { d: "M12 2v3", key: "north" }],
  ["path", { d: "M12 19v3", key: "south" }],
  ["path", { d: "M2 12h3", key: "west" }],
  ["path", { d: "M19 12h3", key: "east" }],
]);

/** A puddle drop sequence: three puddle spots on the floor (rings), each with the player who baits
    it (a filled dot), and the curved arrow of the player walking on as they drop them. The dot has
    no stroke, so a gap shows between it and its ring at list size. */
export const PuddleDropIcon = createLucideIcon("puddle-drop", [
  ["circle", { cx: "4.4", cy: "19.6", r: "3.2", key: "first" }],
  ["circle", { cx: "4.4", cy: "19.6", r: "1.4", className: "fill-count stroke-none", key: "first-player" }],
  ["circle", { cx: "12", cy: "14.6", r: "3.2", key: "second" }],
  ["circle", { cx: "12", cy: "14.6", r: "1.4", className: "fill-count stroke-none", key: "second-player" }],
  ["circle", { cx: "19.6", cy: "9.6", r: "3.2", key: "third" }],
  ["circle", { cx: "19.6", cy: "9.6", r: "1.4", className: "fill-count stroke-none", key: "third-player" }],
  ["path", { d: "M3 11C5 6 9 4 14 4", key: "walk" }],
  ["path", { d: "m11 1 3 3-3 3", key: "walk-head" }],
]);

/** A knockback: a burst at the top left, where it comes from, and the wide arrow that throws the
    player (a filled dot) down and away. */
export const KnockbackIcon = createLucideIcon("knockback", [
  ["path", { d: "M7.14 0.95 7.58 4.05", key: "burst-east" }],
  ["path", { d: "m3.16 3.16 2.21 2.21", key: "burst-middle" }],
  ["path", { d: "M0.95 7.14 4.05 7.58", key: "burst-south" }],
  ["path", { d: "m9.35 6.7 3.53 3.53 2.66-2.65v7.96H7.58l2.65-2.66L6.7 9.35z", key: "push" }],
  ["circle", { cx: "19", cy: "19", r: "3", className: PLAYER, key: "player" }],
]);

/** A tower: a wide column standing in its ring on the floor, with room inside for the number of
    players who soak it (MechanicIcon puts it there). */
export const TowerIcon = createLucideIcon("tower", [
  ["ellipse", { cx: "12", cy: "20", rx: "11", ry: "3", key: "ring" }],
  ["path", { d: "M3.5 20 5 4h14l1.5 16", key: "column" }],
]);

/** A tank tower: a tower shaped like the tank buster's shield, its tip standing in the tower's
    ring. The number of players who soak it goes inside the shield (MechanicIcon puts it there). */
export const TankTowerIcon = createLucideIcon("tank-tower", [
  ["ellipse", { cx: "12", cy: "20", rx: "11", ry: "3", key: "ring" }],
  ["path", { d: "M12 20c-4.5-1.8-8-4.5-8-9.5V4.5c2.5 0 5.5-1.2 8-3.2 2.5 2 5.5 3.2 8 3.2v6c0 5-3.5 7.7-8 9.5", key: "shield" }],
]);

/** A knockback tower: a wide, hollow arrow bursting up out of the tower's ring, its head curved and
    its barbs swept back, since you soak it and it throws you. The number of players who soak it
    goes inside the arrow (MechanicIcon puts it there). */
export const KnockbackTowerIcon = createLucideIcon("knockback-tower", [
  ["ellipse", { cx: "12", cy: "20", rx: "11", ry: "3", key: "ring" }],
  ["path", { d: "M5.5 20 7 9.5 1.5 11.5C5.5 7.5 9.5 4 12 1c2.5 3 6.5 6.5 10.5 10.5L17 9.5l1.5 10.5", key: "arrow" }],
]);

/** Chains: two players (filled dots) joined by a tether, and the arrow of their moving
    apart to stretch it. */
export const ChainsIcon = createLucideIcon("chains", [
  ["circle", { cx: "5", cy: "17", r: "3", className: PLAYER, key: "west-player" }],
  ["circle", { cx: "19", cy: "17", r: "3", className: PLAYER, key: "east-player" }],
  ["path", { d: "M8 17h8", key: "tether" }],
  ["path", { d: "M3 7h18", key: "apart" }],
  ["path", { d: "m6 4-3 3 3 3", key: "apart-west" }],
  ["path", { d: "m18 4 3 3-3 3", key: "apart-east" }],
]);

/** A pair tether: two players (filled dots) joined by a short tether, and the arrows of their
    staying close as they move: the inverse of Chains, its arrows pointing in. */
export const PairTetherIcon = createLucideIcon("pair-tether", [
  ["circle", { cx: "5", cy: "17", r: "3", className: PLAYER, key: "west-player" }],
  ["circle", { cx: "19", cy: "17", r: "3", className: PLAYER, key: "east-player" }],
  ["path", { d: "M8 17h8", key: "tether" }],
  ["path", { d: "M3 7h7", key: "close-west" }],
  ["path", { d: "m7 4 3 3-3 3", key: "close-west-head" }],
  ["path", { d: "M21 7h-7", key: "close-east" }],
  ["path", { d: "m17 4-3 3 3 3", key: "close-east-head" }],
]);

/** The shield of a tank buster: lucide's Shield. */
const SHIELD: IconNode = [
  [
    "path",
    {
      d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
      key: "shield",
    },
  ],
];

/** A tank buster: a player (a filled dot) behind a shield. */
export const TankBusterIcon = createLucideIcon("tank-buster", [
  ...SHIELD,
  ["circle", { cx: "12", cy: "12", r: "3", className: PLAYER, key: "player" }],
]);

/** A shared tank buster: the shield, with the middle left open for the number of tanks who share
    it (MechanicIcon puts it there), as a stack does. */
export const SharedTankBusterIcon = createLucideIcon("shared-tank-buster", SHIELD);

/** Proteans: the players (filled dots) on their eight clock spots, in a ring around the boss's
    spot (a ring, rule 1), each taking their own protean cone. */
export const ProteanIcon = createLucideIcon("protean", [
  ["circle", { cx: "12", cy: "12", r: "2.5", key: "boss" }],
  ...Array.from({ length: 8 }, (_x, k): IconNode[number] => {
    const a = (k * Math.PI) / 4;
    return [
      "circle",
      { cx: (12 + 9 * Math.sin(a)).toFixed(2), cy: (12 - 9 * Math.cos(a)).toFixed(2), r: "1.4", className: PLAYER, key: `spot-${k}` },
    ];
  }),
]);

/** A dodge sequence: a player (a filled dot) and the path they take, turning, to an arrow: several
    moves in order. */
export const DodgeSequenceIcon = createLucideIcon("dodge-sequence", [
  ["circle", { cx: "4", cy: "5", r: "2.5", className: PLAYER, key: "player" }],
  ["path", { d: "M7 5h10a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h14", key: "path" }],
  ["path", { d: "m18 14 3 3-3 3", key: "path-head" }],
]);

/* ---------- the ability categories (see CategoryIcons) ---------- */

/** A player in a category icon: a dot filled in the icon's own colour (rule 14). */
const SAME_COLOUR_DOT = "fill-current stroke-none";

export {
  // Avoidable AoE: an AoE on the floor (a ring) and the arrow of you moving out of it.
  CircleArrowOutUpRight as AvoidableAoeIcon,
  // Targeted AoE: a crosshair, an AoE aimed at a player.
  Crosshair as TargetedAoeIcon,
  // Positioning: a map pin, a spot to stand on.
  MapPin as PositioningIcon,
  // Mechanic: a puzzle piece, something to solve.
  Puzzle as MechanicCategoryIcon,
  // Enrage: a skull, the end of the fight.
  Skull as EnrageIcon,
} from "lucide-react";

/** Raid Damage: two chevrons, the boss's hit, coming down on the whole party, three players in a row. */
export const RaidDamageIcon = createLucideIcon("raid-damage", [
  ["path", { d: "m3 3 9 5 9-5", key: "hit-top" }],
  ["path", { d: "m3 9 9 5 9-5", key: "hit-bottom" }],
  ["circle", { cx: "5", cy: "20", r: "2", className: SAME_COLOUR_DOT, key: "west" }],
  ["circle", { cx: "12", cy: "20", r: "2", className: SAME_COLOUR_DOT, key: "middle" }],
  ["circle", { cx: "19", cy: "20", r: "2", className: SAME_COLOUR_DOT, key: "east" }],
]);

/** Tank Damage: a player behind a shield, as on the Tank Buster, all in the icon's own colour. */
export const TankDamageIcon = createLucideIcon("tank-damage", [
  ...SHIELD,
  ["circle", { cx: "12", cy: "12", r: "3", className: SAME_COLOUR_DOT, key: "player" }],
]);
