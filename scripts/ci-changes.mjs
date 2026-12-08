// Decides what CI runs for a change: `node scripts/ci-changes.mjs`, in CI only (ci.yml). It
// writes two outputs for the jobs, in the file $GITHUB_OUTPUT names:
// - e2e: "false" when the browser tests cannot fail: every changed file is in the Preview
//   workflow's paths-ignore list (preview.yml), so none ends up in the built site, and none is a
//   file the browser tests read themselves (BROWSER_TEST_FILES). Else "true".
// - tests: "all" runs every unit test, "changed" only the ones the change can break
//   (scripts/test-changed.mjs).
// A push to main runs everything. On a pull request, CI checks out GitHub's merge commit, whose
// first parent is main: the change is the difference between the two. When the script cannot
// tell what changed, it runs everything.
// Plain Node.js with no packages, so it runs on the runner's own Node.js before `npm ci`.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The files of preview.yml's list that the browser tests read, so a change to one runs them. */
export const BROWSER_TEST_FILES = ["e2e/**", "playwright.config.ts", ".github/**"];

/** A change to the workflows runs every unit test, so a pull request checks CI's own full run. */
const FULL_RUN_FILES = [".github/workflows/**"];

/** The paths-ignore list of a workflow, read from its YAML text: one `- "<glob>"` per line. */
export function pathsIgnoreOf(yaml) {
  const lines = yaml.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === "paths-ignore:");
  if (start < 0) throw new Error("No paths-ignore list in the workflow.");
  const globs = [];
  for (const line of lines.slice(start + 1)) {
    const item = line.match(/^\s+- "(.+)"\s*$/);
    if (!item) break;
    globs.push(item[1]);
  }
  return globs;
}

/**
 * A GitHub Actions path glob as a regular expression: `*` is any text but "/", `**` any text.
 * The lists use no other special character; one would stop the script, so it is never misread.
 */
export function globToRegExp(glob) {
  if (/[?[\]!+]/.test(glob)) throw new Error(`Unsupported glob: ${glob}`);
  const pattern = glob
    .split("**")
    .map((part) =>
      part
        .split("*")
        .map((text) => text.replace(/[.^$|(){}\\/]/g, "\\$&"))
        .join("[^/]*"),
    )
    .join(".*");
  return new RegExp(`^${pattern}$`);
}

/** Whether a file matches one of the globs. */
const matchesAny = (file, globs) => globs.some((glob) => globToRegExp(glob).test(file));

/** What CI runs for an event and its changed files (null: not known, so run everything). */
export function decide({ event, files, previewIgnore }) {
  if (event !== "pull_request" || files === null) return { e2e: "true", tests: "all" };
  const skippable = previewIgnore.filter((glob) => !BROWSER_TEST_FILES.includes(glob));
  return {
    e2e: files.every((file) => matchesAny(file, skippable)) ? "false" : "true",
    tests: files.some((file) => matchesAny(file, FULL_RUN_FILES)) ? "all" : "changed",
  };
}

/**
 * The files the pull request changes: its merge commit against main, or null if git fails.
 * --no-renames lists a moved file at both paths, so a file moved out of src/ still counts.
 */
function changedFiles() {
  try {
    const diff = execFileSync("git", ["diff", "--name-only", "--no-renames", "HEAD^2^1", "HEAD^2"], { encoding: "utf8" });
    return diff.split("\n").filter(Boolean);
  } catch (error) {
    console.log(`Could not list the changed files, so CI runs everything: ${error.message}`);
    return null;
  }
}

function main() {
  const event = process.env.GITHUB_EVENT_NAME;
  const files = event === "pull_request" ? changedFiles() : null;
  const preview = readFileSync(new URL("../.github/workflows/preview.yml", import.meta.url), "utf8");
  const result = decide({ event, files, previewIgnore: pathsIgnoreOf(preview) });
  console.log(`Changed files: ${files === null ? "(all)" : files.join(", ")}`);
  console.log(`Browser tests: ${result.e2e === "true" ? "run" : "skip"}. Unit tests: ${result.tests}.`);
  const out = process.env.GITHUB_OUTPUT;
  if (out) appendFileSync(out, `e2e=${result.e2e}\ntests=${result.tests}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
