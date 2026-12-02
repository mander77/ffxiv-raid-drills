// useFightScope: the fight in the address, for a component.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { FIGHTS } from "../../src/data/fights";
import { useFightScope } from "../../src/hooks/useFightScope";
import { FightContext } from "../../src/lib/fightScope";

function Scope() {
  const { fight, base } = useFightScope();
  return <p>{`${fight?.id ?? "none"} [${base}]`}</p>;
}

test("with no provider above it, it gives the first fight and no base", () => {
  render(<Scope />);
  assert.ok(screen.getByText(`${FIGHTS[0].id} []`));
});

test("it reads the scope its provider gives", () => {
  render(
    <FightContext value={{ fight: null, base: "" }}>
      <Scope />
    </FightContext>,
  );
  assert.ok(screen.getByText("none []"));
});
