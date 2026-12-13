import { assert, test } from "vitest";
import { dist, inZone } from "../../../src/lib/geometry";
import { spread, stack } from "../../../src/lib/mechanics/stackSpread";
import { ROLE_NAMES } from "../../../src/lib/party";
import type { Point } from "../../../src/types";
import { ABILITY, ATTACK, PLAN } from "../../fixtures/testFight/library";
import { drawnMatchesRule } from "../../zones";

test("spread: the step's spread, a circle on every player, and the others at their spots", () => {
  const part = spread(ATTACK, { ability: ABILITY.spread, role: "H1", spots: PLAN.spread });
  assert.deepEqual(part.spread, { r: 12 });
  assert.equal(part.reveal.length, 7, "every other player's circle, on their spot");
  // Your own circle is on you: it is drawn where you clicked, not on the plan's spot.
  assert.deepEqual(part.revealOnSpot?.([22, 52]), [{ t: "aoe", x: 22, y: 52, r: 12 }]);
  assert.equal(part.hits.length, 7, "every circle but yours must miss you");
  assert.deepEqual(part.party?.MT, PLAN.spread.MT);
  assert.notProperty(part.party, "H1");
});

test("spread: the zone is around your spot, a spread from every other player", () => {
  const { zone } = spread(ATTACK, { ability: ABILITY.spread, role: "H1", spots: PLAN.spread });
  assert.isTrue(inZone(PLAN.spread.H1, zone));
  assert.isTrue(inZone([5, 50], zone), "as far as the spread allows");
  for (const who of ROLE_NAMES) if (who !== "H1") assert.isFalse(inZone(PLAN.spread[who], zone));
  assert.isFalse(inZone([26, 38], zone), "within M1's spread");
  drawnMatchesRule(zone);
});

test("spread: a reach keeps the zone near your spot", () => {
  const { zone } = spread(ATTACK, { ability: ABILITY.spread, role: "H1", spots: PLAN.spread, reach: 6 });
  assert.deepEqual(zone, { c: PLAN.spread.H1, r: 6 });
});

test("spread: players who carry no circle may stand together, out of every circle", () => {
  const spots = { ...PLAN.spread, ...PLAN.spreadNoTanks };
  const on = ROLE_NAMES.filter((who) => who !== "MT" && who !== "OT");
  const tank = spread(ATTACK, { ability: ABILITY.spread, role: "MT", spots, on });
  assert.deepEqual(tank.spread, { r: 12, on });
  assert.equal(tank.reveal.length, 6, "no circle on a tank");
  assert.isUndefined(tank.revealOnSpot, "nor on you, a tank");
  assert.isTrue(inZone(PLAN.spreadNoTanks.OT, tank.zone), "beside the other tank");
  assert.isFalse(inZone([30, 20], tank.zone), "in M1's circle");
  const melee = spread(ATTACK, { ability: ABILITY.spread, role: "M1", spots, on });
  assert.isFalse(inZone([40, 14], melee.zone), "your circle would reach a tank");
});

test("spread: a spread with a head icon shows its spread marker on each player, yours on you", () => {
  // As BossMod's SpreadFromIcon: the game puts the spread marker on every player it goes on.
  const part = spread(ATTACK, { ability: { ...ABILITY.spread, components: ["SpreadFromIcon"] }, role: "H1", spots: PLAN.spread });
  assert.deepEqual(part.reveal.filter((o) => o.t === "target").length, 7);
  assert.deepEqual(part.revealOnSpot?.([22, 52]), [
    { t: "aoe", x: 22, y: 52, r: 12 },
    { t: "target", x: 22, y: 52 },
  ]);
  assert.isFalse(
    part.hits.some((o) => o.t === "target"),
    "a marker is not an attack",
  );
  // A spread the game puts on cast targets (SpreadFromCastTargets) has no marker.
  const plain = spread(ATTACK, { ability: { ...ABILITY.spread, components: ["SpreadFromCastTargets"] }, role: "H1", spots: PLAN.spread });
  assert.isFalse([...plain.reveal, ...(plain.revealOnSpot?.([22, 52]) ?? [])].some((o) => o.t === "target"));
});

test("spread: a spot inside another player's spread, or a missing spot, fails at build", () => {
  const close = { ...PLAN.spread, H1: [30, 36] as Point };
  assert.throws(
    () => spread(ATTACK, { ability: ABILITY.spread, role: "H1", spots: close }),
    "spread: the spot (30.0, 36.0) is in an attack",
  );
  assert.throws(() => spread(ATTACK, { ability: ABILITY.spread, role: "H1", spots: { MT: [50, 20] } }), "spread: no spot for H1");
  assert.throws(() => spread(ATTACK, { ability: ABILITY.cast, role: "H1", spots: PLAN.spread }), "not a circle");
});

test("stack: a party stack is one stack of eight, and everyone stands with you", () => {
  const part = stack(ATTACK, { ability: ABILITY.stack, role: "R2", stacks: [{ at: PLAN.partyStack, players: ROLE_NAMES }] });
  assert.deepEqual(part.zone, { c: PLAN.partyStack, r: 10 });
  assert.deepEqual(part.reveal, [], "no other stack to show");
  // Your own stack is on you: it is drawn where you clicked, not on the plan's spot.
  assert.deepEqual(part.revealOnSpot?.([46, 70]), [{ t: "aoe", x: 46, y: 70, r: 10 }]);
  assert.deepEqual(part.hits, [], "your own stack is the one you take");
  assert.equal(Object.keys(part.party ?? {}).length, 7);
  assert.equal(part.party?.MT, "you");
});

test("stack: with several stacks, yours is your zone and the others must miss you", () => {
  const part = stack(ATTACK, { ability: ABILITY.stack, role: "H1", stacks: PLAN.pairStacks, min: 2, max: 2 });
  assert.deepEqual(part.zone, { c: [25, 75], r: 10 });
  assert.equal(part.hits.length, 3);
  assert.deepEqual(part.reveal, part.hits, "the other three stacks show, each on its spot");
  assert.lengthOf(part.revealOnSpot?.([27, 77]) ?? [], 1, "and yours on you");
  assert.equal(part.party?.M1, "you");
  // The player a stack is on stands on its spot, and their partner beside them. With nobody named,
  // both stand around the spot.
  const ot = part.party?.OT;
  if (!ot || ot === "you") throw new Error("OT stands in their own stack");
  assert.isAbove(dist(ot, [75, 25]), 2.4, "beside the spot");
  assert.deepEqual(part.party?.MT, [25, 25]);
  const r1 = part.party?.R1;
  if (!r1 || r1 === "you") throw new Error("R1 stands in their own stack");
  assert.isAbove(dist(r1, [25, 25]), 2.4, "not on MT's mark");
  assert.isBelow(dist(r1, [25, 25]), 10, "in their stack's circle");
});

test("stack: a stack with a head icon shows its stack marker on each stack, yours on you", () => {
  // As BossMod's StackWithIcon: the game puts the stack marker on the player the stack goes on.
  const marked = { ...ABILITY.stack, components: ["StackWithIcon"] };
  const part = stack(ATTACK, { ability: marked, role: "H1", stacks: PLAN.pairStacks, min: 2, max: 2, hits: 3 });
  assert.deepEqual(
    part.reveal.filter((o) => o.t === "stackMark"),
    [
      { t: "stackMark", x: 25, y: 25, n: 3 },
      { t: "stackMark", x: 75, y: 25, n: 3 },
      { t: "stackMark", x: 75, y: 75, n: 3 },
    ],
    "a marker on each other stack's spot",
  );
  assert.deepEqual(part.revealOnSpot?.([27, 77]), [
    { t: "aoe", x: 27, y: 77, r: 10 },
    { t: "stackMark", x: 27, y: 77, n: 3 },
  ]);
  // A stack the game puts on cast targets (StackWithCastTargets) has no marker.
  const unmarked = stack(ATTACK, {
    ability: { ...ABILITY.stack, components: ["StackWithCastTargets"] },
    role: "H1",
    stacks: PLAN.pairStacks,
  });
  assert.isFalse([...unmarked.reveal, ...(unmarked.revealOnSpot?.([27, 77]) ?? [])].some((o) => o.t === "stackMark"));
});

test("stack: where two stacks overlap, only the part of yours outside the other is correct", () => {
  const stacks = [
    { at: [40, 50] as Point, players: ["MT", "H1"] as const },
    { at: [56, 50] as Point, players: ["OT", "H2"] as const },
  ];
  const { zone } = stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks });
  assert.isTrue(inZone([36, 50], zone));
  assert.isFalse(inZone([48, 50], zone), "in both stacks");
  drawnMatchesRule(zone);
});

test("stack: a player in no stack or in two, or a stack of the wrong size, fails at build", () => {
  const pairs = PLAN.pairStacks;
  assert.throws(() => stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks: pairs.slice(1) }), "stack: MT is in 0 stacks, not 1");
  assert.throws(
    () => stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks: [...pairs, pairs[0]] }),
    "stack: MT is in 2 stacks, not 1",
  );
  assert.throws(
    () => stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks: pairs, min: 4 }),
    "stack: a stack of 2 (MT, R1), outside 4 to Infinity",
  );
  assert.throws(() => stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks: [{ at: [50, 50], players: ["MT"] }] }), "a stack of 1");
  assert.throws(
    () => stack(ATTACK, { ability: ABILITY.stack, role: "MT", stacks: [{ at: [50, 50], players: ["MT", "OT"], on: "H1" }] }),
    "H1 is not in the stack they are on",
  );
});
