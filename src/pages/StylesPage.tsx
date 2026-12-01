// The styles page (/styles): how the site shows an answer, and every icon it uses, with what each
// one means. No tab leads here, only the footer; it is a reference for the owner, to check the styles side by
// side in light and dark mode. Each sample is the site's own component, so it shows the real style.
// The standard attacks come from src/lib/attacks.ts, the functions every fight draws them with.
// A click on an icon's card opens it zoomed in.
import { type ComponentProps, type ReactNode, useMemo } from "react";
import "../components/arena/arena.css";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { hitsFirst, Shape } from "../components/arena/Shape";
import { Tether } from "../components/arena/Tether";
import { Weapon } from "../components/arena/Weapon";
import { CastSquare } from "../components/CastSquare";
import { CATEGORY_ICON, CATEGORY_TEXT } from "../components/CategoryIcons";
import {
  DarkModeIcon,
  DragHandleIcon,
  LightModeIcon,
  type LucideIcon,
  NewFightIcon,
  NextCardIcon,
  NextMechanicIcon,
  OpenMenuIcon,
  PauseIcon,
  PickedIcon,
  PlayIcon,
  PreviousCardIcon,
  ResetIcon,
  SettingsIcon,
  ShareIcon,
  TabMenuIcon,
} from "../components/icons";
import { LastAnswer } from "../components/LastAnswer";
import { KINDS, MechanicIcon } from "../components/MechanicIcon";
import { PageContainer } from "../components/PageContainer";
import { PromptBar } from "../components/PromptBar";
import { AnswerButton } from "../components/quiz/AnswerButton";
import { RuleBox } from "../components/RuleBox";
import { StepChips } from "../components/StepChips";
import { Tally } from "../components/Tally";
import { CATEGORIES } from "../data/categories";
import { FIGHTS } from "../data/fights";
import { standardAttacks } from "../lib/attacks";
import { drillFor, kindsOf } from "../lib/practice";
import { withSeed } from "../lib/random";
import { READY_SLOTS } from "../party";
import type { Category, Drill, DrillKind, Marker, Overlay, Point, Scene } from "../types";

/** What each ability category means, for its card. */
const CATEGORY_MEANING: Record<Category, string> = {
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
const KIND_GROUPS: readonly { title: string; kinds: readonly DrillKind[] }[] = [
  { title: "Spread and Stacks", kinds: ["spread", "stack", "pairStack", "lightPartyStack", "platformStack", "roleStack"] },
  { title: "Lines From the Boss", kinds: ["lineStack", "wildCharge"] },
  { title: "Towers", kinds: ["tower", "towerKnockback", "tankTower"] },
  { title: "Tethers", kinds: ["chains", "pairTether"] },
  { title: "Tank Busters", kinds: ["tankBuster", "sharedTankBuster"] },
  { title: "Your Spot", kinds: ["bait", "protean", "knockback"] },
  { title: "Order and Timing", kinds: ["sequence", "puddles", "later"] },
];

/** How many abilities of the fights have a category. */
const rowsWith = (cat: Category): number => FIGHTS.flatMap((f) => f.abilities).filter((a) => a.cats.includes(cat)).length;

/** An icon of the site's buttons and signs, with its name and what it means. */
interface InterfaceIcon {
  icon: LucideIcon;
  name: string;
  meaning: string;
}

/** The icons of the buttons and signs, grouped as icons.tsx groups them. */
const INTERFACE_GROUPS: readonly { title: string; icons: readonly InterfaceIcon[] }[] = [
  {
    title: "Moving On",
    icons: [
      { icon: NextMechanicIcon, name: "Next Mechanic", meaning: "Go on to the next mechanic." },
      { icon: PreviousCardIcon, name: "Previous Card", meaning: "The card before, on Learn and Timeline." },
      { icon: NextCardIcon, name: "Next Card", meaning: "The card after, on Learn and Timeline." },
      { icon: ResetIcon, name: "Reset", meaning: "Start the same thing again: Reset, or Start over." },
    ],
  },
  {
    title: "Pressure's Player",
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
];

/** The boss's weapons, as the arena draws them in his hand: only the icon, in the middle of a small
    piece of the arena. A held weapon ignores the turn (ux, uy, dx, dy) a scythe on the floor needs. */
const WEAPONS: readonly { overlay: ComponentProps<typeof Weapon>["overlay"]; name: string; meaning: string }[] = [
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
const MID: Point = [50, 50];

/** A line or a piece on the arena: its name, what it means and its picture. A marker on a player
    or a line stack also lists the mechanics that draw it (`drawnBy`). */
interface ArenaLine {
  name: string;
  meaning: string;
  piece: ReactNode;
  drawnBy?: (o: Overlay) => boolean;
}

/** Lines and pieces on the arena that look alike at a glance, each on a small piece of floor. A
    guide is a move; a tether ties a player to a portal; a marker sits on a player; a line stack is
    a line you stand in. The tether runs from a portal at the left to the right, short or long
    enough to be stretched (TETHER_STRETCH is 120 units). */
const ARENA_LINES: readonly ArenaLine[] = [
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
    name: "Portal",
    meaning:
      "Where a tether or a portal line starts, outside the wall. A portal line runs from its portal along the whole platform. Orbital Omen's portals carry a number.",
    piece: <Shape overlay={{ t: "portal", x: 30, y: 10, vert: false }} />,
  },
  {
    name: "Stack Marker",
    meaning: "The stack goes on this player: stack with them. The number is how many times it hits.",
    piece: (
      <>
        <Shape overlay={{ t: "mark", x: 30, y: 9, l: "H1", r: "H" }} />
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
        <Shape overlay={{ t: "mark", x: 30, y: 10, l: "H1", r: "H" }} />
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
        <Shape overlay={{ t: "mark", x: 30, y: 12, l: "H1", r: "H" }} />
        <Shape overlay={{ t: "meteorMark", x: 30, y: 12 }} />
      </>
    ),
    drawnBy: (o) => o.t === "meteorMark",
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

/** The slots a scene is built for, and the pattern codes tried for each, so the random parts
    (a variant, a weapon order) show every piece a mechanic can draw. The app's choice. */
const SLOTS = READY_SLOTS;
const CODES = ["STYL", "2345", "ZZZZ", "K7QM"];

/** The piece a marker on a player draws, as the arena draws a head marker. */
function markerPiece(marker: Marker): Overlay {
  switch (marker) {
    case "stack":
      return { t: "stackMark", x: 0, y: 0 };
    case "spread":
      return { t: "target", x: 0, y: 0 };
    case "meteor":
      return { t: "meteorMark", x: 0, y: 0 };
  }
}

/** Every piece a scene can draw: its floor, each step's pieces, and the marker on a player. A
    piece that depends on where you stand is drawn at your correct spot, or the middle. */
function piecesOf(scene: Scene): Overlay[] {
  const head = scene.headMark;
  return [
    ...scene.overlays,
    ...scene.steps.flatMap((st) => [
      ...(st.reveal ?? []),
      ...(st.cue ?? []),
      ...(st.hits ?? []),
      ...(st.leave ? [st.leave] : []),
      ...(st.revealAt?.(st.stand ?? MID) ?? []),
    ]),
    ...(head ? [markerPiece(head.marker ?? "stack")] : []),
  ];
}

/** True when a drill draws a piece that `test` picks, in any variant, slot or tried pattern. */
function drillDraws(d: Drill, test: (o: Overlay) => boolean): boolean {
  return (d.variants ?? [null]).some((v) =>
    SLOTS.filter((s) => drillFor(d, s)).some((s) => CODES.some((code) => withSeed(code, () => piecesOf(d.build(s, v)).some(test)))),
  );
}

/** The middle of the arena, closer up, for an attack much smaller than the arena. */
const CLOSE = "25 25 50 50";
/** Closer still, for the "size unknown" mark. */
const CLOSER = "35 35 30 30";
/** One standard attack on this page: its name, what it means, and its picture. */
interface AttackSample {
  name: string;
  meaning: string;
  overlays: readonly Overlay[];
  /** The part of the arena to show (an SVG viewBox), when not all of it. */
  view?: string;
}

/** A rock's three stages, close up: whole, cracked by a hit, and gone after the next hit. */
const ROCK_VIEW = "42 42 16 16";
const ROCKS: readonly AttackSample[] = [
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
  { name: "Gone", meaning: "The next hit clears a cracked rock: nothing is left.", overlays: [], view: ROCK_VIEW },
];

const ATTACKS: readonly AttackSample[] = [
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
    overlays: [...EXAMPLE.knockback([36, 50], 8, [41, 50]), { t: "mark", x: 41, y: 50, l: "H1", r: "H" }],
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
const EXAMPLE_SOAK = 2;

/** A sample answer's buttons do nothing. */
function noop(): void {}

/** How the site shows an answer, each with the component that draws it. */
const ANSWER_STYLES: readonly { name: string; meaning: string; sample: ReactNode }[] = [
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
        <LastAnswer ok answer={["The correct move.", "A detail."]} />
        <LastAnswer ok={false} answer={["The correct move.", "A detail."]} why="What hit you there, when the step can say." />
      </div>
    ),
  },
  {
    name: "Steps",
    meaning: "One chip per step: correct, incorrect, the step you are on, and the steps to come.",
    sample: <StepChips count={4} results={[{ ok: true }, { ok: false }]} />,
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
function drillTitles(keep: (d: Drill) => boolean): string[] {
  return FIGHTS.flatMap((f) => f.drills.filter(keep).map((d) => (FIGHTS.length > 1 ? `${f.info.short}: ${d.title}` : d.title)));
}

/** The titles of the Practice mechanics of a kind. */
const drillsOf = (kind: DrillKind): string[] => drillTitles((d) => kindsOf(d).includes(kind));

interface UsedByProps {
  titles: readonly string[];
}

/** The mechanics that use something, as a card shows them. */
function UsedBy({ titles }: UsedByProps) {
  return <p className="text-xs text-muted-foreground">{titles.length ? titles.join(" · ") : "No mechanic uses it yet."}</p>;
}

export function StylesPage() {
  return (
    <main>
      <PageContainer className="space-y-10 py-6">
        <header className="space-y-1">
          <h1 className="font-display text-3xl font-bold">Styles</h1>
          <p className="text-muted-foreground">How the site shows an answer, and every icon it uses.</p>
        </header>

        <section className="space-y-4" aria-labelledby="answers">
          <h2 id="answers" className="font-display text-2xl font-bold">
            Answers
          </h2>
          <ul className="grid gap-3 lg:grid-cols-2">
            {ANSWER_STYLES.map((a) => (
              <li key={a.name} className="space-y-3 rounded-lg border bg-card p-4">
                <div className="space-y-1">
                  <h3 className="font-semibold">{a.name}</h3>
                  <p className="text-sm text-muted-foreground">{a.meaning}</p>
                </div>
                {a.sample}
              </li>
            ))}
          </ul>
        </section>

        {KIND_GROUPS.map((group) => (
          <section key={group.title} className="space-y-4">
            <h2 className="font-display text-2xl font-bold">{group.title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.kinds.map((kind) => (
                <KindItem key={kind} kind={kind} />
              ))}
            </ul>
          </section>
        ))}

        <section className="space-y-4" aria-labelledby="categories">
          <h2 id="categories" className="font-display text-2xl font-bold">
            Categories of the Timeline
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(CATEGORIES) as Category[]).map((cat) => (
              <CategoryItem key={cat} cat={cat} />
            ))}
          </ul>
        </section>

        {INTERFACE_GROUPS.map((group) => (
          <section key={group.title} className="space-y-4">
            <h2 className="font-display text-2xl font-bold">{group.title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.icons.map(({ icon: Icon, name, meaning }) => (
                <IconItem
                  key={name}
                  picture={<Icon aria-hidden="true" className="size-6" />}
                  zoomed={<Icon aria-hidden="true" className="size-48" />}
                  name={name}
                  meaning={meaning}
                />
              ))}
            </ul>
          </section>
        ))}

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Lines on the Arena</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ARENA_LINES.map((l) => (
              <IconItem
                key={l.name}
                picture={<ArenaPiece className="h-6 w-18">{l.piece}</ArenaPiece>}
                zoomed={<ArenaPiece className="h-24 w-72">{l.piece}</ArenaPiece>}
                name={l.name}
                meaning={l.meaning}
              >
                {l.drawnBy && <DrawnBy test={l.drawnBy} />}
              </IconItem>
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Rocks</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ROCKS.map((r) => (
              <IconItem
                key={r.name}
                picture={<ArenaSquare className="size-16" sample={r} />}
                zoomed={<ArenaSquare className="size-56" sample={r} />}
                name={r.name}
                meaning={r.meaning}
              />
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Standard Attacks</h2>
          <p className="text-muted-foreground">Every attack is one of these. Its size and place change, and for some, its direction.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ATTACKS.map((a) => (
              <IconItem
                key={a.name}
                picture={<ArenaSquare className="size-16" sample={a} />}
                zoomed={<ArenaSquare className="size-56" sample={a} />}
                name={a.name}
                meaning={a.meaning}
              />
            ))}
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">The Boss's Weapons</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {WEAPONS.map((w) => (
              <IconItem
                key={w.name}
                picture={
                  <svg className="arena size-12" viewBox="44.5 44.5 11 11" aria-hidden="true">
                    <Weapon overlay={w.overlay} />
                  </svg>
                }
                zoomed={
                  <svg className="arena size-56" viewBox="44.5 44.5 11 11" aria-hidden="true">
                    <Weapon overlay={w.overlay} />
                  </svg>
                }
                name={w.name}
                meaning={w.meaning}
              />
            ))}
          </ul>
        </section>
      </PageContainer>
    </main>
  );
}

interface ArenaPieceProps {
  children: ReactNode;
  className?: string;
}

/** A small strip of the arena floor, 60 by 20 units, with one piece on it. */
function ArenaPiece({ children, className }: ArenaPieceProps) {
  return (
    <svg className={cn("arena", className)} viewBox="0 0 60 20" aria-hidden="true">
      <rect className="floor" x="0" y="0" width="60" height="20" />
      {children}
    </svg>
  );
}

interface ArenaSquareProps {
  sample: AttackSample;
  className?: string;
}

/** The arena floor, 100 units across (or the part of it the sample asks for), with the attack on
    it and the arena's edge on top. */
function ArenaSquare({ sample, className }: ArenaSquareProps) {
  return (
    <svg className={cn("arena", className)} viewBox={sample.view ?? "0 0 100 100"} aria-hidden="true">
      <rect className="floor" x="0" y="0" width="100" height="100" />
      {hitsFirst(sample.overlays).map((o, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a sample never change order.
        <Shape key={i} overlay={o} />
      ))}
      <rect className="edge" x="0" y="0" width="100" height="100" />
    </svg>
  );
}

interface IconItemProps {
  picture: ReactNode;
  /** The picture zoomed in, for the dialog a click on the card opens. */
  zoomed: ReactNode;
  name: string;
  meaning: string;
  children?: ReactNode;
}

/** One icon: its picture, its name and what it means. A click anywhere on the card opens a dialog
    with the picture zoomed in. The name is the button, stretched over the card, so the card keeps
    its heading and a screen reader hears one button named after the icon. */
function IconItem({ picture, zoomed, name, meaning, children }: IconItemProps) {
  return (
    <li className="relative flex gap-4 rounded-lg border bg-card p-4 transition-colors has-[button:hover]:bg-accent">
      <div className="flex shrink-0 items-start gap-2">{picture}</div>
      <div className="min-w-0 space-y-1">
        <Dialog>
          <h3 className="font-semibold">
            <DialogTrigger className="text-left after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {name}
            </DialogTrigger>
          </h3>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{name}</DialogTitle>
              <DialogDescription>{meaning}</DialogDescription>
            </DialogHeader>
            <div className="flex items-end justify-center gap-4 py-4">{zoomed}</div>
          </DialogContent>
        </Dialog>
        <p className="text-sm text-muted-foreground">{meaning}</p>
        {children}
      </div>
    </li>
  );
}

interface KindItemProps {
  kind: DrillKind;
}

/** A kind of mechanic: its icon large and in its square on the list, and the mechanics that use it. */
function KindItem({ kind }: KindItemProps) {
  const { name, meaning, soaked } = KINDS[kind];
  const drills = drillsOf(kind);
  // A tower's number comes from each mechanic; 2 shows where it goes.
  const soak = soaked ? EXAMPLE_SOAK : undefined;
  return (
    <IconItem
      picture={
        <>
          <span className="flex size-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <MechanicIcon kind={kind} soak={soak} className="size-10" />
          </span>
          <CastSquare mark={{ cats: [], kind, soak }} />
        </>
      }
      zoomed={
        <>
          <span className="flex size-56 items-center justify-center rounded-3xl bg-primary text-primary-foreground">
            <MechanicIcon kind={kind} soak={soak} className="size-48" />
          </span>
          <CastSquare mark={{ cats: [], kind, soak }} />
        </>
      }
      name={name}
      meaning={meaning}
    >
      <UsedBy titles={drills} />
    </IconItem>
  );
}

interface CategoryItemProps {
  cat: Category;
}

/** An ability category: its icon large, in its colour, and at its size beside a name, with how many
    abilities of the fight have it. */
function CategoryItem({ cat }: CategoryItemProps) {
  const Icon = CATEGORY_ICON[cat];
  const rows = rowsWith(cat);
  return (
    <IconItem
      picture={
        <>
          <Icon aria-hidden="true" className={cn("size-10", CATEGORY_TEXT[cat])} />
          <Icon aria-hidden="true" className={cn("size-4", CATEGORY_TEXT[cat])} />
        </>
      }
      zoomed={<Icon aria-hidden="true" className={cn("size-48", CATEGORY_TEXT[cat])} />}
      name={CATEGORIES[cat]}
      meaning={CATEGORY_MEANING[cat]}
    >
      <p className="text-xs text-muted-foreground">{rows === 1 ? "1 ability in the fight." : `${rows} abilities in the fight.`}</p>
    </IconItem>
  );
}

interface DrawnByProps {
  test: (o: Overlay) => boolean;
}

/** The mechanics that draw a piece on the arena. It builds every mechanic's patterns, so it runs
    once per card. */
function DrawnBy({ test }: DrawnByProps) {
  const titles = useMemo(() => drillTitles((d) => drillDraws(d, test)), [test]);
  return <UsedBy titles={titles} />;
}
