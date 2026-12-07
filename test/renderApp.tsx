// Draws the whole app, for the tests of what only the app shows: the header, the routes and the
// fights of the catalogue. In its own file, so a test that only draws a component does not load App.
import { act, type RenderResult } from "@testing-library/react";
import { App } from "../src/App";
import { renderAt } from "./render";

/** Draws the whole app at path, and waits until the first draw settles. A fight's pages wait for
    its data (FightGate's `use`), and React asks for an awaited act around a draw that waits. The
    app reads its fights from the catalogue, not from render's default fight. */
export async function renderAppAt(path: string): Promise<RenderResult> {
  let result: RenderResult | undefined;
  await act(async () => {
    result = renderAt(path, <App />);
  });
  if (!result) throw new Error("the app did not draw");
  return result;
}
