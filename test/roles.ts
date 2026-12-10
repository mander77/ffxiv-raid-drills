// The roles each part of a fight is tested for.

import { READY_ROLES } from "../src/lib/party";
import { drillFor } from "../src/lib/practice";
import type { FightData, Role } from "../src/types";

/** The roles a part of the fight is tested for: every role you can pick, less those whose job type
    does not play the drill with this id (Drill.jobTypes). A card or a Timeline row is for every role. */
export const rolesOf = (fight: FightData, id: string): readonly Role[] => {
  const drill = fight.drills.find((d) => d.id === id);
  return drill ? READY_ROLES.filter((role) => drillFor(drill, role)) : READY_ROLES;
};
