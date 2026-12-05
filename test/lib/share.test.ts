// Sharing the address of the page.
import { afterEach, assert, test, vi } from "vitest";
import { shareLink } from "../../src/lib/share";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A screen with a mouse, or a touch screen. */
function pointer(touch: boolean): void {
  vi.stubGlobal("matchMedia", () => ({ matches: touch }));
}

test("with a mouse, the link goes to the clipboard", async () => {
  pointer(false);
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  assert.equal(await shareLink(), "copied");
  assert.deepEqual(writeText.mock.calls, [[location.href]]);
});

test("on a touch screen, the share sheet opens; closing it is not an error", async () => {
  pointer(true);
  const share = vi.fn(async () => {});
  vi.stubGlobal("navigator", { share });
  assert.equal(await shareLink(), "shared");
  share.mockRejectedValueOnce(new DOMException("closed", "AbortError"));
  assert.equal(await shareLink(), "cancelled");
});

test("when no copy works, a box shows the link to copy", async () => {
  pointer(false);
  vi.stubGlobal("navigator", { clipboard: { writeText: () => Promise.reject(new Error("blocked")) } });
  const exec = document.execCommand;
  document.execCommand = () => false;
  const prompt = vi.fn(() => null);
  vi.stubGlobal("prompt", prompt);
  assert.equal(await shareLink(), "shown");
  document.execCommand = exec;
  assert.deepEqual(prompt.mock.calls, [["Copy this link:", location.href]]);
});

test("the share sheet gets the page's title with the link", async () => {
  pointer(true);
  const share = vi.fn(async (_data: ShareData) => {});
  vi.stubGlobal("navigator", { share });
  document.title = "Raw Steel – Learn – M11S – FFXIV Raid Drills";
  await shareLink();
  assert.deepEqual(share.mock.calls, [[{ title: "Raw Steel – Learn – M11S – FFXIV Raid Drills", url: location.href }]]);
});
