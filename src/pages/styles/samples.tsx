// The styles page's samples: what each category, mechanic kind, icon, weapon, arena piece, attack
// and answer style means, each with the site's own component or piece that shows it.

import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PortalEdge } from "../../components/arena/PortalEdge";
import { Shape } from "../../components/arena/Shape";
import { Tether } from "../../components/arena/Tether";
import type { Weapon } from "../../components/arena/Weapon";
import {
  ChallengeTabIcon,
  CheatSheetTabIcon,
  DarkModeIcon,
  DragHandleIcon,
  LearnTabIcon,
  LightModeIcon,
  type LucideIcon,
  NewFightIcon,
  NextCardIcon,
  NextMechanicIcon,
  OpenMenuIcon,
  PauseIcon,
  PickedIcon,
  PlayIcon,
  PracticeTabIcon,
  PreviousCardIcon,
  PreviousMechanicIcon,
  ResetIcon,
  SettingsIcon,
  ShareIcon,
  TabMenuIcon,
  WatchTabIcon,
} from "../../components/icons";
import { LastAnswer } from "../../components/LastAnswer";
import { PromptBar } from "../../components/PromptBar";
import { AnswerButton } from "../../components/quiz/AnswerButton";
import { RuleBox } from "../../components/RuleBox";
import { StepChips } from "../../components/StepChips";
import { Tally } from "../../components/Tally";
import { standardAttacks } from "../../lib/attacks";
import type { Category, DrillKind, Overlay, Point } from "../../types";

/** What each ability category means, for its card. */
export const CATEGORY_MEANING: Record<Category, string> = {
  raid: "The whole party takes a hit.",
  tank: "A hit on the tanks.",
  spot: "Go to your spot.",
  dodge: "An AoE on the floor: move out of it.",
  target: "An AoE aimed at players.",
  mech: "The boss starts a mechanic.",
  enrage: "The boss ends the fight.",
};

/** The kinds of mechanic in groups, so related icons sit side by side. Every kind is in one group
    (a test checks the page names each kind once). */
export const KIND_GROUPS: readonly { title: string; kinds: readonly DrillKind[] }[] = [
  { title: "Spread and Stacks", kinds: ["spread", "stack", "pairStack", "lightPartyStack", "platformStack", "roleStack"] },
  { title: "Lines From the Boss", kinds: ["lineStack", "wildCharge"] },
  { title: "Towers", kinds: ["tower", "towerKnockback", "tankTower"] },
  { title: "Tethers", kinds: ["chains", "pairTether"] },
  { title: "Tank Busters", kinds: ["tankBuster", "sharedTankBuster"] },
  { title: "Your Spot", kinds: ["bait", "protean", "knockback"] },
  { title: "Order and Timing", kinds: ["sequence", "puddles", "later"] },
];

/** An icon of the site's buttons and signs, with its name and what it means. */
export interface InterfaceIcon {
  icon: LucideIcon;
  name: string;
  meaning: string;
}

/** The icons of the buttons and signs, grouped as icons.tsx groups them. */
export const INTERFACE_GROUPS: readonly { title: string; icons: readonly InterfaceIcon[] }[] = [
  {
    title: "Moving On",
    icons: [
      { icon: PreviousMechanicIcon, name: "Previous Mechanic", meaning: "Go back to the mechanic before." },
      { icon: NextMechanicIcon, name: "Next Mechanic", meaning: "Go on to the next mechanic." },
      { icon: PreviousCardIcon, name: "Previous Card", meaning: "The card before, on Learn and Timeline." },
      { icon: NextCardIcon, name: "Next Card", meaning: "The card after, on Learn and Timeline." },
      { icon: ResetIcon, name: "Reset", meaning: "Start the same thing again: Reset, or Start over." },
    ],
  },
  {
    title: "The Player",
    icons: [
      { icon: PlayIcon, name: "Play", meaning: "Play the fight clock." },
      { icon: PauseIcon, name: "Pause", meaning: "Pause the fight clock." },
      { icon: NewFightIcon, name: "New Fight", meaning: "A new fight with new random parts." },
      { icon: SettingsIcon, name: "Settings", meaning: "The settings, such as the pattern picks." },
      { icon: OpenMenuIcon, name: "Open Menu", meaning: "Open a menu of choices, such as the speed." },
      { icon: DragHandleIcon, name: "Drag Handle", meaning: "Drag a row into another place." },
    ],
  },
  {
    title: "The Header",
    icons: [
      { icon: TabMenuIcon, name: "Tabs", meaning: "Open the list of tabs, on a phone." },
      { icon: ShareIcon, name: "Share", meaning: "Copy the address of the page." },
      { icon: LightModeIcon, name: "Light Mode", meaning: "Switch to light mode." },
      { icon: DarkModeIcon, name: "Dark Mode", meaning: "Switch to dark mode." },
      { icon: PickedIcon, name: "Picked", meaning: "The choice that is picked in a menu." },
    ],
  },
  {
    title: "The Tabs",
    icons: [
      { icon: WatchTabIcon, name: "Watch", meaning: "Press play: Watch, the fight played for you, on its Start Here card." },
      { icon: LearnTabIcon, name: "Learn", meaning: "A question card: Learn, on its Start Here card." },
      { icon: PracticeTabIcon, name: "Practice", meaning: "Walk to where you stand: Practice, on its Start Here card." },
      { icon: ChallengeTabIcon, name: "Challenge", meaning: "The whole fight under test: Challenge, on its Start Here card." },
      { icon: CheatSheetTabIcon, name: "Cheat Sheet", meaning: "Everything on one page: the Cheat Sheet, on its Start Here card." },
    ],
  },
];

/** The boss's weapons, as the arena draws them in his hand: only the icon, in the middle of a small
    piece of the arena. A held weapon ignores the turn (ux, uy, dx, dy) a scythe on the floor needs. */
export const WEAPONS: readonly { overlay: ComponentProps<typeof Weapon>["overlay"]; name: string; meaning: string }[] = [
  { overlay: { t: "axe", x: 50, y: 50, held: true }, name: "Axe", meaning: "Two half-moon heads on a long handle." },
  {
    overlay: { t: "scythe", x: 50, y: 50, ux: 1, uy: 0, dx: 0, dy: 0, held: true },
    name: "Scythe",
    meaning: "A long curved blade on a bent handle.",
  },
  {
    overlay: { t: "sword", x: 50, y: 50, held: true },
    name: "Sword",
    meaning: "A wide blade, point down, with a crossguard and a round pommel.",
  },
];

/** The standard attacks, drawn on an arena 40 yalms across (BossMod's ArenaBoundsSquare(20), as in
    M11S and M10S). The sizes below are examples, the app's choice, not any fight's attack. */
const EXAMPLE = standardAttacks(20);
export const MID: Point = [50, 50];

/** A line or a piece on the arena: its name, what it means and its picture. A marker on a player
    or a line stack also lists the mechanics that draw it (`drawnBy`). */
export interface ArenaLine {
  name: string;
  meaning: string;
  piece: ReactNode;
  drawnBy?: (o: Overlay) => boolean;
}

/** Lines and pieces on the arena that look alike at a glance, each on a small piece of floor. A
    guide is a move; a tether ties a player to a portal; a marker sits on a player; a line stack is
    a line you stand in. The tether runs from a portal at the left to the right, short or long
    enough to be stretched (TETHER_STRETCH is 120 units). */
export const ARENA_LINES: readonly ArenaLine[] = [
  {
    name: "Guide",
    meaning: "A move: where you go, or where a knockback sends you. Thin white dashes.",
    piece: <Shape overlay={{ t: "guide", x: 4, y: 10, x2: 56, y2: 10 }} />,
  },
  {
    name: "Boss Turn",
    meaning: "The way the boss turns: a bright blue arrow on a dark outline, around him.",
    piece: <Shape overlay={{ t: "turn", x: 30, y: 17, r: 9, from: 270, to: 450 }} />,
  },
  {
    name: "Tether",
    meaning: "A tether from its portal to a player, not long enough yet: red.",
    piece: <Tether portal={[4, 10]} to={[56, 10]} stretched={false} />,
  },
  {
    name: "Stretched Tether",
    meaning: "A tether at least 48 yalms long (BossMod's estimate): blue.",
    piece: <Tether portal={[4, 10]} to={[56, 10]} stretched />,
  },
  {
    name: "Another Player's Tether",
    meaning: "Another player's tether, red or blue the same way: thinner and lighter, so yours reads first.",
    piece: <Tether portal={[4, 10]} to={[56, 10]} stretched other />,
  },
  {
    name: "Portal",
    meaning:
      "Where a tether or a portal line starts, outside the wall. A portal line runs from its portal along the whole platform. Orbital Omen's portals carry a number.",
    piece: <Shape overlay={{ t: "portal", x: 30, y: 10, vert: false }} />,
  },
  {
    name: "Your Portal, Off the Picture",
    meaning:
      "Your tether's portal is past the edge of the picture: a portal at the edge, where your tether leaves it. N or S is the half the portal is in.",
    piece: (
      <>
        <Tether portal={[-20, 10]} to={[56, 10]} stretched />
        <PortalEdge at={[6, 10]} half="south" />
      </>
    ),
  },
  {
    name: "Stack Marker",
    meaning: "The stack goes on this player: stack with them. The number is how many times it hits.",
    piece: (
      <>
        <Shape overlay={{ t: "mark", x: 30, y: 9, label: "H1", jobType: "H" }} />
        <Shape overlay={{ t: "stackMark", x: 30, y: 9, n: 1 }} />
      </>
    ),
    drawnBy: (o) => o.t === "stackMark",
  },
  {
    name: "Spread Marker",
    meaning: "The attack goes off on this player: keep it away from the others.",
    piece: (
      <>
        <Shape overlay={{ t: "mark", x: 30, y: 10, label: "H1", jobType: "H" }} />
        <Shape overlay={{ t: "target", x: 30, y: 10 }} />
      </>
    ),
    drawnBy: (o) => o.t === "target",
  },
  {
    name: "Meteor Marker",
    meaning: "This player carries a meteor: they drop it at their spot, away from the party.",
    piece: (
      <>
        <Shape overlay={{ t: "mark", x: 30, y: 12, label: "H1", jobType: "H" }} />
        <Shape overlay={{ t: "meteorMark", x: 30, y: 12 }} />
      </>
    ),
    drawnBy: (o) => o.t === "meteorMark",
  },
  {
    name: "Order Number",
    meaning: "When a piece goes off: 1 first. On Learn pictures that ask about an order.",
    piece: (
      <>
        <Shape overlay={{ t: "target", x: 20, y: 10 }} />
        <Shape overlay={{ t: "order", x: 23, y: 13, n: 1 }} />
        <Shape overlay={{ t: "target", x: 40, y: 10 }} />
        <Shape overlay={{ t: "order", x: 43, y: 13, n: 2 }} />
      </>
    ),
  },
  {
    name: "Line to Stack In",
    meaning: "A line from the boss through a marked player: stand in it together. The arrows point in.",
    piece: <Shape overlay={EXAMPLE.lineStack([0, 10], 90, 24, 6)} />,
    drawnBy: (o) => o.t === "band" && o.stack === true,
  },
  {
    name: "Another Player's Line",
    meaning: "Another player's tether or Fire Breath line in the Arena Split, drawn faint so your own spot reads first.",
    piece: <Shape overlay={{ t: "band", x: 4, y: 10, x2: 56, y2: 10, w: 6, faint: true }} />,
    drawnBy: (o) => o.t === "band" && o.faint === true,
  },
];

/** The roles a scene is built for, and the pattern codes tried for each, so the random parts
    (a variant, a weapon order) show every piece a mechanic can draw. The app's choice. */

/** The middle of the arena, closer up, for an attack much smaller than the arena. */
const CLOSE = "25 25 50 50";
/** Closer still, for the "size unknown" mark. */
const CLOSER = "35 35 30 30";
/** One standard attack on this page: its name, what it means, and its picture. */
export interface AttackSample {
  name: string;
  meaning: string;
  overlays: readonly Overlay[];
  /** The part of the arena to show (an SVG viewBox), when not all of it. */
  view?: string;
}

/** A rock's stages, close up: whole, cracked by a hit, its explosion when a Line Stack cracked it,
    and gone. */
const ROCK_VIEW = "42 42 16 16";
/** A wider view, for a rock's explosion. */
const ROCK_WIDE_VIEW = "28 28 44 44";
export const ROCKS: readonly AttackSample[] = [
  {
    name: "Rock",
    meaning: "A meteor on the floor. It blocks a hit: hide behind it.",
    overlays: [{ t: "rock", x: 50, y: 50 }],
    view: ROCK_VIEW,
  },
  {
    name: "Cracked Rock",
    meaning: "A hit cracked it. It blocks nothing more.",
    overlays: [{ t: "rock", x: 50, y: 50, state: "broken" }],
    view: ROCK_VIEW,
  },
  {
    name: "Burning Rock",
    meaning: "A Line Stack broke it. It explodes in a few seconds: walk out.",
    overlays: [{ t: "rock", x: 50, y: 50, state: "burning" }],
    view: ROCK_VIEW,
  },
  {
    name: "Exploding Rock",
    meaning: "A burning rock explodes: it bursts apart inside its explosion. Then it is gone.",
    overlays: [
      { t: "aoe", x: 50, y: 50, r: 20 },
      { t: "burst", x: 50, y: 50 },
    ],
    view: ROCK_WIDE_VIEW,
  },
  { name: "Gone", meaning: "The next hit clears a cracked rock: nothing is left.", overlays: [], view: ROCK_VIEW },
];

export const ATTACKS: readonly AttackSample[] = [
  { name: "Raidwide", meaning: "Hits the whole arena: the party takes it.", overlays: [EXAMPLE.raidwide()] },
  {
    name: "Line of Sight",
    meaning: "Hits the whole arena but the shadow behind a rock: hide there. A cracked rock blocks nothing.",
    overlays: [EXAMPLE.lineOfSight(MID, [50, 80], 2), { t: "rock", x: 50, y: 64, state: "broken" }, { t: "rock", x: 50, y: 80 }],
  },
  { name: "Circle", meaning: "Hits everything inside the circle.", overlays: [EXAMPLE.circle(MID, 8)] },
  { name: "Donut", meaning: "Hits everything outside its inner ring: stand inside it.", overlays: [EXAMPLE.donut(MID, 5, 60)] },
  { name: "Cone", meaning: "Hits a wedge out from its source.", overlays: [EXAMPLE.cone([50, 55], 0, 60, 20)] },
  {
    name: "Proteans",
    meaning: "Eight cones out from one source, one on each player: take your clock spot.",
    overlays: EXAMPLE.proteans(MID, 30, 60),
  },
  { name: "Line", meaning: "Hits a straight line out from its source.", overlays: [EXAMPLE.line([50, 100], 0, 60, 6)] },
  { name: "Cross", meaning: "Hits two lines across each other.", overlays: EXAMPLE.cross(MID, 0, 40, 10) },
  { name: "Half Arena", meaning: "Hits one half of the arena: go to the other half.", overlays: EXAMPLE.halfArena("west") },
  {
    name: "Knockback Arrows",
    meaning: "Pushes you away from its source, as far as the arrows.",
    overlays: EXAMPLE.knockback(MID, 6),
    view: CLOSE,
  },
  {
    name: "Knocked Back",
    meaning: "Throws you straight away from its source: the arrow ends where you land.",
    overlays: [...EXAMPLE.knockback([36, 50], 8, [41, 50]), { t: "mark", x: 41, y: 50, label: "H1", jobType: "H" }],
    view: CLOSER,
  },
  {
    name: "Puddle",
    meaning: "Stays on the floor for a few seconds, then goes off.",
    overlays: [EXAMPLE.puddle(MID, 6, 3)],
    view: CLOSE,
  },
  {
    name: "Tower to Soak",
    meaning: "Soaked by as many players as the dots on its ring.",
    overlays: [EXAMPLE.tower(MID, 4, 2)],
    view: CLOSE,
  },
  {
    name: "Size Unknown",
    meaning: "An attack whose size no source gives yet. It is not drawn to size.",
    overlays: [EXAMPLE.unknown(MID)],
    view: CLOSER,
  },
];

/** The number a tower's icon shows on this page, as an example. */
export const EXAMPLE_SOAK = 2;

/** A sample answer's buttons do nothing. */
function noop(): void {}

/** How the site shows an answer, each with the component that draws it. */
export const ANSWER_STYLES: readonly { name: string; meaning: string; sample: ReactNode }[] = [
  {
    name: "Answers Before You Answer",
    meaning: "An answer to pick, and on a Learn card, the one you picked before Lock in.",
    sample: (
      <div className="space-y-2">
        <AnswerButton n={1} text="An answer to pick." state="open" onClick={noop} onPoint={noop} />
        <AnswerButton n={2} text="The answer you picked." state="picked" pressed onClick={noop} onPoint={noop} />
      </div>
    ),
  },
  {
    name: "Answers After You Answer",
    meaning: "The correct answer in green, with why; your pick in red when it was not; the others faded.",
    sample: (
      <div className="space-y-2">
        <AnswerButton n={1} text="The correct answer." state="correct" why={["Why it is correct."]} onClick={noop} onPoint={noop} />
        <AnswerButton n={2} text="Your incorrect pick." state="incorrect" onClick={noop} onPoint={noop} />
        <AnswerButton n={3} text="Another answer." state="other" onClick={noop} onPoint={noop} />
      </div>
    ),
  },
  {
    name: "Prompt Bar",
    meaning:
      "The question and its button, in the same place on Learn, Timeline, Practice and the quick round. After the answer it turns green or red, says how it went and glows once. On a phone it stays at the top of the screen.",
    sample: (
      <div className="space-y-2">
        <PromptBar count="1/2" actions={<Button size="sm">Lock In</Button>}>
          <p className="font-medium">The question.</p>
        </PromptBar>
        <PromptBar tone="correct" actions={<Button size="sm">Next</Button>}>
          <p className="font-semibold">Correct.</p>
        </PromptBar>
        <PromptBar tone="incorrect" actions={<Button size="sm">Next</Button>}>
          <p>
            <span className="font-semibold">Not there.</span> Where you should have stood.
          </p>
        </PromptBar>
      </div>
    ),
  },
  {
    name: "Last Answer",
    meaning: "The step before: correct or not, its question and its answer.",
    sample: (
      <div className="space-y-2">
        <LastAnswer correct answer={["The correct move.", "A detail."]} />
        <LastAnswer correct={false} answer={["The correct move.", "A detail."]} why="What hit you there, when the step can say." />
      </div>
    ),
  },
  {
    name: "Steps",
    meaning: "One chip per step: correct, incorrect, the step you are on, and the steps to come.",
    sample: <StepChips count={4} results={[{ correct: true }, { correct: false }]} />,
  },
  {
    name: "Rule",
    meaning: "The rule of a mechanic, after the answer.",
    sample: <RuleBox rule={["Why the correct spot is the one to stand in."]} />,
  },
  {
    name: "Tally",
    meaning: "The counts at the end of a round: correct, incorrect, and too slow.",
    sample: <Tally correct={9} incorrect={2} missed={1} missedLabel="Too slow" />,
  },
];

/** The titles of the Practice mechanics that `keep` keeps, in fight order, after the fight's name
    when the site has more than one fight. */
