// useFight: the data of the fight you are on.
import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { useFight } from "../../src/hooks/useFight";
import { FightDataContext } from "../../src/lib/fightScope";
import { TEST_FIGHT } from "../fixtures/testFight";

afterEach(() => {
  vi.restoreAllMocks();
});

function Name() {
  return <p>{useFight().id}</p>;
}

test("it gives the fight that FightGate loaded", () => {
  render(
    <FightDataContext value={TEST_FIGHT}>
      <Name />
    </FightDataContext>,
  );
  assert.ok(screen.getByText(TEST_FIGHT.id));
});

test("outside a fight's pages it fails, and says why", () => {
  // React reports the error to the console too; keep the test output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
  assert.throws(() => render(<Name />), "useFight needs a fight");
});
