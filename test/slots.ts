// The slots each part of M11S is tested for.
import { DRILLS } from "../src/data/fights/m11s/drills";
import { READY_SLOTS } from "../src/lib/party";
import { drillFor } from "../src/lib/practice";
import type { SlotName } from "../src/types";

/** The slots a part is tested for: every slot you can pick, less those whose role does not play
    the drill with this id (Drill.roles). A card or a Timeline row is for every slot. */
export const slotsOf = (id: string): readonly SlotName[] => {
  const drill = DRILLS.find((d) => d.id === id);
  return drill ? READY_SLOTS.filter((s) => drillFor(drill, s)) : READY_SLOTS;
};
