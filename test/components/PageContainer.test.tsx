// PageContainer: the page width and side gutters.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { PageContainer } from "../../src/components/PageContainer";

test("it holds its children", () => {
  render(
    <PageContainer>
      <p>Inside</p>
    </PageContainer>,
  );
  assert.ok(screen.getByText("Inside"));
});
