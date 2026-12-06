// What every phase of the full fight uses: a drill's scene, and a stand-in for a scene built later.

import type { Scene, SlotName } from "../../../../types";
import { drillById } from "../drills";

/** A stretch's scene until it is built, at the end of buildFight. */
export const LATER: Scene = { setup: [], rule: [], steps: [], overlays: [] };

export function drill(id: string, s: SlotName, variant: string | null = null): Scene {
  return drillById(id).build(s, variant);
}
