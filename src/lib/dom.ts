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

/** True when the player's system asks for less motion. */
export function prefersLessMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}
