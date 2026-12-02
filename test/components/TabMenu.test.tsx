import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test } from "vitest";
import { TabMenu } from "../../src/components/TabMenu";
import { TABS } from "../../src/lib/tabs";
import { renderAt, where } from "../render";

test("the button names the tab you are on, and opens every tab", async () => {
  renderAt("/learn/k-sword", <TabMenu />);
  const user = userEvent.setup();
  const button = screen.getByRole("button", { name: /You are on Learn/ });
  assert.equal(button.textContent, "Learn");
  await user.click(button);
  const links = screen.getAllByRole("link");
  assert.deepEqual(
    links.map((a) => a.textContent),
    TABS.map((t) => t.label),
  );
  assert.equal(screen.getByRole("link", { name: "Learn" }).getAttribute("aria-current"), "page");
});

test("a tap on a tab goes there and closes the list", async () => {
  renderAt("/", <TabMenu />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /You are on Home/ }));
  await user.click(screen.getByRole("link", { name: "Cheat Sheet" }));
  assert.equal(where(), "/sheet");
  assert.equal(screen.queryByRole("dialog"), null);
  assert.ok(screen.getByRole("button", { name: /You are on Cheat Sheet/ }));
});

test("a page that is not a tab shows Tabs on the button", () => {
  renderAt("/styles", <TabMenu />);
  assert.equal(screen.getByRole("button", { name: "Tabs" }).textContent, "Tabs");
});
