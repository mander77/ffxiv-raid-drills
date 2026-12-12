// Every fight, the test fight too: all mechanic text is short lines, 16 words at most, never a
// paragraph. A player reads it at a glance. That is a drill's setup, rule and step answers, a
// card's explanation and rule, and the timeline's "what you do", for every role that sees it.

import { assert, describe, test } from "vitest";
import { READY_ROLES } from "../../../src/lib/party";
import type { Scene } from "../../../src/types";
import { ENGINE_FIGHTS } from "../../fights";
import { assertLines } from "../../lines";
import { scenesOf } from "../../party";
import { rolesOf } from "../../roles";

/** A scene's text: its setup, its rule and each step's answer. */
function assertSceneLines(sc: Scene, what: string): void {
  assertLines(sc.setup, `${what} setup`);
  assertLines(sc.rule, `${what} rule`);
  sc.steps.forEach((st, i) => {
    assertLines(st.answer, `${what} step ${i + 1} answer`);
  });
}

describe.each(ENGINE_FIGHTS)("$id: mechanic text is short lines", (fight) => {
  test("every drill, for each role that plays it, each variant and each code", () => {
    assert.isNotEmpty(fight.drills);
    for (const d of fight.drills) {
      for (const role of rolesOf(fight, d.id))
        for (const v of d.variants ?? [null]) assertSceneLines(d.build(role, v), `${d.id} ${role} ${v ?? ""}`);
      for (const { sc, s: role, code } of scenesOf(fight, d)) assertSceneLines(sc, `${d.id} ${role} ${code}`);
    }
  });

  test("every Learn card and timeline card, for each role", () => {
    for (const card of [...fight.learnCards, ...fight.timelineCards])
      for (const role of rolesOf(fight, card.id)) {
        const q = card.build(role);
        assertLines(q.why, `${card.id} ${role} why`);
        assertLines(q.rule, `${card.id} ${role} rule`);
      }
  });

  test("every timeline row's what you do, for each role", () => {
    assert.isNotEmpty(fight.timeline);
    for (const row of fight.timeline) for (const role of READY_ROLES) assertLines(row.job(role), `${row.time} ${row.name} ${role}`);
  });
});
