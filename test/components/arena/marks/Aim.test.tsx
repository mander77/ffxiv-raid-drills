import { assert, test } from "vitest";
import { Aim } from "../../../../src/components/arena/marks/Aim";
import { drawInSvg } from "../../../render";

test("an aim is an outlined arrow: its halo, its shaft and its head", () => {
  const aim = drawInSvg(<Aim from={[50, 50]} to={[50, 20]} />).querySelector("g.aim");
  assert.ok(aim?.querySelector("path.halo"));
  assert.ok(aim?.querySelector("path.shaft"));
  assert.ok(aim?.querySelector("path.head"));
});
