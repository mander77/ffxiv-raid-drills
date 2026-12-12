// The fallback fonts in src/app.css against the web font files. Each fallback face resizes Arial
// to take the same space as its web font, so the page does not move when the web font arrives.
// fontaine reads the metrics from the font file and works out the values the same way. When a
// font package update changes the file, this test fails: copy the face it prints into app.css.
// Below them, the contrast of each ability category's fill and the number on it, and of its icon
// on the card and the page. Last, a check that no file in src/ uses a fixed Tailwind colour.
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { generateFontFace, getMetricsForFamily, readMetrics } from "fontaine";
import { expect, test } from "vitest";
import { CATEGORIES } from "../src/data/categories";

const require = createRequire(import.meta.url);
const css = readFileSync(new URL("../src/app.css", import.meta.url), "utf8");

/** The web fonts the site uses, with the Latin file the first screen draws with. */
const FONTS = [
  { family: "Source Sans 3 Variable", file: "@fontsource-variable/source-sans-3/files/source-sans-3-latin-wght-normal.woff2" },
  { family: "Saira Condensed", file: "@fontsource/saira-condensed/files/saira-condensed-latin-600-normal.woff2" },
];

/** The descriptors of one @font-face rule in app.css, by its family name. */
function fontFace(family: string): Record<string, string> {
  const rule = css.match(new RegExp(`@font-face\\s*{\\s*font-family:\\s*"${family}";([^}]*)}`));
  expect(rule, `no @font-face for "${family}" in app.css`).not.toBeNull();
  return Object.fromEntries(
    (rule?.[1] ?? "")
      .split(";")
      .map((line) => line.split(":").map((part) => part.trim()))
      .filter(([name]) => name),
  );
}

test.each(FONTS)("the $family fallback takes the same space as the web font", async ({ family, file }) => {
  const metrics = await readMetrics(pathToFileURL(require.resolve(file)));
  const arial = await getMetricsForFamily("Arial");
  expect(metrics).not.toBeNull();
  expect(arial).not.toBeNull();
  if (!metrics || !arial) return;
  const expected = generateFontFace(metrics, { name: `${family} fallback`, font: "Arial", metrics: arial });
  const face = fontFace(`${family} fallback`);
  for (const name of ["size-adjust", "ascent-override", "descent-override", "line-gap-override"]) {
    const value = expected.match(new RegExp(`${name}: ([^;]+);`))?.[1];
    expect(face[name], `${name} of "${family} fallback". fontaine writes:\n${expected}`).toBe(value);
  }
});

test.each(FONTS)("the $family fallback comes right after the web font in the theme", ({ family }) => {
  expect(css).toContain(`"${family}", "${family} fallback",`);
});

/** The custom properties of one block of app.css: the first `${opener}` after the text `after`. */
function block(opener: string, after = ""): Record<string, string> {
  const start = css.indexOf(opener, css.indexOf(after));
  const body = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
}

const CATEGORY_COMMENT = "The colours of the fight's ability categories";
/** Each mode's custom properties, as the browser sees them on a dark or a light page: the theme,
    then the categories, each with dark mode's own values on top. */
const THEME = {
  light: { ...block(":root {"), ...block("@theme {", CATEGORY_COMMENT) },
  dark: { ...block(":root {"), ...block(".dark {"), ...block("@theme {", CATEGORY_COMMENT), ...block(".dark {", CATEGORY_COMMENT) },
};

/** A colour of the theme in one mode, by its custom property's name, with any var() followed. */
function colour(mode: "light" | "dark", name: string): string {
  const value = THEME[mode][name];
  expect(value, `--${name} in ${mode} mode`).toBeDefined();
  const ref = value?.match(/^var\(--([\w-]+)\)$/)?.[1];
  return ref ? colour(mode, ref) : (value ?? "");
}

/** The relative luminance (WCAG 2.2) of an `oklch(L C H)` colour, through OKLab to linear sRGB. */
function luminance(colour: string): number {
  const [l, c, h] = (colour.match(/oklch\(([^)]+)\)/)?.[1] ?? "").split(/\s+/).map(Number);
  expect([l, c, h].every(Number.isFinite), `not an oklch colour: ${colour}`).toBe(true);
  const a = c * Math.cos((h * Math.PI) / 180),
    b = c * Math.sin((h * Math.PI) / 180);
  const lms = [
    l + 0.3963377774 * a + 0.2158037573 * b,
    l - 0.1055613458 * a - 0.0638541728 * b,
    l - 0.0894841775 * a - 1.291485548 * b,
  ].map((x) => x ** 3);
  const [r, g, bl] = [
    4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
    -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
    -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
  ].map((x) => Math.min(1, Math.max(0, x)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

/** The WCAG contrast ratio of two colours. */
function contrast(one: string, two: string): number {
  const [hi, lo] = [luminance(one), luminance(two)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const CATS = [...Object.keys(CATEGORIES), "none"];

test.each(CATS.flatMap((cat) => (["light", "dark"] as const).map((mode) => ({ cat, mode }))))(
  "a $cat cast square's number reads at 4.5:1 or more in $mode mode",
  ({ cat, mode }) => {
    expect(contrast(colour(mode, `color-cat-${cat}`), colour(mode, `color-cat-${cat}-foreground`))).toBeGreaterThanOrEqual(4.5);
  },
);

// An icon needs 3:1 against what it sits on (WCAG 2.2, 1.4.11): the timeline's icons sit on the
// card or on the page.
test.each(
  Object.keys(CATEGORIES).flatMap((cat) =>
    (["light", "dark"] as const).flatMap((mode) => (["card", "background"] as const).map((on) => ({ cat, mode, on }))),
  ),
)("a $cat icon reads at 3:1 or more on the $on in $mode mode", ({ cat, mode, on }) => {
  expect(contrast(colour(mode, `color-cat-${cat}-icon`), colour(mode, on))).toBeGreaterThanOrEqual(3);
});

test("the contrast check agrees with known values", () => {
  expect(contrast("oklch(1 0 0)", "oklch(0 0 0)")).toBeCloseTo(21, 1);
  // The old spot fill under white, as the code review measured it.
  expect(contrast("oklch(0.703 0.144 90.04)", "oklch(1 0 0)")).toBeCloseTo(2.65, 2);
});

/** A Tailwind class that names a fixed colour, not a theme colour: a palette colour with its
    shade (`bg-green-50`, `text-slate-700`), or black or white (`bg-black/25`). */
const FIXED_COLOUR =
  /\b(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|fill|stroke|from|via|to|divide|decoration|shadow|accent|caret|placeholder)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})(?![\w-])/;

/** Every .ts and .tsx file under a folder, but the shadcn/ui files, which the CLI writes. */
function sourceFiles(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const url = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
    if (entry.isDirectory()) return url.href.endsWith("/components/ui/") ? [] : sourceFiles(url);
    return /\.tsx?$/.test(entry.name) ? [url] : [];
  });
}

test("the site's colours come from the theme, not from fixed Tailwind colours", () => {
  const src = new URL("../src/", import.meta.url);
  const found = sourceFiles(src).flatMap((file) =>
    readFileSync(file, "utf8")
      .split("\n")
      .flatMap((line, i) => {
        const match = line.match(FIXED_COLOUR);
        return match ? [`${file.href.slice(src.href.length)}:${i + 1} ${match[0]}`] : [];
      }),
  );
  expect(found, "use a theme colour from src/app.css (bg-header-tag, text-success-foreground...)").toEqual([]);
});

test("the fixed-colour check finds palette colours and passes theme colours", () => {
  for (const name of ["bg-green-50", "text-slate-700", "bg-black/25", "ring-white/60", "hover:border-red-500"])
    expect(name).toMatch(FIXED_COLOUR);
  for (const name of ["bg-header-tag", "text-success-foreground", "bg-highlight", "ring-header-focus", "text-white-space"])
    expect(name).not.toMatch(FIXED_COLOUR);
});
