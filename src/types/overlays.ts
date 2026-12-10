// The things drawn on the arena: attacks, weapons, tags and player marks, and the boss.

import type { WeaponOverlay } from "../components/arena/Weapon";
import type { Role } from "./party";
import type { Point, RectBox } from "./zones";

interface At {
  x: number;
  y: number;
}
interface Line extends At {
  x2: number;
  y2: number;
}

// TS note: a "discriminated union". Every member has a `t` field with a different literal value.
// In `switch (o.t)`, TypeScript knows which member you hold in each case, so `o.r` is allowed
// in the "aoe" case but is an error in the "tag" case. C# gets close with a sealed record
// hierarchy and pattern matching. The `&` joins two types into one (an intersection).
type OverlayShape =
  | ({ t: "aoe"; r: number } & At)
  /* A raidwide: the whole floor is hit. A tint over the floor, with a glow inside its edge.
     `cover` is ground the attack does not reach, such as the shadow behind a rock. */
  | { t: "raidwide"; cover?: Point[] }
  | ({ t: "donut"; r1: number; r2: number } & At)
  | ({ t: "lineaoe"; w?: number } & Line)
  /* A line attack, `w` units wide. `stack` is a line stack: the players stand in it together, and
     arrows point in at its middle line. `faint`: drawn lighter, so it does not hide the spot the
     step teaches (in the Arena Split, the lines that go off from the other players' tethers, and
     the other markers' Fire Breath). */
  | ({ t: "band"; w: number; stack?: boolean; faint?: boolean } & Line)
  | ({ t: "guide" } & Line)
  // A tether: from its portal (x, y) to the player (x2, y2). It shows stretched when it is long enough.
  // `fixed` is a tether that is never stretched (Foregone Fatality's, which a tank picks up).
  | ({ t: "tether"; fixed?: boolean } & Line)
  // Where a cone points: an arrow from its source (x, y) out to (x2, y2).
  | ({ t: "aim" } & Line)
  /** The boss turning: an arrow along an arc of radius `r` around (x, y), from the facing `from`
      to the facing `to`, in degrees clockwise from north. */
  | ({ t: "turn"; r: number; from: number; to: number } & At)
  // Where a knockback pushes you: a bold dark arrow from (x, y) out to (x2, y2).
  | ({ t: "knockback" } & Line)
  | ({ t: "tornado" } & At)
  /* A rock: a meteor on the floor. `state` changes the rock at the same spot: "broken" draws it
     cracked, as a hit breaks it; "burning" draws it whole with glowing cracks, as a Line Stack
     leaves it before it explodes; "gone" leaves it off the arena. */
  | ({ t: "rock"; state?: "broken" | "burning" | "gone" } & At)
  /** A burning rock at (x, y) in the act of exploding: its pieces pushed apart around a flash, with
      motion lines as they fly out. It shows with its explosion. */
  | ({ t: "burst" } & At)
  /** `soak` is how many players the tower needs: one dot on its ring for each. `tank` is a tower
      only tanks soak: a "T" in place of each dot. */
  | ({ t: "tower"; r?: number; soak?: number; tank?: boolean } & At)
  | ({ t: "target" } & At)
  /** A stack marker on the player at (x, y): four arrows pointing in at them. `n` is how many
      times the stack hits, shown under the player. */
  | ({ t: "stackMark"; n?: number } & At)
  /** A meteor marker on the player at (x, y): a small meteor on the top right corner of their mark. They
      carry it until they drop it. */
  | ({ t: "meteorMark" } & At)
  // A boss weapon: its own type, beside the component that draws it (Weapon.tsx).
  | WeaponOverlay
  /** `life` is how many seconds the puddle stays before it goes off; with none, it stays. */
  | ({ t: "puddle"; r: number; life?: number } & At)
  // An attack whose size no source gives yet: a dashed grey ring with a "?".
  | ({ t: "unknown" } & At)
  | ({ t: "tag"; text: string } & At)
  /** An order number: a small numbered badge at (x, y), beside a piece, that says when it goes off
      (1 first). "?" is an order the picture does not know. */
  | ({ t: "order"; n: number | "?" } & At)
  | MarkOverlay
  /** `n` numbers Orbital Omen's portals; the Arena Split's tether portals have none. */
  | ({ t: "portal"; vert: boolean; n?: number } & At)
  | { t: "lane"; rect: RectBox; soft?: boolean }
  | { t: "poly"; pts: Point[] }
  // A safe ring, drawn as a green outline: the inner edge of a donut, such as the scythe's.
  | ({ t: "safe"; r: number } & At);
/** A player's mark: the role it shows, which also gives its colour (its job type's). */
export type MarkOverlay = { t: "mark"; label: Role } & At;
/** `spawn` groups the pieces that come in together (a weapon with its name tag), so the map can
    fade or animate them together. `until`: drawn only until step `until` is answered, when it
    goes off (a tower, a tether). */
export type Overlay = OverlayShape & { spawn?: number; until?: number };

/** How far the boss reaches, from his middle, in arena units: his hitbox ring, and his melee
    range (max melee). The rest formation stands between the two. */
export interface Reach {
  hitbox: number;
  melee: number;
}

/** The boss marker. `f` is the facing in degrees clockwise from north; null hides the arrow.
    `d` is the direction of the jump that brought him here, as a unit vector (a jump set's
    weapons): he faces the way he jumped. */
// TS note: `number | null` must be stated. With "strict" on, null is not a valid number,
// much like C# nullable reference types with warnings treated as errors.
export interface Boss {
  x: number;
  y: number;
  f: number | null;
  d?: Point;
}
