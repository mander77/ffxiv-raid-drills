import { assert, test } from "vitest";
import { Turn } from "../../../../src/components/arena/marks/Turn";
import { drawInSvg } from "../../../render";

test("the boss's turn is an outlined arc with an arrowhead", () => {
  const turn = drawInSvg(<Turn at={[50, 50]} r={10} from={0} to={90} />).querySelector("g.turnarrow");
  assert.ok(turn?.querySelector("path.shaft"));
  assert.ok(turn?.querySelector("path.head"));
});
