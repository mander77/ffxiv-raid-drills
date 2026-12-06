/* The arena picture's frame: its viewBox, the waymarks drawn on it, and where its floor sits in it. */

/** The picture's viewBox, in arena units: the 100 by 100 floor, with room around it for the
    compass (6 above, 4 on the other sides). */
export const ARENA_VIEW = { x: -4, y: -6, width: 108, height: 110 } as const;
/** The picture's width over its height. */
export const ARENA_ASPECT = ARENA_VIEW.width / ARENA_VIEW.height;

export interface Waymark {
  id: string;
  x: number;
  y: number;
  c: "red" | "yellow" | "blue" | "purple";
  /** Square (1 to 4) or round (A to D). */
  sq: boolean;
}

/** The waymarks of the fight, in arena units: the "Kindred Outside" preset (A to D 10 yalms from
    the middle; 1 to 4 at x 84 and 116, z 89 and 111 in the game), the set Hector's video uses so a
    Fire Breath marker can stand on the outer corner. */
export const WAYMARKS: readonly Waymark[] = [
  { id: "A", x: 50, y: 25, c: "red", sq: false },
  { id: "B", x: 75, y: 50, c: "yellow", sq: false },
  { id: "C", x: 50, y: 75, c: "blue", sq: false },
  { id: "D", x: 25, y: 50, c: "purple", sq: false },
  { id: "1", x: 10, y: 22.5, c: "red", sq: true },
  { id: "2", x: 90, y: 22.5, c: "yellow", sq: true },
  { id: "3", x: 90, y: 77.5, c: "blue", sq: true },
  { id: "4", x: 10, y: 77.5, c: "purple", sq: true },
];

/** A share of a whole, as a CSS percentage. */
function pct(part: number, whole: number): string {
  return `${(part / whole) * 100}%`;
}

/** The floor's top and bottom in the picture, as shares of the frame, for the side columns. */
export const FLOOR_TOP = pct(-ARENA_VIEW.y, ARENA_VIEW.height);
const FLOOR_BOTTOM = pct(ARENA_VIEW.height + ARENA_VIEW.y - 100, ARENA_VIEW.height);
/** How far the floor's right edge is from the frame's left, and its left edge from the frame's right. */
export const FLOOR_RIGHT = pct(-ARENA_VIEW.x + 100, ARENA_VIEW.width);
export const FLOOR_LEFT_FROM_RIGHT = pct(ARENA_VIEW.width + ARENA_VIEW.x, ARENA_VIEW.width);
/** The room beside the floor and under it in the picture, as shares of the frame's width (a margin
    in percent is a share of the width). The picture's room under the floor is as tall as the room
    beside it is wide. */
export const FLOOR_SIDE = pct(-ARENA_VIEW.x, ARENA_VIEW.width);

/** The CSS height of a side column. It starts at the floor's top and ends at the floor's bottom, or,
    given the room from the frame's top to the bottom of the screen, there when that is lower.
    Percentages are shares of the picture's height, as the column's `top` is. */
export function sideColumnHeight(room: number | undefined): string {
  const floor = `calc(100% - ${FLOOR_TOP} - ${FLOOR_BOTTOM})`;
  return room === undefined ? floor : `max(${floor}, calc(${room}px - ${FLOOR_TOP}))`;
}
