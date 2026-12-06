import { renderToStaticMarkup } from "react-dom/server";
import { assert, test } from "vitest";
import { ThemeContext } from "../../src/lib/theme";

test("outside ThemeProvider there is no theme", () => {
  const html = renderToStaticMarkup(<ThemeContext.Consumer>{(state) => String(state)}</ThemeContext.Consumer>);
  assert.equal(html, "null");
});
