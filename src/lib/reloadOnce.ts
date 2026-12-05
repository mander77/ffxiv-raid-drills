// A new deploy removes the old build's files. A tab opened before it still asks for them when you
// open a new page, and that load fails. Vite then sends the window a "vite:preloadError" event
// (main.tsx listens for it), and the page reloads, which brings the new build.

/** The sessionStorage key that says this tab has reloaded once already. */
const RELOADED_KEY = "raid-drills-reloaded";

/** The page is reloading: a second failed load before it goes needs no second reload. */
let reloading = false;

/** Reloads the page, once per tab and visit (sessionStorage), and says whether it did. A second
    failure means the file is missing for another reason, so the page stays and shows its error
    (PageErrorBoundary). With no storage (a browser can block it), it never reloads: a page that
    cannot remember its reload could reload forever. */
export function reloadOnce(): boolean {
  if (reloading) return true;
  try {
    if (sessionStorage.getItem(RELOADED_KEY)) return false;
    sessionStorage.setItem(RELOADED_KEY, "1");
  } catch {
    return false;
  }
  reloading = true;
  window.location.reload();
  return true;
}
