import { isPageKey } from "../lib/dom";
import { useWindowKeydown } from "./useWindowKeydown";

/** How far one arrow key moves the player's clock, in seconds. The app's choice. */
const ARROW_SECONDS = 5;

export interface FightKeyHandlers {
  /** Space: play or pause. */
  onPlayPause: () => void;
  /** The arrows: move the clock this many seconds (less than 0 is back). Left out, the arrows do nothing. */
  onSkip?: (seconds: number) => void;
  /** Enter: returns whether it did something. Left out, or false, Enter stays the browser's. */
  onEnter?: () => boolean;
}

/** The fight's keys: Space, the arrows and Enter. Keys with Alt, Ctrl or Cmd, and keys on a
    button, the slider, in Settings (a dialog) or in a menu, stay theirs. */
export function useFightKeys({ onPlayPause, onSkip, onEnter }: FightKeyHandlers): void {
  useWindowKeydown((e) => {
    if (!isPageKey(e)) return;
    if (e.key === " ") {
      e.preventDefault();
      onPlayPause();
    } else if (onSkip && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      onSkip(e.key === "ArrowLeft" ? -ARROW_SECONDS : ARROW_SECONDS);
    } else if (onEnter && e.key === "Enter") {
      if (onEnter()) e.preventDefault();
    }
  });
}
