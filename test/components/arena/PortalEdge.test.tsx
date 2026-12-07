// Your portal off the picture: a portal at the picture's edge, named for the half it is in.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { PortalEdge } from "../../../src/components/arena/PortalEdge";
import { drawInSvg } from "../../render";

test("it stands where the tether leaves the picture and says the portal's half", () => {
  drawInSvg(<PortalEdge at={[66.5, 41.2]} half="south" />);
  const edge = screen.getByLabelText("Your portal, south half");
  assert.equal(edge.getAttribute("transform"), "translate(66.5 41.2)");
  assert.equal(edge.querySelector("text")?.textContent, "S");
});

test("with no spot yet it is drawn hidden, for the fight clock to move", () => {
  drawInSvg(<PortalEdge at={null} half="north" />);
  const edge = screen.getByLabelText("Your portal, north half", { selector: "g" });
  assert.equal(edge.style.display, "none");
  assert.equal(edge.querySelector("text")?.textContent, "N");
});
