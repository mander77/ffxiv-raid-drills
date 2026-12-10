import { assert, test } from "vitest";
import { DRILLS, drillById } from "../../../../src/data/fights/m11s/drills";
import { READY_ROLES } from "../../../../src/lib/party";
import { canChange, drillFor } from "../../../../src/lib/practice";
import { assertLines } from "../../../lines";

test("every map drill builds for each role that plays it and every variant", () => {
  for (const m of DRILLS)
    for (const role of READY_ROLES.filter((x) => drillFor(m, x)))
      for (const v of m.variants ?? [null]) {
        const sc = m.build(role, v);
        assert.isAbove(sc.steps.length, 0, m.id);
        for (const st of sc.steps) {
          assert.ok(st.zone || st.zoneFrom, `${m.id}: step without a zone`);
          assertLines(st.answer, `${m.id} answer`);
        }
        assertLines(sc.setup, `${m.id} setup`);
        assertLines(sc.rule, `${m.id} rule`);
      }
});

test("drills with no random parts build the same pattern every time", () => {
  // JSON leaves out the zone functions, but keeps every drawn piece and every fixed zone.
  for (const m of DRILLS.filter((x) => !canChange(x)))
    for (const role of READY_ROLES.filter((x) => drillFor(m, x))) {
      const first = JSON.stringify(m.build(role, null));
      for (let i = 0; i < 20; i++)
        assert.equal(JSON.stringify(m.build(role, null)), first, `${m.id} changed between builds, so mark it random`);
    }
  assert.equal(DRILLS.filter((x) => !canChange(x)).length, 7, "7 fixed drills");
});

test("drillById finds a drill by its id, and throws for an id that is not one", () => {
  for (const d of DRILLS) assert.equal(drillById(d.id), d);
  assert.throws(() => drillById("m-nothing"), "No drill m-nothing");
});
