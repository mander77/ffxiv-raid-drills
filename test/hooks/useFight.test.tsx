// useFight: the fight you are on.
import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { useFight } from "../../src/hooks/useFight";
import { FightContext } from "../../src/lib/fightScope";

afterEach(() => {
  vi.restoreAllMocks();
});

function Name() {
  return <p>{useFight().id}</p>;
}

test("it gives the fight in the scope", () => {
  render(
    <FightContext value={{ fight: M11S, base: "/m11s" }}>
      <Name />
    </FightContext>,
  );
  assert.ok(screen.getByText(M11S.id));
});

test("with no fight in the address it fails, and says why", () => {
  // React reports the error to the console too; keep the test output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
  assert.throws(
    () =>
      render(
        <FightContext value={{ fight: null, base: "" }}>
          <Name />
        </FightContext>,
      ),
    "useFight needs a fight in the address",
  );
});
