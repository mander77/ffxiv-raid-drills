// TabLayout: the layout of every tab's page but Home, with the page in its outlet.
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { assert, test } from "vitest";
import { TabLayout } from "../../src/components/TabLayout";
import { tabAt } from "../../src/lib/tabs";
import { renderAt } from "../render";

const atRoute = (path: string) =>
  renderAt(
    path,
    <Routes>
      <Route element={<TabLayout />}>
        <Route path="/practice/:drill?" element={<p>The page.</p>} />
      </Route>
    </Routes>,
  );

test("a tab's page: its main, its one heading of level 1, the tab's intro, then the page", () => {
  atRoute("/practice/t-spread");
  const main = screen.getByRole("main");
  const heading = screen.getByRole("heading", { level: 1 });
  assert.equal(heading.textContent, "Practice");
  assert.lengthOf(screen.getAllByRole("heading", { level: 1 }), 1);
  const intro = screen.getByText(tabAt("/practice").lede);
  const page = screen.getByText("The page.");
  for (const el of [heading, intro, page]) assert.isTrue(main.contains(el));
  // In reading order: the heading, the intro, then the page.
  assert.isTrue(Boolean(heading.compareDocumentPosition(intro) & Node.DOCUMENT_POSITION_FOLLOWING));
  assert.isTrue(Boolean(intro.compareDocumentPosition(page) & Node.DOCUMENT_POSITION_FOLLOWING));
});
