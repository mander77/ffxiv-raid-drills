// useFightLink: the address of a page in the fight you are on.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { useFightLink } from "../../src/hooks/useFightLink";
import { FightContext } from "../../src/lib/fightScope";

function Links() {
  const link = useFightLink();
  return <p>{`${link("/learn/k-sword")} ${link("/")}`}</p>;
}

test("with a fight in the address, each page's address starts with it", () => {
  render(
    <FightContext value={{ fight: M11S, base: "/m11s" }}>
      <Links />
    </FightContext>,
  );
  assert.ok(screen.getByText("/m11s/learn/k-sword /m11s"));
});

test("with none, the addresses stay as they are", () => {
  render(<Links />);
  assert.ok(screen.getByText("/learn/k-sword /"));
});
