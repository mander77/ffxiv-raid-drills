// M11S's known exceptions to the engine tests' checks (test/known.ts), each waiting for the owner.
import type { KnownCases } from "../../../known";

export const KNOWN: KnownCases = {
  late: [
    // When the sixth weapon is a sword, OT stands in its pocket NE and runs around two tornadoes to the
    // south tornado's bait (Hector's video, 6:25): about 0.6 seconds late without Sprint. Owner to check.
    { role: "OT", title: "Tornadoes", step: 1, max: 0.7 },
  ],
  // In Triple Tyrannhilation, the last rock's shadow, in the SW corner, has no room for seven marks
  // off the wall and the rock, so some stand closer, still hidden (owner, December 1: a pile there
  // is fine).
  crowded: ["m-meteor-4 step 1", "m-meteor-4 step 2", "m-meteor-4 step 3"],
};
