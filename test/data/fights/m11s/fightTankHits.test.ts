// The tank hits on the fight clock, as Watch the Correct Moves plays them. In a file of their own,
// so they run beside the other full-fight tests (fight.test.ts).
import { assert, test } from "vitest";
import { busterPieces } from "../../../../src/data/fights/m11s/attacks";
import { CHOICE_ROWS } from "../../../../src/data/fights/m11s/fight";
import { cactbot } from "../../../../src/data/fights/m11s/sources";
import { newFightState, seek, tanksAt, viewOf } from "../../../../src/lib/fight";
import { attackHits, dist } from "../../../../src/lib/geometry";
import { READY_ROLES } from "../../../../src/lib/party";
import { clock } from "../../../../src/lib/time";
import { choicesText } from "../../../../src/lib/watch";
import type { Point } from "../../../../src/types";
import { MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { buildFight as engineFight } from "../../../m11s";
import { FEW_FIGHT_CASES } from "../../../m11sCodes";

/** The fights these tests play: FEW_FIGHT_CASES (fixed codes, and each value of every pick),
    played by the roles in turn. The tanks stand where they do whoever you play, so each fight is
    read once, not once for every role. */
const CASES = FEW_FIGHT_CASES.map((c, i) => ({ ...c, role: READY_ROLES[i % READY_ROLES.length] }));

test("a tank hit draws no player marks, and hits the tanks where they stand at its time", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  for (const { role, code, choices } of CASES) {
    const s = newFightState("watch", engineFight(role, code, choices), { paused: true });
    for (const hit of s.hits.filter((h) => h.kind === "tank")) {
      seek(s, hit.time);
      const v = viewOf(s);
      const boss: Point = v.boss ? [v.boss.x, v.boss.y] : [50, 50];
      const tanks = tanksAt(s);
      const pieces = busterPieces(hit.name, boss, tanks);
      const where = `${hit.name} at ${clock(hit.time)} as ${role}, ${s.fight.code} ${choicesText(CHOICE_ROWS, choices) || "random"}`;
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
        const first = hit.time < cactbot("Great Wall of Fire 1", 2);
        assert.ok(attackHits(line, tanks.MT), `${where}: MT out of the line`);
        assert.equal(attackHits(line, tanks.OT), !first, `${where}: OT ${first ? "in" : "out of"} the line`);
        assert.lengthOf(targets, first ? 1 : 2, where);
      }
    }
  }
});
