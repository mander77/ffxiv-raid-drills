// A boss weapon on the arena: its own overlay type, which Overlay (overlays.ts) includes.

/** Where a weapon is, and the line it rests along on the floor (ux, uy): its long side, from the
    handle end to the tip. `held` is a weapon in the boss's hand: its icon alone, with no line. */
interface WeaponAt {
  x: number;
  y: number;
  ux?: number;
  uy?: number;
}

/** A boss weapon on the arena (M11S's sword, axe and scythe). Overlay includes these members, so
    a scene draws a weapon like any other piece. A scythe on the floor gives `safe`: half the side
    of the safe square under it, which its blade is as long as. `dx`, `dy` is the way its point
    faces. */
// TS note: `{ held: true } | { held?: false; safe: number }` makes `safe` required on a scythe that
// is not held. After `if (o.held) return`, TypeScript knows that `o.safe` is there.
export type WeaponOverlay =
  | (WeaponAt & { t: "axe"; held?: boolean })
  | (WeaponAt & { t: "sword"; held?: boolean })
  | (WeaponAt & { t: "scythe"; ux: number; uy: number; dx: number; dy: number } & ({ held: true } | { held?: false; safe: number }));
