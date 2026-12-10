// What every phase of the full fight uses: a drill's scene, and a stand-in for a scene built later.

import type { Role, Scene } from "../../../../types";
import { drillById } from "../drills";

/** A stretch's scene until it is built, at the end of buildFight. */
export const LATER: Scene = { setup: [], rule: [], steps: [], overlays: [] };

export function drill(id: string, role: Role, variant: string | null = null): Scene {
  return drillById(id).build(role, variant);
}
