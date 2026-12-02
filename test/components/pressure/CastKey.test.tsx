// CastKey: the key to the squares of the casts coming up.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { CastKey } from "../../../src/components/pressure/CastKey";

test("it names the outlined square a cast and the filled one a hit", () => {
  render(<CastKey />);
  assert.ok(screen.getByText("Cast"));
  assert.ok(screen.getByText("Hit"));
});
