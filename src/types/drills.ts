// Practice drills: steps, scenes and drills.

import type { Boss, MarkOverlay, Overlay } from "./overlays";
import type { JobType, Role } from "./party";
import type { PlatformSide, Point, Zone } from "./zones";

/** A tether that one player takes: it runs from its portal to its rock until `by` stands on its
    line (within `onLineWithin` of it, between the portal and the rock), then to `by`, and follows them.
    It is never shown as stretched. Its portal is drawn with it. */
export interface TakeTether {
  portal: Extract<Overlay, { t: "portal" }>;
  rock: Point;
  by: Role;
  onLineWithin: number;
}

/** A phase of a fight, by its full name: "Phase 1: Trophy Weapons". Each fight lists its own. */
export type Phase = string;

/** One answered step. In the full fight, `missed` means time ran out with no click. */
export interface StepResult {
  spot: Point;
  correct: boolean;
  zone: Zone;
  drop: Point | null;
  missed?: boolean;
  /** Why an incorrect click is not correct, when its step can say: what hits you there. */
  why?: string;
}

/** A puddle that drops where a player stands: its radius in arena units, and how many seconds it
    stays on the floor before it goes off. */
export interface Puddle {
  r: number;
  life: number;
}

/** One question of a drill: the question, the correct move and its zone, and what the arena
    shows once it is answered. */
export interface Step {
  question: string;
  /** The correct move, one short line each. The first line is the move itself: a prompt bar or
      the HUD shows only that line. The other lines add details. */
  answer: Lines;
  /** A fixed zone, or zoneFrom to build the zone from earlier answers. */
  zone?: Zone;
  zoneFrom?: (results: StepResult[]) => Zone;
  /** A puddle drops where you click: its size and how long it stays. */
  drop?: Puddle;
  /** A circle of this radius on you while this step is asked: the attack you bait drops where you
      stand. The full fight draws it on your moving marker. Practice has no spot for you before
      your click, so it draws nothing. */
  bait?: number;
  /** A look-ahead step: you click to show what you have spotted (a weapon, for example), but you
      do not move there. The moving marker in "Watch the Correct Moves" skips it. */
  lookAhead?: boolean;
  /** The step's tell is the way the boss faces: the arrow on his ring. While it is asked, the
      player marks over that arrow fade, so it shows. */
  facing?: boolean;
  /** The best spot to stand when the zone has one, for example a few steps in from the
      sword pocket's inner corner. The moving marker goes there instead of
      the middle of the zone. */
  stand?: Point;
  /** The puddles dropped before this step are gone from the moment it is asked. After Void
      Stardust, the puddles stay only until the weapons start. */
  clearDrops?: boolean;
  /** Every puddle dropped before this step has gone off by the time it is asked, so Practice
      fades them then. The full fight times each puddle itself. */
  puddlesOff?: boolean;
  /** A knockback at this step's hit: it throws you `dist` units straight away from `from`. The
      full fight's moving marker shows the throw. */
  knock?: { from: Point; dist: number };
  /** Drawn after this step is answered. */
  reveal?: Overlay[];
  /** Drawn after this step is answered, at the spot the party went: your click when it was
      correct, else the correct spot. For an attack that follows the party, such as a stack whose
      spot depends on your earlier answers. */
  revealOnSpot?: (spot: Point) => Overlay[];
  /** The attacks of this step that the correct spot must stay out of, when they are not all of
      `reveal`: `reveal` can also show an attack the player takes on purpose, such as a stack, a
      bait or their own protean cone. Without it, every attack in `reveal` counts. Only
      the safety tests (test/safety.ts) read it; nothing draws it. */
  hits?: Overlay[];
  /** Why a click at p is not correct, as one short sentence ("OT's Fire Breath hits you there."),
      or undefined when it cannot say. p is in the scene's own units, before the arena turns. */
  whyNot?: (p: Point, results: StepResult[]) => string | undefined;
  /** Drawn from the moment this step's question shows until the drill ends, or until a piece's
      `until`. */
  cue?: Overlay[];
  /** A piece this step leaves on the floor once it is answered (a weapon's tornado), drawn from then on. */
  leave?: Overlay | null;
  /** Where the other players go once this step is answered. A player left out stays where they
      were. While the step is asked, they still stand where they were for the step before, so
      their marks never give the answer away. */
  party?: PartySpots;
  /** The players of `party` who go to their spot as soon as the step is asked, because their spot
      gives nothing away (the tanks' and melee's fixed Comet spots). */
  early?: readonly Role[];
  /** Where each other player's knockback comes from at this step's hit, when it is not
      `knock.from`: each Arena Split tower knocks its own soakers. */
  partyKnock?: Partial<Record<Role, Point>>;
  /** This step is a spread: when it hits, a circle goes off on each spreader. No player may stand
      in another one's circle: the site places the players that way (spreadSpots), and the safety
      tests check it for every fight. */
  spread?: Spread;
}

/** A spread: the radius of each player's circle, who carries one, and whether your correct area
    must stay clear of the others. */
export interface Spread {
  /** The circle's radius, in arena units: the fight's attack size. */
  r: number;
  /** The players who carry a circle. Left out: every player. The others (the tanks who share a
      buster while the rest spread) may stand together, but out of every circle. */
  on?: readonly Role[];
  /** A free-for-all spread, with no set spots: a spot is correct when it is in the step's zone and
      `r` away from every other player who has a spot in `party`. The engine cuts those circles out
      of the zone (stepZone). Left out, the step's own zone decides alone. */
  freeForAll?: boolean;
}

/** Where another player stands: a spot in the scene's own units, or "you": with you, where the
    party went (a stack you share). */
export type PartySpot = Point | "you";
// TS note: Partial<Record<K, V>> is an object that may have any of the keys K, each with a V,
// like a Dictionary<Role, PartySpot> that does not need every key.
export type PartySpots = Partial<Record<Role, PartySpot>>;

/** Text in short lines, one step or fact each. A screen shows it as a list.
    TS note: `readonly string[]` is an array that the code may read but not change, like
    IReadOnlyList<string> in C#. */
export type Lines = readonly string[];

/** A scene on the arena's two platforms. Each field is left out when it does not happen. */
export interface ScenePlatforms {
  /** One platform is gone once step `afterStep` is answered (thrown, in M11S's Arcadion Avalanche),
      so the arena draws only the other. -1: gone from the start. */
  gone?: { side: PlatformSide; afterStep: number };
  /** The arena stays whole until step `splitAfter` goes off, then splits (in M11S, as Flatliner's
      knockback lands). Practice splits it once that step is answered. */
  splitAfter?: number;
}

/** One mechanic as Practice and the full fight play it: what it shows on the arena (its setup,
    overlays and boss), its steps in order, where the other players stand, and the rule to learn.
    A drill's `build` makes one from a pattern. */
export interface Scene {
  /** What happens in the mechanic, one step per line. */
  setup: Lines;
  /** True when the setup lines happen in order: the screen numbers them. */
  ordered?: boolean;
  rule: Lines;
  steps: Step[];
  overlays: Overlay[];
  boss?: Boss;
  bossByStep?: (n: number) => Boss;
  /** The arena is two platforms in this scene, in a fight whose arena splits (ArenaSizes.split).
      Left out, it is one square. */
  platforms?: ScenePlatforms;
  /** For a scene whose pieces spawn: the pieces with a `spawn` number. With `play`, they come
      in one at a time, with an animation. `ahead` is how many of them show before the first hit;
      each answered step shows one more. The full fight shows them at their spawn times instead
      (FightSeg.spawns). */
  spawning?: { play?: boolean; ahead?: number };
  /** For a scene with tethers. `you`: your tether, from its portal to where you stand, from step
      `fromStep` (the first step when left out); before your first answer you stand at your mark
      `you`, and a `fixed` tether is never shown as stretched (no source gives its stretch
      distance). `party`: the other players' tethers (the Arena Split), each player's portal;
      each runs to where that player stands, red until it is stretched, as yours does. `take`:
      tethers a player takes (Meteorain's Foregone Fatality), shown from when step `fromStep` is asked
      (the first step when left out). `resolveStep`: the step whose hit resolves them all: the fight
      clock takes them off at that hit. Practice keeps them on the answer, to show where each one
      stretched to or who took it; one a player takes goes once the next question is asked. */
  tethers?: {
    you?: { portal: Point; you: MarkOverlay; fromStep?: number; fixed?: boolean };
    party?: Partial<Record<Role, Point>>;
    take?: { fromStep?: number; lines: readonly TakeTether[] };
    resolveStep?: number;
  };
  /** A marker on one player's head, from when step `stepIndex` (0 when left out) is asked until it is
      answered: then a stack is where the party went, and a meteor is dropped. `on` is the player
      who has it, where they stand. With `follow`, they stand with the party instead: on your last
      spot, just north of you when it is not yours. `you` says it is yours: the full fight puts it
      on your moving marker. `marker` is which one (a stack marker when left out), and `n` a
      stack's hits. `also` are other players of the party with the same marker (the other
      healer's meteor), and with `all` every player has one (Comet): each where they stand. */
  headMark?: {
    on: MarkOverlay;
    you: boolean;
    n?: number;
    stepIndex?: number;
    follow?: boolean;
    marker?: Marker;
    also?: readonly Role[];
    all?: boolean;
  };
  /** The whole party: the scene draws the other players at their spots (Step.party). `role` is
      the player the scene is built for, who is not drawn as one of them. `start` is where they
      stand before the first step, you too; a player it leaves out stands in the rest formation.
      A scene that begins away from it (the Arena Split) gives everyone a start, yours where your
      mark is drawn when the scene draws it. */
  party?: { role: Role; start?: Partial<Record<Role, Point>> };
}

/** A marker on a player's head: a stack marker, a spread marker (a target circle) or a meteor
    marker (`HeadMarker` draws it). */
export type Marker = "stack" | "spread" | "meteor";

/** What you do in a Practice mechanic: spread out, stack (the whole party, in pairs, in light
    parties, with the four on your platform, or by role), stack in a line from the boss, bait an attack (bring it to where it should
    go), drop puddles in order, take your clock spot for proteans, dodge a set order of attacks, soak a tower (one that knocks
    you back, or one only one job type soaks), line up behind a blocker for a wild charge, act on what the boss showed earlier
    (look ahead), get knocked back to your spot, stretch a tether, stay close to the player
    you are tethered to, or take a tank buster alone or shared. Practice's list of mechanics shows it as an icon. */
export type DrillKind =
  | "spread"
  | "stack"
  | "pairStack"
  | "lightPartyStack"
  | "platformStack"
  | "roleStack"
  | "lineStack"
  | "bait"
  | "puddles"
  | "protean"
  | "sequence"
  | "tower"
  | "towerKnockback"
  | "roleTower"
  | "wildCharge"
  | "later"
  | "knockback"
  | "chains"
  | "pairTether"
  | "tankBuster"
  | "sharedTankBuster";

/** One job type's own kind in a mechanic (Drill.kindFor), for a tower, how many soak it, and for
    a role tower, the job type that soaks it. */
export interface JobKind {
  kind: DrillKind | readonly DrillKind[];
  soak?: number;
  soakedBy?: JobType;
}

/** One Practice mechanic: its name, where it sits in the fight, its kinds, and `build`, which
    makes its scene for a role and a pattern. */
export interface Drill {
  /** Its id in the address (`/practice/<id>/<code>`). */
  id: string;
  /** Its place in fight order (inFightOrder sorts by it). */
  order: number;
  phase: Phase;
  /** When it comes in the fight, as text for the screen ("0:18 or 2:36"). Not a number of
      seconds, unlike every other time in the code. */
  time: string;
  title: string;
  /** What you do in it. A mechanic that can end in more than one way (a weapon is a party stack,
      proteans or a light party stack) lists each kind it can be, in the order the list shows them.
      kindsOf (lib/practice.ts) gives the list either way, for your role. */
  // TS note: `A | readonly A[]` is a union type: one value, or a list. C# would need two
  // properties or an overload; here the code checks which one it has (asList in lib/practice.ts
  // asks `typeof kind === "string"`).
  kind: DrillKind | readonly DrillKind[];
  /** A tower: how many players soak each tower. Its icon shows the number. */
  soak?: number;
  /** A role tower: the job type that soaks it. The screen names the kind after it ("Tank Tower"). */
  soakedBy?: JobType;
  /** What a job type does instead, when its own move is another kind (on Raw Steel's axe the tanks
      share a buster while the others spread). Its soak, for a tower, replaces `soak`, and its
      soakedBy `soakedBy`. kindsOf, soakOf and soakedByOf (lib/practice.ts) read it for your role. */
  // TS note: Partial<Record<JobType, ...>> is a map with a key for some job types only, like a C#
  // Dictionary<JobType, ...> that may lack a key.
  kindFor?: Partial<Record<JobType, JobKind>>;
  /** The arena turns a random number of quarter turns. */
  rotate?: boolean;
  /** One variant is picked at random for each run. */
  variants?: string[];
  /** The job types that play this mechanic; every job type when left out. A job type that never meets it (a
      melee never drops Ecliptic Stampede's puddles) does not see it in Practice. */
  jobTypes?: readonly JobType[];
  /** The build itself picks random parts, such as weapon spots or line patterns. */
  random?: boolean;
  // TS note: a drill's build function may take fewer parameters than this type lists.
  // `(role) => ({...})` still fits `(role, v) => Scene`, just as JavaScript ignores extra arguments.
  build: (role: Role, v: string | null) => Scene;
}
