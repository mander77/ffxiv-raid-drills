// The tank hits on the fight clock, as Watch the Correct Moves plays them. In a file of their own,
// so they run beside the other full-fight tests (fight.test.ts).
import { assert, test } from "vitest";
import { busterPieces } from "../../../../src/data/fights/m11s/attacks";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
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
        const wall = hit.name.startsWith("Great Wall of Fire");
        if (hit.name.startsWith("Raw Steel")) assert.isEmpty(pieces, `${where}: its drill draws its hits`);
        else if (!wall) assert.lengthOf(targets, 2, where);
        // Great Wall of Fire, whoever you play: the first time the MT takes both hits alone with an
        // invuln and the OT stays out of the line; the second time both tanks stand in it. A target
        // circle is on each tank in the line.
        const line = pieces.find((o) => o.t === "band");
        if (wall) {
          if (line?.t !== "band") throw new Error(`${where}: no line`);
          const first = hit.t < cactbot("Great Wall of Fire 1", 2);
          assert.ok(attackHits(line, tanks.MT), `${where}: MT out of the line`);
          assert.equal(attackHits(line, tanks.OT), !first, `${where}: OT ${first ? "in" : "out of"} the line`);
          assert.lengthOf(targets, first ? 1 : 2, where);
        }
      }
    });
});
