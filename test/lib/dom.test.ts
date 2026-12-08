import { afterEach, describe, expect, test, vi } from "vitest";
import { isPageKey, type PageKeyOptions, prefersLessMotion, setAttr, setFaded, setShown } from "../../src/lib/dom";

/** Press a key on an element, put in the page inside `root`, and return whether isPageKey took it. */
function pressOn(el: Element, init: KeyboardEventInit = {}, root: Element = el, options?: PageKeyOptions): boolean {
  let page = false;
  const listener = (e: KeyboardEvent): void => {
    page = isPageKey(e, options);
  };
  window.addEventListener("keydown", listener);
  document.body.append(root);
  el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, ...init }));
  root.remove();
  window.removeEventListener("keydown", listener);
  return page;
}

describe("isPageKey", () => {
  test("a key on the page belongs to the page", () => {
    expect(pressOn(document.createElement("div"))).toBe(true);
  });

  test("a key with Alt, Ctrl or Meta does not", () => {
    const div = (): Element => document.createElement("div");
    expect(pressOn(div(), { altKey: true })).toBe(false);
    expect(pressOn(div(), { ctrlKey: true })).toBe(false);
    expect(pressOn(div(), { metaKey: true })).toBe(false);
  });

  test("a key on a button or an input belongs to it", () => {
    expect(pressOn(document.createElement("button"))).toBe(false);
    expect(pressOn(document.createElement("input"))).toBe(false);
  });

  test("a key inside a dialog belongs to the dialog", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const inside = document.createElement("span");
    dialog.append(inside);
    expect(pressOn(inside, { key: " " }, dialog)).toBe(false);
  });

  test("a key inside a menu belongs to the menu", () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menu");
    const item = document.createElement("div");
    menu.append(item);
    expect(pressOn(item, { key: "1" }, menu)).toBe(false);
  });

  test("with buttons, a key on a button of the page belongs to the page, but Enter stays the button's", () => {
    const onButton = (init: KeyboardEventInit): boolean => {
      const button = document.createElement("button");
      return pressOn(button, init, button, { buttons: true });
    };
    expect(onButton({ key: "1" })).toBe(true);
    expect(onButton({ key: "Enter" })).toBe(false);
  });

  test("with buttons, a button inside a dialog still keeps its keys", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    const button = document.createElement("button");
    dialog.append(button);
    expect(pressOn(button, { key: "1" }, dialog, { buttons: true })).toBe(false);
  });
});

describe("prefersLessMotion", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("follows the system setting", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }));
    expect(prefersLessMotion()).toBe(true);
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    expect(prefersLessMotion()).toBe(false);
  });

  test("is false in a browser without matchMedia", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(prefersLessMotion()).toBe(false);
  });
});

describe("the fight's frame loop writes a value only when it changes", () => {
  /** Count the changes made to `el` while `fn` runs. */
  async function changesTo(el: Element, fn: () => void): Promise<number> {
    let n = 0;
    const observer = new MutationObserver((list) => {
      n += list.length;
    });
    observer.observe(el, { attributes: true });
    fn();
    await Promise.resolve();
    observer.disconnect();
    return n;
  }

  test("an attribute", async () => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "g");
    expect(await changesTo(el, () => setAttr(el, "transform", "translate(1 2)"))).toBe(1);
    expect(await changesTo(el, () => setAttr(el, "transform", "translate(1 2)"))).toBe(0);
    expect(el.getAttribute("transform")).toBe("translate(1 2)");
  });

  test("shown or hidden", async () => {
    const el = document.createElement("div");
    expect(await changesTo(el, () => setShown(el, false))).toBe(1);
    expect(await changesTo(el, () => setShown(el, false))).toBe(0);
    expect(el.style.display).toBe("none");
    setShown(el, true);
    expect(el.style.display).toBe("");
  });

  test("faded or in full", async () => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "g");
    expect(await changesTo(el, () => setFaded(el, true))).toBe(1);
    expect(await changesTo(el, () => setFaded(el, true))).toBe(0);
    expect(el.hasAttribute("data-faded")).toBe(true);
    setFaded(el, false);
    expect(el.hasAttribute("data-faded")).toBe(false);
  });
});
