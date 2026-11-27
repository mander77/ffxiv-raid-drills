import type { Marker } from "../../types";
import { Shape } from "./Shape";

interface HeadMarkerProps {
  /** Which marker: a stack marker when left out. */
  marker?: Marker;
  x: number;
  y: number;
  /** A stack marker's hits, shown under the player. */
  n?: number;
}

/** The marker on a player's head (a scene's headMark): a stack marker, a spread marker (a target
    circle) or a meteor marker, drawn on the player at (x, y). */
export function HeadMarker({ marker = "stack", x, y, n }: HeadMarkerProps) {
  switch (marker) {
    case "spread":
      return <Shape overlay={{ t: "target", x, y }} />;
    case "meteor":
      return <Shape overlay={{ t: "meteorMark", x, y }} />;
    case "stack":
      return <Shape overlay={{ t: "stackMark", x, y, n }} />;
  }
}
