// The fight in the address, with one fight in the catalogue (the test fight alone): the addresses
// need no fight, the fight's own addresses work too, and the header shows no fight picker.
import { screen, within } from "@testing-library/react";
import { assert, test, vi } from "vitest";
import { FIGHTS } from "../../src/data/fights";
import { inFight, scopeOf, withoutFight } from "../../src/lib/fightScope";
import { tabOf } from "../../src/lib/tabs";
import { renderAppAt } from "../renderApp";

vi.mock("../../src/data/fights", async (importOriginal) => (await import("../twoFights")).testFightOnly(importOriginal));

test("an address names its fight, or the one fight when it names none", () => {
  assert.deepEqual(scopeOf("/test/learn/t-learn"), { fight: FIGHTS[0], base: "/test" });
  assert.deepEqual(scopeOf("/learn/t-learn"), { fight: FIGHTS[0], base: "" });
  assert.deepEqual(scopeOf("/"), { fight: FIGHTS[0], base: "" });
});

test("the page of an address, with and without its fight", () => {
  assert.equal(withoutFight("/test/learn/t-learn"), "/learn/t-learn");
  assert.equal(withoutFight("/test"), "/");
  assert.equal(withoutFight("/learn"), "/learn");
  assert.equal(inFight("/test", "/learn"), "/test/learn");
  assert.equal(inFight("/test", "/"), "/test");
  assert.equal(inFight("", "/"), "/");
  assert.equal(tabOf("/test/practice/t-spread/K7Q2")?.label, "Practice");
  assert.equal(tabOf("/test")?.label, "Home");
});

test("with one fight, the tabs link with no fight in the address, and there is no picker", async () => {
  await renderAppAt("/learn/t-learn");
  // The Learn page loads from its own file, so it draws a moment after the header.
  assert.ok(await screen.findByText("Test Spread: where do you go?"));
  const tabs = within(screen.getAllByRole("navigation", { name: "Tabs" })[0]).getAllByRole("link");
  assert.equal(tabs[2].getAttribute("href"), "/learn");
  assert.isNull(screen.queryByRole("button", { name: /Fight:/ }));
  assert.ok(within(screen.getByRole("list", { name: "Fight and strats" })).getByText("TEST The Test Boss (Savage)"));
});

test("with one fight, its own address opens the same page", async () => {
  await renderAppAt("/test/learn/t-learn");
  assert.ok(await screen.findByText("Test Spread: where do you go?"));
  const tabs = within(screen.getAllByRole("navigation", { name: "Tabs" })[0]).getAllByRole("link");
  assert.equal(tabs[2].getAttribute("href"), "/test/learn");
});
