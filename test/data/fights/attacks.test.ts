// The BossMod abilities of every fight's sources as standard attacks: M11S, and M10S, the draft fight.
import { assert, test } from "vitest";
import * as M10S from "../../../src/data/fights/m10s/source.gen";
import * as M11S from "../../../src/data/fights/m11s/source.gen";
import { standardAttacks } from "../../../src/lib/attacks";
import type { Point } from "../../../src/types";

const A = standardAttacks(M11S.BOSSMOD_ARENA_HALF);
const MID: Point = [50, 50];

test("each BossMod ability turns into its standard attack", () => {
  assert.equal(A.fromBossmod(M11S.BOSSMOD_ABILITIES.Cometite, MID)[0]?.t, "aoe");
  assert.equal(A.fromBossmod(M11S.BOSSMOD_ABILITIES.AssaultEvolvedScytheAOE, MID)[0]?.t, "donut");
  assert.equal(A.fromBossmod(M11S.BOSSMOD_ABILITIES.SweepingVictory, MID, 45)[0]?.t, "poly");
  assert.equal(A.fromBossmod(M11S.BOSSMOD_ABILITIES.FearsomeFireballCharge, MID)[0]?.t, "band");
  assert.equal(A.fromBossmod(M11S.BOSSMOD_ABILITIES.AssaultEvolvedSwordAOE, MID).length, 2);
  assert.deepEqual(A.fromBossmod(M11S.BOSSMOD_ABILITIES.AutoAttack, MID), [], "a single-target hit draws nothing");
  assert.deepEqual(A.fromBossmod(M10S.BOSSMOD_ABILITIES.DeepVarialBoss, MID), [{ t: "unknown", x: 50, y: 50 }]);
});

test("every ability of every fight draws, with no new code", () => {
  for (const [fight, gen] of [
    ["m10s", M10S],
    ["m11s", M11S],
  ] as const) {
    const kit = standardAttacks(gen.BOSSMOD_ARENA_HALF);
    for (const [name, ability] of Object.entries(gen.BOSSMOD_ABILITIES)) {
      const os = kit.fromBossmod(ability, MID);
      if (ability.shape !== "single-target") assert.isAbove(os.length, 0, `${fight} ${name}`);
    }
  }
});
