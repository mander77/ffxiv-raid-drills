// Great Wall of Fire: the scenes, with their text and what they draw, for the tanks who play it
// and for the party who only watches it.

import { addVec, angOf, CENTER } from "../../../../../lib/geometry";
import { standardAOEs } from "../../../../../lib/mechanics/genericAOEs";
import { isTank, otherTank, partyBy } from "../../../../../lib/party";
import { restSpot } from "../../../../../lib/rest";
import { byTank } from "../../../../../lib/roles";
import type { Boss, Drill, Point, Role, Scene, Step } from "../../../../../types";
import { ATTACK, REACH, WALL_SECOND_FACING, wallOfFire, wallTrail } from "../../attacks";
import { WALL_INVULN_RULE, WALL_NO_INVULN, WALL_OT_WAITS, WALL_SHARED_RULE } from "../../rules";
import { bossmod } from "../../sources";
import { BOSS } from "../shared";
import { WALL_INVULN_TANKS, WALL_TANKS } from "./plan";
import { WALL_STEP_OFF } from "./zones";

/** The boss once n steps are done: he follows the MT (the owner, 2026-12-10), so he faces the MT's
    spot of the next step, or of the last one once they are all done. `spots` are the tanks' spots
    at each step. */
const followsMt =
  (spots: ReadonlyArray<Record<"MT" | "OT", Point>>) =>
  (n: number): Boss => ({ ...BOSS, f: angOf(addVec(spots[Math.min(n, spots.length - 1)].MT, [BOSS.x, BOSS.y], -1)) });

/** The last step of both drills: the second line's fire trail goes off (BossMod's
    FirewallExplosion, a StandardAOEs), and a tank steps off it to `spot`, his spot in plan.ts.
    The builder draws the trail and fails at build if it hits the spot. The zone stays the
    fight's own (WALL_STEP_OFF): max melee is the boss's reach, which no builder knows.
    A builder's zone costs some milliseconds and the tests build this step many times, so each
    spot's part is built once (the step has only the MT's and the OT's spot). */
// TS note: Pick<Step, "zone" | ...> is a type with only those fields of Step.
type StepOff = Pick<Step, "zone" | "stand" | "reveal" | "hits">;
const STEP_OFF_PARTS = new Map<string, StepOff>();
function stepOffTrail(spot: Point): StepOff {
  const key = spot.join();
  let part = STEP_OFF_PARTS.get(key);
  if (!part) {
    const { reveal, hits } = standardAOEs(ATTACK, {
      ability: bossmod("WallExplosion"),
      at: [{ at: CENTER, facing: WALL_SECOND_FACING }],
      spot,
    });
    part = { zone: WALL_STEP_OFF, stand: spot, reveal, hits };
    STEP_OFF_PARTS.set(key, part);
  }
  return part;
}

/** The second Great Wall of Fire: the tanks share each hit, with no invuln, so it is back for
    Heartbreak Kick (the owner, 2026-12-04). */
function wallOfFireScene(role: Role): Scene {
  const other = otherTank(role),
    spot = (j: number, x: Role): Point => (isTank(x) ? WALL_TANKS[j][x] : restSpot(x, BOSS, REACH));
  return {
    setup: [
      "Second Great Wall of Fire: two Shared Tank Busters, each a line from the boss.",
      "The tanks share each one: one in front, one behind on the line.",
      WALL_NO_INVULN,
      "Each line leaves a fire trail that goes off a few seconds later.",
    ],
    ordered: true,
    boss: BOSS,
    bossByStep: followsMt(WALL_TANKS),
    overlays: [],
    party: { role },
    steps: [
      // The radius is the app's choice: well inside the line, clear of the boss's hitbox.
      {
        question: "The first Shared Tank Buster. Where do you stand?",
        zone: { c: spot(0, role), r: 4 },
        answer: byTank(role, {
          MT: ["North of the boss, in front on the line.", "OT stands behind you: you share the hit."],
          OT: ["North of the boss, behind MT on the line.", "You share the hit with MT."],
        }),
        reveal: [wallOfFire(CENTER, 0)],
        hits: [],
        party: partyBy(role, (x) => spot(0, x)),
      },
      {
        question: "The second one turns 45 degrees clockwise. Where now?",
        zone: { c: spot(1, role), r: 4 },
        answer: byTank(role, {
          OT: ["NE of the boss, in front on the line.", "MT stands behind you.", "Stay out of the first fire trail."],
          MT: ["NE of the boss, behind OT on the line.", "Stay out of the first fire trail."],
        }),
        // The first line's fire trail goes off just after the second hit: it must miss you.
        reveal: [wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)],
        hits: [wallTrail(CENTER, 0)],
        party: partyBy(role, (x) => spot(1, x)),
      },
      {
        question: "The second fire trail goes off on your line. Where do you go?",
        answer: ["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        ...stepOffTrail(spot(2, role)),
        party: partyBy(role, (x) => (x === other ? spot(2, x) : restSpot(x, BOSS, REACH))),
      },
    ],
    rule: WALL_SHARED_RULE,
  };
}

/** The first Great Wall of Fire: the MT takes both hits alone with an invuln, and the OT waits off
    the lines (the owner, 2026-12-04). The MT answers each hit; the OT has one spot to find. */
function wallOfFireInvulnScene(role: Role): Scene {
  return byTank(role, { MT: invulnMtScene, OT: invulnOtScene })();
}

/** Where player x stands at step j of the first Great Wall of Fire. */
const invulnSpot = (j: number, x: Role): Point => (isTank(x) ? WALL_INVULN_TANKS[j][x] : restSpot(x, BOSS, REACH));

const INVULN_SETUP = [
  "First Great Wall of Fire: two Tank Busters, each a line from the boss.",
  "MT uses an invuln and takes both hits alone.",
  WALL_OT_WAITS,
  "Each line leaves a fire trail that goes off a few seconds later.",
];

function invulnMtScene(): Scene {
  const role: Role = "MT";
  return {
    setup: INVULN_SETUP,
    ordered: true,
    boss: BOSS,
    bossByStep: followsMt(WALL_INVULN_TANKS),
    overlays: [],
    party: { role },
    steps: [
      // The radius is the app's choice, as in the shared version.
      {
        question: "The first Tank Buster. Where do you stand?",
        zone: { c: invulnSpot(0, role), r: 4 },
        answer: ["North of the boss, in front on the line.", "Invuln: you take both hits alone."],
        reveal: [wallOfFire(CENTER, 0)],
        hits: [],
        party: partyBy(role, (x) => invulnSpot(0, x)),
      },
      {
        question: "The second one turns 45 degrees clockwise. Where now?",
        zone: { c: invulnSpot(1, role), r: 4 },
        answer: ["NE of the boss, in front on the line.", "Your invuln still covers this hit.", "Stay out of the first fire trail."],
        reveal: [wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0)],
        hits: [wallTrail(CENTER, 0)],
        party: partyBy(role, (x) => invulnSpot(1, x)),
      },
      {
        question: "The second fire trail goes off on your line. Where do you go?",
        answer: ["Step out of the line, back to his front.", "Its fire trail goes off a few seconds after the hit."],
        ...stepOffTrail(invulnSpot(2, role)),
        party: partyBy(role, (x) => invulnSpot(2, x)),
      },
    ],
    rule: WALL_INVULN_RULE,
  };
}

function invulnOtScene(): Scene {
  const role: Role = "OT";
  const all = [wallOfFire(CENTER, 0), wallOfFire(CENTER, WALL_SECOND_FACING), wallTrail(CENTER, 0), wallTrail(CENTER, WALL_SECOND_FACING)];
  return {
    setup: INVULN_SETUP,
    ordered: true,
    boss: BOSS,
    overlays: [],
    party: { role },
    steps: [
      // One step, due as the last fire trail goes off: the OT waits there for the whole mechanic.
      // The MT is shown where it ends, stepped off the second line, as the full fight has it then.
      {
        question: "MT invulns both hits. Where do you wait?",
        zone: { c: invulnSpot(0, role), r: 4 },
        answer: ["NW of the boss, in max melee, off both lines.", "Stay out of both fire trails too."],
        reveal: all,
        hits: all,
        party: partyBy(role, (x) => invulnSpot(2, x)),
      },
    ],
    rule: WALL_INVULN_RULE,
  };
}

/** Great Wall of Fire for a player who does not play it: nothing to answer, so the full fight only
    moves the party with it (Fight.crowd). The tanks take the line busters at their spots, and the
    rest of the party stays in the rest formation. The first time (`invuln`) the MT takes both hits
    alone and the OT waits off the lines; the second time the tanks share each hit. */
export function wallOfFireCrowd(role: Role, invuln: boolean): Scene {
  const tanks = invuln ? invulnMtScene() : wallOfFireScene("MT"),
    spots = invuln ? WALL_INVULN_TANKS : WALL_TANKS;
  return {
    ...tanks,
    party: { role },
    steps: tanks.steps.map((st, j) => ({ ...st, party: partyBy(role, (x) => (isTank(x) ? spots[j][x] : restSpot(x, BOSS, REACH))) })),
  };
}

/** Practice's first Great Wall of Fire, with the MT's invuln (m-gwof-invuln). */
export const wallOfFireInvulnDrill: Drill["build"] = (role) => wallOfFireInvulnScene(role);
/** Practice's second Great Wall of Fire, shared (m-gwof). */
export const wallOfFireDrill: Drill["build"] = (role) => wallOfFireScene(role);
