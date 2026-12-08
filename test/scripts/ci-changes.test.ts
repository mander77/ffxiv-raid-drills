// What CI runs for a change (scripts/ci-changes.mjs): the browser tests only when a file of the
// built site or of the browser tests changed, every unit test on main.
import { readFileSync } from "node:fs";
import { assert, describe, test } from "vitest";
// @ts-expect-error: a plain Node.js script with no type declarations.
import { BROWSER_TEST_FILES, decide, globToRegExp, pathsIgnoreOf } from "../../scripts/ci-changes.mjs";

const PREVIEW = readFileSync(new URL("../../.github/workflows/preview.yml", import.meta.url), "utf8");
const previewIgnore: string[] = pathsIgnoreOf(PREVIEW);

/** What a pull request that changes these files runs. */
const onPullRequest = (...files: string[]) => decide({ event: "pull_request", files, previewIgnore });

test("the Preview workflow's list is read, with the files the browser tests read", () => {
  assert.include(previewIgnore, "docs/**");
  assert.include(previewIgnore, "**.md");
  for (const file of BROWSER_TEST_FILES) assert.include(previewIgnore, file);
});

test("a glob matches as GitHub's path filters do: * stops at a slash, ** does not", () => {
  assert.isTrue(globToRegExp("**.md").test("src/data/fights/m11s/decisions.md"));
  assert.isTrue(globToRegExp("docs/**").test("docs/a/b.png"));
  assert.isFalse(globToRegExp("docs/*").test("docs/a/b.png"));
  assert.isFalse(globToRegExp("biome.json").test("biomexjson"));
  assert.throws(() => globToRegExp("src/?.ts"), /Unsupported/);
});

describe("a pull request", () => {
  test("with only docs, tests or tooling skips the browser tests and runs the changed unit tests", () => {
    assert.deepEqual(onPullRequest("docs/decisions.md", "CLAUDE.md", "test/lib/route.test.ts", "scripts/publish.mjs"), {
      e2e: "false",
      tests: "changed",
    });
  });

  test("that changes the app, the browser tests or their config runs the browser tests", () => {
    for (const file of ["src/lib/route.ts", "src/data/fights/m11s/mechanics/dance/scenes.ts", "index.html", "package.json"]) {
      assert.equal(onPullRequest("docs/decisions.md", file).e2e, "true", file);
    }
    for (const file of ["e2e/layout.spec.ts", "playwright.config.ts", ".github/workflows/ci.yml"]) {
      assert.equal(onPullRequest(file).e2e, "true", file);
    }
  });

  test("that changes a workflow runs every unit test", () => {
    assert.equal(onPullRequest(".github/workflows/ci.yml").tests, "all");
    assert.equal(onPullRequest(".github/dependabot.yml").tests, "changed");
  });

  test("whose changed files are not known runs everything", () => {
    assert.deepEqual(decide({ event: "pull_request", files: null, previewIgnore }), { e2e: "true", tests: "all" });
  });
});

test("a push to main runs everything", () => {
  assert.deepEqual(decide({ event: "push", files: ["docs/decisions.md"], previewIgnore }), { e2e: "true", tests: "all" });
});
