import type { Overlay } from "../../types";
import { Shape } from "./Shape";

export interface PiecesProps {
  /** The pieces to draw, bottom first. */
  pieces: readonly Overlay[];
}

/** A list of pieces on the arena, drawn in order: one layer of a picture (see pieceLayers). */
export function Pieces({ pieces }: PiecesProps) {
  // biome-ignore lint/suspicious/noArrayIndexKey: a picture's pieces never change order.
  return pieces.map((o, i) => <Shape key={i} overlay={o} />);
}
