// Reloading the page once when a page's file failed to load (main.tsx's "vite:preloadError").
import { afterEach, assert, beforeEach, test, vi } from "vitest";

// reloadOnce remembers that the page is reloading, so each test loads a fresh copy of the module.
async function freshReloadOnce() {
  vi.resetModules();
  return (await import("../../src/lib/reloadOnce")).reloadOnce;
}

let reload: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  sessionStorage.clear();
  reload = vi.fn<() => void>();
  vi.spyOn(window.location, "reload").mockImplementation(reload);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("the first failure reloads the page, and a second one on the same page needs no reload", async () => {
  const reloadOnce = await freshReloadOnce();
  assert.isTrue(reloadOnce());
  assert.isTrue(reloadOnce(), "still reloading: Vite need not throw");
  assert.equal(reload.mock.calls.length, 1);
});

test("after the reload, a failure does not reload again in the same visit", async () => {
  (await freshReloadOnce())();
  const reloadOnce = await freshReloadOnce();
  assert.isFalse(reloadOnce());
  assert.equal(reload.mock.calls.length, 1);
});

test("with no storage, it never reloads", async () => {
  vi.stubGlobal("sessionStorage", {
    getItem: () => {
      throw new Error("blocked");
    },
  });
  const reloadOnce = await freshReloadOnce();
  assert.isFalse(reloadOnce());
  assert.equal(reload.mock.calls.length, 0);
});
