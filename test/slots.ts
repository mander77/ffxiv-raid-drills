// The slots each part of a fight is tested for.
import type { FightData } from "../src/data/fights/types";
import { READY_SLOTS } from "../src/lib/party";
import { drillFor } from "../src/lib/practice";
import type { SlotName } from "../src/types";

/** The slots a part of the fight is tested for: every slot you can pick, less those whose role
    does not play the drill with this id (Drill.roles). A card or a Timeline row is for every slot. */
export const slotsOf = (fight: FightData, id: string): readonly SlotName[] => {
  const drill = fight.drills.find((d) => d.id === id);
  return drill ? READY_SLOTS.filter((s) => drillFor(drill, s)) : READY_SLOTS;
};
