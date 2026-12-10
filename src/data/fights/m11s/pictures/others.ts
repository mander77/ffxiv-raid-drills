import { polar } from "../../../../lib/geometry";
import { ALL, ring, say, show, target } from "../../../../lib/picture";
import type { Picture, Role } from "../../../../types";
import { BOSS } from "../mechanics/shared";
import { FAKE, fakeCircle } from "./helpers";

/** These Learn pictures, by card id. */
export const OTHER_PICTURES: Partial<Record<string, (role: Role) => Picture>> = {
  "k-charyb": () => {
    const mt = polar(22.5, 20);
    return {
      overlays: ring(ALL, 20, 22.5, 45),
      boss: BOSS,
      after: [say("EVERYONE AT 1 HP", 8)],
      options: [
        show([say("EVERYONE AT 1 HP", 8)]),
        show([fakeCircle(mt, FAKE.buster), target(mt), say("THE TANK DIES", 8)]),
        show([fakeCircle(mt, FAKE.buster), target(mt), say("TANK BUSTER", 8)]),
        show([say("NOTHING HAPPENS", 8)]),
      ],
    };
  },
};
