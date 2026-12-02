// PageContainer: the page width and side gutters.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { PageContainer } from "../../src/components/PageContainer";

test("it holds its children, with its own class added to the page width", () => {
  render(
    <PageContainer className="py-6">
      <p>Inside</p>
    </PageContainer>,
  );
  const box = screen.getByText("Inside").parentElement;
  assert.include(box?.className, "max-w-6xl");
  assert.include(box?.className, "py-6");
});
