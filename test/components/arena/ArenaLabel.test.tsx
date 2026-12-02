// ArenaLabel: a name tag on the arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { ArenaLabel, type LabelLook } from "../../../src/components/arena/ArenaLabel";

const draw = (look: LabelLook) =>
  render(
    <svg aria-label="arena">
      <title>arena</title>
      <ArenaLabel at={[50, 20]} text="MT" w={8} h={4} look={look} />
    </svg>,
  );

test("its box is centred on the spot, with the text in the middle", () => {
  draw("correct");
  const text = screen.getByText("MT");
  assert.equal(text.getAttribute("x"), "50");
  const box = text.previousElementSibling;
  assert.equal(box?.getAttribute("x"), "46");
  assert.equal(box?.getAttribute("y"), "18");
});

test("your own spot has the plain look; another look adds its class", () => {
  draw("correct");
  assert.equal(screen.getByText("MT").parentElement?.getAttribute("class"), "zlabel");
  draw("later");
  assert.equal(screen.getAllByText("MT")[1].parentElement?.getAttribute("class"), "zlabel later");
});
