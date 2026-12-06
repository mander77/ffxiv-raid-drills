// StickyBar: the bar itself. Whether it sticks below lg is the browser's CSS: e2e/layout.spec.ts.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { StickyBar } from "../../src/components/StickyBar";

test("a sticky bar holds its bar", () => {
  render(
    <StickyBar>
      <p>The question.</p>
    </StickyBar>,
  );
  assert.ok(screen.getByText("The question."));
});
