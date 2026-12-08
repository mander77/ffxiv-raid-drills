// The tests that npm run test:changed always runs (scripts/test-changed.mjs): every test file
// that reads files with node:fs, which Vitest's --changed cannot follow.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { assert, test } from "vitest";
// @ts-expect-error: a plain Node.js script with no type declarations.
import { FILE_READERS } from "../../scripts/test-changed.mjs";

const ROOT = join(import.meta.dirname, "..", "..");

/** Every test file under a folder, as a path from the repository's root with "/". */
function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return testFiles(path);
    return /\.test\.tsx?$/.test(entry.name) ? [relative(ROOT, path).replaceAll("\\", "/")] : [];
  });
}

test("every test file that imports node:fs is always run", () => {
  const readers = testFiles(join(ROOT, "test")).filter((file) =>
    /from "node:fs(\/promises)?"/.test(readFileSync(join(ROOT, file), "utf8")),
  );
  assert.isNotEmpty(readers);
  for (const file of readers) assert.include(FILE_READERS, file);
});

test("every file in the list exists", () => {
  for (const file of FILE_READERS) assert.isTrue(existsSync(join(ROOT, file)), file);
});
