// FightGate, with two fights: M11S and a made-up test fight (test/fixtures/testFight). Each
// fight's pages open from its own address, and an unknown fight opens Home.
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { assert, beforeAll, test, vi } from "vitest";
import { stubScreenMatrix, where } from "../render";
import { renderAppAt } from "../renderApp";

// The catalogue lists both fights (test/twoFights.ts).
vi.mock("../../src/data/fights", async (importOriginal) => (await import("../twoFights")).twoFights(importOriginal));

beforeAll(stubScreenMatrix);

test("every tab of the test fight opens from its own address, with its links inside the fight", async () => {
  await renderAppAt("/test");
  assert.ok(await screen.findByRole("img", { name: "Test Spread on the arena" }), "Home shows the fight's own picture");
  const tabs = within(screen.getAllByRole("navigation", { name: "Tabs" })[0]).getAllByRole("link");
  assert.deepEqual(
    tabs.map((a) => a.getAttribute("href")),
    ["/test", "/test/watch", "/test/learn", "/test/practice", "/test/challenge", "/test/sheet"],
  );
  cleanup();
  await renderAppAt("/test/learn");
  assert.ok(await screen.findByText("Test Spread: where do you go?"));
  assert.equal(where(), "/test/learn/t-learn");
  cleanup();
  await renderAppAt("/test/practice");
  assert.ok((await screen.findAllByText("Click your test spot.")).length > 0);
  assert.match(where(), /^\/test\/practice\/t-spread\/[A-Z0-9]{4}$/);
  cleanup();
  await renderAppAt("/test/watch");
  await waitFor(() => assert.match(where(), /^\/test\/watch\/[A-Z0-9]{4}$/));
  cleanup();
  await renderAppAt("/test/sheet");
  assert.ok(await screen.findByRole("link", { name: "Test guide" }));
  cleanup();
  await renderAppAt("/test/challenge");
  assert.ok(await screen.findByRole("button", { name: "Start the Quick Round" }));
});

test("an unknown fight opens the fight list", async () => {
  await renderAppAt("/nope/learn");
  assert.equal(where(), "/");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
});
