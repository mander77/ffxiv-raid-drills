// ArenaLabel: a name tag on the arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { ArenaLabel, type LabelLook } from "../../../src/components/arena/ArenaLabel";
import { staticMarkup } from "../../render";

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

test("an arena label is a box with its text, centred on its spot, in its colour", () => {
  const html = staticMarkup(<ArenaLabel at={[40, 20]} text="Go here" w={14} h={4.2} look="pick" />);
  assert.equal(
    html,
    '<g class="zlabel pick"><rect x="33" y="17.9" width="14" height="4.2" rx=".9"></rect><text x="40" y="20">Go here</text></g>',
  );
  assert.include(staticMarkup(<ArenaLabel at={[40, 20]} text="G1 / H1" w={16} h={4.6} look="correct" />), 'class="zlabel"');
});
