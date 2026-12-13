// Runs only the unit tests a change can break: `npm run test:changed`. Runs on Windows, macOS
// and Linux. `npm run publish` runs it, and CI runs it on a pull request.
// `npm run test:changed -- <base> [--shard=1/2]` compares with another commit than origin/main,
// and runs one part of the tests (CI splits them over two jobs).
// It runs Vitest twice:
// 1. `vitest run --changed <base>`: the test files that import a file changed since the branch
//    left <base>, directly or through other files, with the files not committed yet. A change
//    to the config, the packages or a test helper runs every test (forceRerunTriggers in
//    vite.config.ts).
// 2. FILE_READERS: the tests that read files with node:fs. --changed follows imports only, so it
//    cannot see that a change to docs/vocabulary.md, for example, can break one of them.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

/** The test files that read files with node:fs. test/scripts/test-changed.test.ts fails when a
    test file that imports node:fs is missing here. */
export const FILE_READERS = [
  "test/app.css.test.ts",
  "test/data/fights/golden.test.ts",
  "test/data/vocabulary.test.ts",
  "test/docs/how-it-works.test.ts",
  "test/scripts/ci-changes.test.ts",
  "test/scripts/import-sources.test.ts",
  "test/scripts/import-strat.test.ts",
  "test/scripts/import-video.test.ts",
  "test/scripts/test-changed.test.ts",
];

/** Runs Vitest once and stops if it fails. npx is a script on Windows, so it runs in the shell. */
function vitest(args) {
  const command = `npx vitest run --passWithNoTests ${args.join(" ")}`;
  console.log(`> ${command}`);
  const result = spawnSync(command, { shell: true, stdio: "inherit" });
  if (result.status !== 0) throw new Error(`Stopped: ${command} failed.`);
}

function main() {
  const args = process.argv.slice(2);
  const shard = args.filter((arg) => arg.startsWith("--shard="));
  const base = args.find((arg) => !arg.startsWith("-")) ?? "origin/main";
  vitest(["--changed", base, ...shard]);
  vitest([...shard, ...FILE_READERS]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
