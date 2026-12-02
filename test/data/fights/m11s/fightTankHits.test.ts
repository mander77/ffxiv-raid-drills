// The tank hits on the fight clock, as Watch the Correct Moves plays them. In a file of their own,
// so they run beside the other full-fight tests (fight.test.ts).
import { assert, test } from "vitest";
import { busterPieces } from "../../../../src/data/fights/m11s/attacks";
import { newFightState, seek, tanksAt, viewOf } from "../../../../src/lib/fight";
import { attackHits, dist } from "../../../../src/lib/geometry";
import { READY_SLOTS } from "../../../../src/lib/party";
import { clock } from "../../../../src/lib/time";
import type { Point } from "../../../../src/types";
import { eachCode } from "../../../codes";
import { buildFight as engineFight, MANY_FIGHTS_TIMEOUT } from "../../../m11s";

test("a tank hit draws no player marks, and hits the tanks where they stand at its time", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const slot of READY_SLOTS)
    eachCode(10, (code) => {
      const s = newFightState("watch", engineFight(slot, code), { paused: true });
      for (const hit of s.hits.filter((h) => h.kind === "tank")) {
        seek(s, hit.t);
        const v = viewOf(s);
        const boss: Point = v.boss ? [v.boss.x, v.boss.y] : [50, 50];
        const tanks = tanksAt(s);
        const pieces = busterPieces(hit.name, boss, tanks);
        const where = `${hit.name} at ${clock(hit.t)} as ${slot}, ${s.fight.code}`;
        assert.notOk(
          pieces.some((o) => o.t === "mark"),
          `${where}: the tanks' own marks are on the arena`,
        );
        // Each target circle is on a tank where it stands.
        const targets = pieces.flatMap((o) => (o.t === "target" ? [[o.x, o.y] as Point] : []));
        for (const p of targets)
          assert.ok(
            [tanks.MT, tanks.OT].some((t) => dist(t, p) < 0.01),
            `${where}: a target off the tanks`,
          );
        if (hit.name.startsWith("Raw Steel")) assert.isEmpty(pieces, `${where}: its drill draws its hits`);
        else assert.lengthOf(targets, 2, where);
        // Great Wall of Fire: both tanks stand in its line, whoever you play.
        const line = pieces.find((o) => o.t === "band");
        if (hit.name.startsWith("Great Wall of Fire")) {
          if (line?.t !== "band") throw new Error(`${where}: no line`);
          for (const who of ["MT", "OT"] as const) assert.ok(attackHits(line, tanks[who]), `${where}: ${who} out of the line`);
        }
      }
    });
});
