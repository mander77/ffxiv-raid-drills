// The other players on a fight's Practice scenes and full fights, for the tests of their routes:
// each scene and fight built once per test file, the correct answers, and where the party stands.
import type { FightData } from "../src/data/fights/types";
import { stepZone, zoneCenter } from "../src/lib/geometry";
import { partyNow } from "../src/lib/partyRoute";
import { buildPattern, changes } from "../src/lib/practice";
import type { Drill, Fight, Point, Scene, SlotName, StepResult } from "../src/types";
import { CODES } from "./codes";
import { slotsOf } from "./slots";

/** One scene a drill builds: its quarter turns, the slot it is built for and its code. */
export interface BuiltScene {
  sc: Scene;
  k: number;
  s: SlotName;
  code: string;
}

/** Each drill's scenes, built once for the whole file: the tests only read them. */
const scenes = new Map<string, BuiltScene[]>();
/** Every scene a drill of a fight builds for CODES and each slot that plays it. A drill with no
    random part, variant or turn builds the same scene from every code, so it builds one. */
export function scenesOf(fight: FightData, d: Drill): BuiltScene[] {
  const key = `${fight.id} ${d.id}`;
  const built =
    scenes.get(key) ??
    slotsOf(fight, d.id).flatMap((s) =>
      (changes(d) ? CODES : CODES.slice(0, 1)).map((code) => {
        const { scene, quarterTurns } = buildPattern(d, s, code);
        return { sc: scene, k: quarterTurns, s, code };
      }),
    );
  scenes.set(key, built);
  return built;
}

/** The drills of a fight whose scenes draw the whole party. */
export const drillsWithParty = (fight: FightData): Drill[] =>
  fight.drills.filter((d) => buildPattern(d, slotsOf(fight, d.id)[0], "K7Q2").scene.party);

/** Each full fight, built once for the whole file. */
const fights = new Map<string, Fight>();
/** A fight's full fight for slot s and a code, with Random picks. */
export const fightOf = (data: FightData, s: SlotName, code: string): Fight => {
  const key = `${data.id} ${s} ${code}`;
  const f = fights.get(key) ?? data.fullFight.build(s, code, data.fullFight.random);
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
    results.push({ p, correct: true, z, drop: st.drop ? p : null });
  }
  return results;
}

/** Where the other players stand on a scene after each number of correct answers, 0 to all
    (partyNow), worked out once for the whole file: several tests read them. */
const standings = new WeakMap<Scene, Map<SlotName, Point>[]>();
export function partyAfter(fight: FightData, sc: Scene, k: number): Map<SlotName, Point>[] {
  const known = standings.get(sc);
  if (known) return known;
  const results = correctResults(sc),
    reach = { hitbox: fight.arena.hitbox, melee: fight.arena.melee },
    each = Array.from({ length: sc.steps.length + 1 }, (_x, j) => partyNow(sc, k, results.slice(0, j), reach, fight.arena.rock));
  standings.set(sc, each);
  return each;
}
