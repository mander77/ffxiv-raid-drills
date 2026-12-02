// FightGate, with two fights: M11S and a made-up test fight (test/fixtures/testFight). Each
// fight's pages open from its own address, and an unknown fight opens Home.
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { assert, beforeAll, test, vi } from "vitest";
import type { FightEntry } from "../../src/data/fights";
import { renderAppAt, stubScreenMatrix, where } from "../render";

// The catalogue lists both fights; loading one still goes through the real loadFight.
vi.mock("../../src/data/fights", async (importOriginal) => {
  // TS note: typeof import("...") is the type of a whole module, so importOriginal knows its exports.
  const real = await importOriginal<typeof import("../../src/data/fights")>();
  const { M11S } = await import("../../src/data/fights/m11s");
  const { TEST_FIGHT } = await import("../fixtures/testFight");
  const FIGHTS: readonly FightEntry[] = [M11S, TEST_FIGHT].map((f) => ({ id: f.id, info: f.info, load: async () => f }));
  return { ...real, FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

beforeAll(stubScreenMatrix);

test("every tab of the test fight opens from its own address, with its links inside the fight", async () => {
  await renderAppAt("/test");
  assert.ok(await screen.findByRole("img", { name: "Test Spread on the arena" }), "Home shows the fight's own picture");
  const tabs = within(screen.getAllByRole("navigation", { name: "Tabs" })[0]).getAllByRole("link");
  assert.deepEqual(
    tabs.map((a) => a.getAttribute("href")),
    ["/test", "/test/learn", "/test/practice", "/test/timeline", "/test/pressure", "/test/sheet"],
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
  await renderAppAt("/test/timeline");
  await waitFor(() => assert.equal(where(), "/test/timeline/n-0"));
  cleanup();
  await renderAppAt("/test/sheet");
  assert.ok(await screen.findByRole("link", { name: "Test guide" }));
  cleanup();
  await renderAppAt("/test/pressure");
  assert.ok(await screen.findByRole("button", { name: "Start" }));
});

test("an unknown fight opens the fight list", async () => {
  await renderAppAt("/nope/learn");
  assert.equal(where(), "/");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
});
