// PageErrorBoundary: a page that fails to load shows a Reload button, not a blank page. The app
// tests make the Learn page's file and a fight's data fail to load.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, assert, beforeAll, beforeEach, test, vi } from "vitest";
import { PageErrorBoundary } from "../../src/components/PageErrorBoundary";
import type { FightEntry } from "../../src/data/fights";
import { stubScreenMatrix } from "../render";
import { renderAppAt } from "../renderApp";

// The Learn page's file is missing, as after a deploy removed it.
vi.mock("../../src/pages/LearnPage", () => {
  throw new Error("Failed to fetch dynamically imported module");
});

// The catalogue gets a second fight whose data never loads.
vi.mock("../../src/data/fights", async (importOriginal) => {
  // TS note: typeof import("...") is the type of a whole module, so importOriginal knows its exports.
  const real = await importOriginal<typeof import("../../src/data/fights")>();
  const broken: FightEntry = { ...real.FIGHTS[0], id: "broken", load: () => Promise.reject(new Error("no such file")) };
  const FIGHTS: readonly FightEntry[] = [...real.FIGHTS, broken];
  return { ...real, FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

beforeAll(stubScreenMatrix);

beforeEach(() => {
  // React logs every error a boundary catches; the tests expect them.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

function Broken(): never {
  throw new Error("draw failed");
}

test("draws its page while nothing fails", () => {
  render(
    <PageErrorBoundary resetKey="/">
      <p>The page</p>
    </PageErrorBoundary>,
  );
  assert.ok(screen.getByText("The page"));
  assert.isNull(screen.queryByRole("alert"));
});

test("a page that fails shows one line and Reload, which reloads the page", async () => {
  const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
  render(
    <PageErrorBoundary resetKey="/">
      <Broken />
    </PageErrorBoundary>,
  );
  assert.equal(screen.getByRole("alert").textContent, "This page did not load.Reload");
  await userEvent.click(screen.getByRole("button", { name: "Reload" }));
  assert.equal(reload.mock.calls.length, 1);
});

test("a new address tries again", () => {
  const { rerender } = render(
    <PageErrorBoundary resetKey="/learn">
      <Broken />
    </PageErrorBoundary>,
  );
  assert.ok(screen.getByRole("alert"));
  rerender(
    <PageErrorBoundary resetKey="/">
      <p>Home</p>
    </PageErrorBoundary>,
  );
  assert.ok(screen.getByText("Home"));
  assert.isNull(screen.queryByRole("alert"));
});

test("in the app, a page whose file does not load shows Reload, with the header still there", async () => {
  await renderAppAt("/m11s/learn");
  assert.ok(await screen.findByRole("button", { name: "Reload" }));
  assert.ok(screen.getByText("This page did not load."));
  assert.ok(screen.getAllByRole("navigation", { name: "Tabs" }).length > 0);
});

test("in the app, a fight whose data does not load shows Reload", async () => {
  await renderAppAt("/broken/timeline");
  assert.ok(await screen.findByRole("button", { name: "Reload" }));
  assert.ok(screen.getByText("This page did not load."));
});
