// Arena Split: a tethered player stretches their tether across the arena (the owner, 2026-12-03).
// A portal in the south half means a spot at the north end, and the other way round. A spot at
// the portal's own end is incorrect, even where the tether would be long enough.
import { assert } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { lineupPlan, type SplitEnd, type SplitHalf, type SplitSide, splitRound } from "../../../../src/data/fights/m11s/mechanics/split";
import { inZone, stepZone, zoneCenter } from "../../../../src/lib/geometry";
import { withSeed } from "../../../../src/lib/random";
import type { Point, Scene, SlotName, StepResult } from "../../../../src/types";
import { MANY_FIGHTS_TIMEOUT } from "../../../m11s";
import { eachFight, fightTest as test } from "../../../m11sCodes";
import { slotsOf } from "../../../slots";

/** The end of the arena a point is in: north above the middle, south below it. */
const endOf = (p: Point): SplitEnd => (p[1] < 50 ? "north" : "south");
const opposite = (e: SplitEnd): SplitEnd => (e === "north" ? "south" : "north");
/** Every point of the arena's floor, one unit apart, to read a zone's whole area. */
const GRID: Point[] = Array.from({ length: 101 * 101 }, (_x, i): Point => [i % 101, Math.floor(i / 101)]);

/** In a round of tethers, when they resolve: your correct area and every other tethered player's
    spot are at the end opposite their portal, and no correct spot is at the portal's end. */
function assertCrossed(sc: Scene, s: SlotName, what: string): void {
  const k = sc.tethersResolve;
  if (k === undefined) throw new Error(`${what}: the tethers never resolve`);
  // Answer each step before it at its shown spot, as the moving marker does.
  const results: StepResult[] = [];
  for (const st of sc.steps.slice(0, k)) {
    const z = stepZone(st, results);
    if (!z) throw new Error(`${what}: ${st.q} has no zone`);
    const p = zoneCenter(z);
    results.push({ p, correct: true, z, drop: st.drop ? p : null });
  }
  const step = sc.steps[k];
  if (sc.tether) {
    const z = stepZone(step, results);
    if (!z) throw new Error(`${what}: the tether step has no zone`);
    const across = opposite(endOf(sc.tether.portal)),
      inside = GRID.filter((p) => inZone(p, z));
    assert.isAbove(inside.length, 0, `${what}: a correct spot is left`);
    assert.ok(
      inside.every((p) => endOf(p) === across),
      `${what}: ${s}'s portal is at the ${endOf(sc.tether.portal)} end, so every correct spot is at the ${across} end`,
    );
  }
  for (const [who, portal] of Object.entries(sc.partyTethers ?? {})) {
    const p = step.party?.[who as SlotName];
    if (!Array.isArray(p)) throw new Error(`${what}: ${who} has no spot when the tethers resolve`);
    assert.equal(endOf(p as Point), opposite(endOf(portal)), `${what}: ${who} stretches across from their portal`);
  }
}

const SIDES: SplitSide[] = ["west", "east"],
  ENDS: SplitEnd[] = ["north", "south"],
  HALVES: SplitHalf[] = ["inner", "outer"];

test("Arena Split: each tether stretches across, at the end opposite its portal, in every round", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const s of slotsOf(M11S, "m-split-fire"))
    for (const side of SIDES)
      for (const end of ENDS)
        for (const covered of HALVES)
          for (const tether of [true, false])
            for (const endsSide of SIDES) {
              const sc = splitRound(s, { tether, side, end, covered, endsSide, plan: lineupPlan(s, tether, { side, end }) });
              assertCrossed(sc, s, `${s} ${side} ${end} ${covered} ${tether ? "tether" : "marker"} ${endsSide}`);
            }
});

test("Arena Split: Practice's Fire Breath stretches every tether across, for every slot", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  const d = DRILLS.find((x) => x.id === "m-split-fire");
  if (!d) throw new Error("missing drill m-split-fire");
  for (const s of slotsOf(M11S, d.id))
    for (const variant of d.variants ?? [null])
      for (let i = 0; i < 40; i++)
        assertCrossed(
          withSeed(`X${i}`, () => d.build(s, variant)),
          s,
          `${s} ${variant} X${i}`,
        );
});

test("Arena Split: the full fight stretches every tether across, in both rounds", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  for (const s of slotsOf(M11S, "m-split-fire"))
    eachFight(fights(s), (f) => {
      const rounds = f.segs.filter((seg) => seg.drills[0] === "m-split-fire");
      assert.equal(rounds.length, 2, s);
      for (const [i, seg] of rounds.entries()) assertCrossed(seg.scene, s, `${s} round ${i + 1}`);
    });
});
