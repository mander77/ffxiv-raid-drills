// The full fight on the clock.

import type { Category } from "./abilities";
import type { Scene } from "./drills";
import type { Overlay, Reach } from "./overlays";
import type { Role } from "./party";
import type { CircleZone, PlatformSide, Point } from "./zones";

/** One line on the fight timeline: `name` happens at `time`, in seconds into the fight. */
export interface TimelineLine {
  time: number;
  name: string;
  cast?: boolean;
}

/** One stretch of the fight with a scene on the arena. `due[i]` is when step i hits. */
export interface FightSeg {
  title: string;
  /** The Practice drills this stretch tests. Its result counts toward the first one's score,
      and the end screen links to it with "Practice It". */
  drills: string[];
  scene: Scene;
  /** Quarter turns of the arena, for mechanics that turn (Dance of Domination). */
  quarterTurns: number;
  /** When the scene appears on the arena. */
  from: number;
  /** When each step hits, in seconds into the fight: `due[i]` is step i's hit time. */
  due: number[];
  /** While the boss stands in the middle: no facing arrow until `at`, when his cast starts
      and he turns to his first spot (facing `f`, degrees clockwise from north). Before he turns,
      nobody can know where to go for the last `hidden` steps, so your marker gets no spot for
      them until then. */
  turn?: { at: number; f: number; hidden: number };
  /** When the boss lands on each spot he jumps to, in seconds into the fight: one time for each
      of the last `jumps.length` steps. He lands before that step's hit. */
  jumps?: readonly number[];
  /** When each piece with a `spawn` number spawns, in seconds into the fight, for a scene whose
      pieces come in one at a time (in M11S, Ultimate Trophy Weapons). A piece shows from its
      time, and nobody can know its spot before then. Left out, the scene's `spawning.ahead` rule shows
      them. */
  spawns?: readonly number[];
  /** Where to pre-position before this stretch, when the first move is known in advance (the
      first Void Stardust puddle is always north, the second one is at the boss's butt). The
      runner goes there just after the last hit before it. Without it, after a quiet stretch the
      runner goes to its spot in the rest formation (see lib/route.ts and lib/rest.ts). */
  pre?: Point;
  /** The other players whose start spot (Scene.party.start) is a pre-position too, known in
      advance: each goes there just after their last hit before this stretch, as you go to `pre`,
      not once the stretch shows (the tanks' wait before Meteorain's last tethers). */
  partyPre?: readonly Role[];
  /** The first hit of an attack that hits several times until the last due (Massive Meteor's
      five): Watch the Correct Moves shows the last answer from then, while the attack goes off. */
  firstHit?: number;
  /** The last hit of each step's attack, for an attack that goes on hitting after the step's due
      (Heartbreak Kick's sets of 5, 6 and 7 hits): `lastHits[i]` for step i. You hold the step's
      spot until then: the next step shows no earlier, and the stretch stays on the arena until
      the last one. Left out, each step ends at its due. */
  lastHits?: readonly number[];
  /** When the scene's tethers a player takes (Scene.tethers.take) show on the fight clock: from
      `from` until `until`, the hit that resolves them. For a scene with no step due at that hit
      (Meteorain's sets, for the job types that do not take a tether). Left out, they show from their
      step and go at the hit of the scene's `tethers.resolveStep`. */
  tethers?: { from: number; until: number };
}

/** How the full fight shows a hit: a raidwide flashes the arena floor, a tank buster draws the
    hit on the tanks, a shared hit (a stack or a tower the party shares) flashes softer,
    the enrage flashes long and dark, and any other AoE only shows its name. A hit with an `area`
    flashes only that circle. */
export type HitKind = "raid" | "tank" | "shared" | "enrage" | "aoe";
/** Where the two tanks stand at a moment of the full fight. */
export type TankSpots = Readonly<Record<"MT" | "OT", Point>>;
/** One hit of the full fight, which the clock shows when it passes it. */
export interface Hit {
  /** When it lands, in seconds into the fight. */
  time: number;
  /** The ability's name, as the hit label shows it. */
  name: string;
  /** How the arena shows it. */
  kind: HitKind;
  /** Its ability category (raid damage, tank damage...). */
  cat: Category;
  /** The circle it flashes, when it hits only there. */
  area?: CircleZone;
}

/** Your pattern picks for the full fight: each pick's key and its value, or "random". The
    fight's pick rows say which keys and values it knows. */
export type Choices = Readonly<Record<string, string>>;

/** A run to start when Challenge opens: Watch's "Run This Fight" sends the fight it played, by its
    code and picks, in the router's state. */
export interface RunRequest {
  code: string;
  choices: Choices;
}

/** A full fight whose arena splits in two for a while (in M11S, the Arena Split). */
export interface FightPlatforms {
  /** When the arena is two platforms, in seconds: from split[0] until it joins again at split[1]. */
  split: [number, number];
  /** The arena joining again at the end of the split: from `from` until split[1], these attacks
      show on the ground that goes (in M11S, Crown of Arcadia's outer strips). */
  join?: { from: number; overlays: Overlay[] };
  /** A platform that is gone from `from` until the arena joins again at split[1]. */
  gone?: { side: PlatformSide; from: number };
}

/** A rock that changes on the fight clock at its own time, apart from the answers: in M11S, a rock
    lands, a Line Stack makes it burn, and it explodes a few seconds later. From `at` (seconds into
    the fight) the rock at `rock` takes `state` (whole, burning, broken or gone), and `overlays`
    (its explosion) show for a moment. On the clock, the scenes' own pieces for that rock and those
    overlays are left out, so the clock alone draws it. Practice, which has no clock, shows them
    with its steps. */
export interface RockChange {
  at: number;
  rock: Point;
  state: "whole" | "broken" | "burning" | "gone";
  overlays?: Overlay[];
}

/** The parts of a full fight that the fight's own build gives and the engine keeps as they are.
    `code` rebuilds the same fight. `choices` is what the player asked for, so a link can carry it. */
export interface FightCore {
  /** The mechanics, in time order (finishFight sorts them): activeSeg needs them so. */
  segs: FightSeg[];
  /** Mechanics you do not play, which the other players still do (Great Wall of Fire, for a
      player who is not a tank): only their party spots are read, to move the others. */
  crowd?: FightSeg[];
  end: number;
  /** The arena's two platforms, for a fight whose arena splits. Left out, it is always one square. */
  platforms?: FightPlatforms;
  /** The rocks that change on the clock, in time order. Left out, only the answers change rocks. */
  rocks?: readonly RockChange[];
  summary: string;
  code: string;
  choices: Choices;
}

/** A full fight as the fight's own build gives it, with plain timeline lines. finishFight (in
    lib/fightBuild.ts) adds the rest and makes it a Fight. */
// TS note: an interface can extend another, like a C# class that inherits from a base class.
export interface FightBuild extends FightCore {
  lines: TimelineLine[];
}

/** One full fight on the clock, as the engine (lib/fight/) and the screens use it. `hits` is
    every hit in time order. Each of its `lines` carries the categories of the abilities at its
    time, and whether it is a raidwide. */
export interface Fight extends FightCore {
  lines: Array<TimelineLine & { cats: Category[]; raidwide?: boolean }>;
  hits: Hit[];
  /** Your role: the fight is built for it, and you rest at its spot of the rest formation. */
  role: Role;
  /** The boss's reach, for the rest formation (restSpot in lib/rest.ts). */
  reach: Reach;
  /** For a fight with rocks: a rock's radius (ArenaSizes.rockR). The players who stand with you
      keep off every rock. */
  rockR?: number;
  /** How long after a hit the boss turns to face his next spot, in seconds. The fight's own
      choice: no source gives it. */
  turnAfter: number;
  /** The way the boss faces at the pull, toward the MT, in degrees clockwise from north
      (FullFightData.pullFacing). Left out, north. */
  pullFacing?: number;
}
