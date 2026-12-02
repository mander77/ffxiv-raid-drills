// docs/how-it-works.md names files and functions. A rename or a move must not leave it out of date:
// every link must open a file or folder, and every name in backticks must be in the code.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, test } from "vitest";

const ROOT = resolve(__dirname, "../..");
const PAGE = join(ROOT, "docs/how-it-works.md");
const text = readFileSync(PAGE, "utf8");

/** Every file under a folder, with its path. */
function filesIn(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesIn(path) : [path];
  });
}

/** The page's links to files in the repository: the part before any "#". */
const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((href) => !/^[a-z]+:/.test(href));

/** The names in backticks that look like code: a name, or a name with dots (FightFrames.run). */
const names = [
  ...new Set(
    [...text.matchAll(/`([^`]+)`/g)]
      .map((m) => m[1])
      .filter((s) => /^[A-Za-z_][\w.]*$/.test(s))
      .flatMap((s) => s.split(".")),
  ),
];

const code = filesIn(join(ROOT, "src"))
  .map((f) => readFileSync(f, "utf8"))
  .join("\n");

describe("docs/how-it-works.md", () => {
  test.each(links)("the link %s opens a file", (href) => {
    const [path, anchor] = href.split("#");
    const target = resolve(dirname(PAGE), path);
    expect(existsSync(target), target).toBe(true);
    // A link to a heading: the heading is there (GitHub's anchor: lower case, spaces to "-").
    if (anchor) {
      const headings = [...readFileSync(target, "utf8").matchAll(/^#+ (.+)$/gm)].map((m) =>
        m[1]
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .replace(/\s/g, "-"),
      );
      expect(headings).toContain(anchor);
    }
  });

  test.each(names)("the name %s is in src/", (name) => {
    expect(new RegExp(`\\b${name}\\b`).test(code)).toBe(true);
  });
});
