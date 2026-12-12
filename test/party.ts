// The other players on a fight's Practice scenes and full fights, for the tests of their routes:
// each scene and fight built once per test file, the correct answers, and where the party stands.

import { zoneCenter } from "../src/lib/geometry";
import { partyNow } from "../src/lib/partyRoute";
import { buildPattern, canChange } from "../src/lib/practice";
import { stepZone } from "../src/lib/scoring";
import type { Drill, Fight, FightData, Point, Role, Scene, StepResult } from "../src/types";
import { CODES } from "./codes";
import { rolesOf } from "./roles";

/** One scene a drill builds: its quarter turns, the role it is built for and its code. */
export interface BuiltScene {
  sc: Scene;
  k: number;
  s: Role;
  code: string;
}

/** Each drill's scenes, built once for the whole file: the tests only read them. */
const scenes = new Map<string, BuiltScene[]>();
/** Every scene a drill of a fight builds for CODES and each role that plays it. A drill with no
    random part, variant or turn builds the same scene from every code, so it builds one. */
export function scenesOf(fight: FightData, d: Drill): BuiltScene[] {
  const key = `${fight.id} ${d.id}`;
  const built =
    scenes.get(key) ??
    rolesOf(fight, d.id).flatMap((role) =>
      (canChange(d) ? CODES : CODES.slice(0, 1)).map((code) => {
        const { scene, quarterTurns } = buildPattern(d, role, code);
        return { sc: scene, k: quarterTurns, s: role, code };
      }),
    );
  scenes.set(key, built);
  return built;
}

/** The drills of a fight whose scenes draw the whole party. */
export const drillsWithParty = (fight: FightData): Drill[] =>
  fight.drills.filter((d) => buildPattern(d, rolesOf(fight, d.id)[0], "K7Q2").scene.party);

/** Each full fight, built once for the whole file. */
const fights = new Map<string, Fight>();
/** A fight's full fight for a role and a code, with Random picks. */
export const fightOf = (data: FightData, role: Role, code: string): Fight => {
  const key = `${data.id} ${role} ${code}`;
  const f = fights.get(key) ?? data.fullFight.build(role, code, data.fullFight.random);
  fights.set(key, f);
  return f;
};

/** The correct answers of a scene, one step at a time. */
export function correctResults(sc: Scene): StepResult[] {
  const results: StepResult[] = [];
  for (const st of sc.steps) {
    const z = stepZone(st, results);
    if (!z) throw new Error("a step has no zone");
    const p = zoneCenter(z);
    results.push({ spot: p, correct: true, zone: z, drop: st.drop ? p : null });
  }
  return results;
}

/** Where the other players stand on a scene after each number of correct answers, 0 to all
    (partyNow), worked out once for the whole file: several tests read them. */
const standings = new WeakMap<Scene, Map<Role, Point>[]>();
export function partyAfter(fight: FightData, sc: Scene, k: number): Map<Role, Point>[] {
  const known = standings.get(sc);
  if (known) return known;
  const results = correctResults(sc),
    reach = { hitbox: fight.arena.hitbox, melee: fight.arena.melee },
    each = Array.from({ length: sc.steps.length + 1 }, (_x, j) => partyNow(sc, k, results.slice(0, j), reach, fight.arena.rockR ?? 0));
  standings.set(sc, each);
  return each;
}
