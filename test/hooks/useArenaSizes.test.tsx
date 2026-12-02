// useArenaSizes: the arena's sizes for the fight you are on.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FIGHTS } from "../../src/data/fights";
import { useArenaSizes } from "../../src/hooks/useArenaSizes";
import { FightContext } from "../../src/lib/fightScope";
import { TEST_FIGHT } from "../fixtures/testFight";

function Hitbox() {
  return <p>{useArenaSizes().hitbox}</p>;
}

test("it gives the sizes of the fight in the scope", () => {
  render(
    <FightContext value={{ fight: TEST_FIGHT, base: "/test" }}>
      <Hitbox />
    </FightContext>,
  );
  assert.ok(screen.getByText(String(TEST_FIGHT.arena.hitbox)));
});

test("a page with no fight draws with the first fight's sizes", () => {
  render(
    <FightContext value={{ fight: null, base: "" }}>
      <Hitbox />
    </FightContext>,
  );
  assert.ok(screen.getByText(String(FIGHTS[0].arena.hitbox)));
});
