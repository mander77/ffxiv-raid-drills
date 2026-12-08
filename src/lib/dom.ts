/** Checks on the browser that more than one screen needs. */

export interface PageKeyOptions {
  /** True: a key on a button of the page is the page's too, such as a number key that picks a
      Learn answer while an answer button has the focus. Enter on a button is still its click. */
  buttons?: boolean;
}

/** True when a key belongs to the page: no Alt, Ctrl or Meta, and not pressed on a button, an
    input (a slider) or inside a dialog or a menu, whose keys are their own. */
export function isPageKey(e: KeyboardEvent, { buttons = false }: PageKeyOptions = {}): boolean {
  if (e.altKey || e.ctrlKey || e.metaKey) return false;
  // TS note: `instanceof` narrows the target from EventTarget to Element, like C#'s `is Element el`.
  const target = e.target;
  if (!(target instanceof Element)) return true;
  if (target.tagName === "INPUT" || target.closest('[role="dialog"], [role="menu"]')) return false;
  return target.tagName !== "BUTTON" || (buttons && e.key !== "Enter");
}

/** The media query for less motion, made once: the fight's frame loop asks on every frame.
    `from` is the matchMedia it came from, so a new one (a test's) makes it again. */
let lessMotion: { from: typeof window.matchMedia | undefined; query: MediaQueryList | undefined } | null = null;

/** True when the player's system asks for less motion. */
export function prefersLessMotion(): boolean {
  if (lessMotion?.from !== window.matchMedia) {
    lessMotion = { from: window.matchMedia, query: window.matchMedia?.("(prefers-reduced-motion: reduce)") };
  }
  return lessMotion.query?.matches ?? false;
}

/** Set an element's attribute only when its value changes. The fight's frame loop writes on every
    frame, and each write, even of the same value, makes the browser work out the styles again. */
export function setAttr(el: Element, name: string, value: string): void {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** Show or hide an element (its inline display) only when that changes. */
export function setShown(el: HTMLElement | SVGElement, shown: boolean): void {
  const display = shown ? "" : "none";
  if (el.style.display !== display) el.style.display = display;
}

/** Fade an element or show it in full (its `data-faded` attribute, which the arena's CSS reads)
    only when that changes. */
export function setFaded(el: Element, faded: boolean): void {
  if (el.hasAttribute("data-faded") !== faded) el.toggleAttribute("data-faded", faded);
}
