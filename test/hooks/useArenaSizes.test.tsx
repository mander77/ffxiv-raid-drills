// useArenaSizes: the arena's sizes for the fight you are on.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { useArenaSizes } from "../../src/hooks/useArenaSizes";
import { FightDataContext } from "../../src/lib/fightScope";
import { TEST_FIGHT } from "../fixtures/testFight";

function Hitbox() {
  return <p>{useArenaSizes().hitbox}</p>;
}

test("it gives the sizes of the fight you are on", () => {
  render(
    <FightDataContext value={TEST_FIGHT}>
      <Hitbox />
    </FightDataContext>,
  );
  assert.ok(screen.getByText(String(TEST_FIGHT.arena.hitbox)));
});
