// Points and answer zones. Arena units: the arena is 100 x 100, north is up, and y grows toward the south.

// TS note: a tuple type. A Point is an array of exactly two numbers, [x, y].
// The closest C# match is a value tuple: (double X, double Y). `readonly` stops code from
// changing a point in place (p[0] = 3), so a shared point such as CENTER never moves.
export type Point = readonly [number, number];
export type RectBox = [number, number, number, number];

/* ---------- answer zones ---------- */

// TS note: an interface describes the shape of an object, like a C# interface or record.
// TypeScript checks shapes, not class names: any object with these fields fits.
// The `?` in `look?` means the field is optional. Its type is `ZoneLook | undefined`.
/** The colour of a zone's area: "correct" (the correct spot, green), "missedCorrect" (the correct spot after an incorrect
    click, lighter green), "pick" (a preview or "Go here", blue), "other" (another role's spot,
    grey), "later" (look ahead, purple) or "hit" (an area that gets hit, red). */
export type ZoneLook = "correct" | "missedCorrect" | "pick" | "other" | "later" | "hit";
export interface CircleZone {
  c: Point;
  r: number;
  look?: ZoneLook;
}
export interface RectZone {
  rect: RectBox;
  look?: ZoneLook;
}
/** A polygon. A ring (the arena out of a tower) has its inner edge as a `hole`, so no line joins
    the two edges. */
export interface PolyShape {
  poly: Point[];
  hole?: Point[];
  look?: ZoneLook;
}
/** A zone decided by a rule. `show` is what the map draws after an answer. */
// TS note: `(p: Point) => boolean` is a function type, like Func<Point, bool> in C#.
export interface RuleZone {
  fn: (p: Point) => boolean;
  label: Point;
  show: Array<CircleZone | RectZone | PolyShape>;
  /** Shapes cut out of `show`: the map draws them as holes in the area. A free-for-all spread
      cuts a circle around each other player (stepZone); a zone that is all the floor the attacks
      miss cuts out each attack (the mechanic library's floorBut). */
  holes?: Array<CircleZone | RectZone | PolyShape>;
}

// TS note: a union of object types. A Zone is one of the three shapes.
// Before you use a field that only one shape has, you must check which shape you hold,
// for example with `if ("fn" in z)`. See inZone() in geometry.ts. This is called narrowing.
export type Zone = CircleZone | RectZone | RuleZone;
export type ZoneShape = CircleZone | RectZone | PolyShape | RuleZone;

/** One of the two platforms of an arena that splits in two (the Arena Split, in M11S). */
export type PlatformSide = "west" | "east";
