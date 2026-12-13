import { assert, test } from "vitest";
import { CENTER, inZone, polar } from "../../../src/lib/geometry";
import { protean } from "../../../src/lib/mechanics/protean";
import { ROLE_NAMES } from "../../../src/lib/party";
import type { Point, Role } from "../../../src/types";
import { ABILITY, ATTACK, clockSpot } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

const SPOTS = Object.fromEntries(ROLE_NAMES.map((who) => [who, clockSpot(who)])) as Record<Role, Point>;
const given = { ability: ABILITY.protean, from: CENTER, spots: SPOTS } as const;

test("protean: your zone is the wedge at your clock spot that the other cones miss", () => {
  const part = protean(ATTACK, { ...given, role: "MT" });
  assert.isTrue(inZone([50, 40], part.zone), "your clock spot");
  assert.isTrue(inZone(polar(10, 12), part.zone), "a little off it");
  assert.isFalse(inZone(polar(40, 12), part.zone), "in OT's cone, the next spot clockwise");
  assert.isFalse(inZone(polar(-40, 12), part.zone), "in R2's cone, the next spot counterclockwise");
  drawnMatchesRule(part.zone);
});

test("protean: your own cone is drawn toward you; the others' are toward their spots and must miss you", () => {
  const part = protean(ATTACK, { ...given, role: "H1" });
  assert.equal(part.reveal.length, 7, "a cone for each other player");
  assert.deepEqual(part.hits, part.reveal);
  assert.deepEqual(part.revealOnSpot?.([50, 70]), [ATTACK.cone(CENTER, 180, 30, 30)], "your cone points at your click");
  assert.deepEqual(part.party?.MT, SPOTS.MT);
  assert.notProperty(part.party, "H1");
});

test("protean: a missing spot or a spot in another cone fails at build", () => {
  const { MT: _mt, ...rest } = SPOTS;
  assert.throws(() => protean(ATTACK, { ...given, spots: rest, role: "MT" }), "protean: no spot for MT");
  assert.throws(() => protean(ATTACK, { ...given, spots: { ...SPOTS, MT: polar(40, 12) }, role: "MT" }), "protean: the spot");
});
