// Checks the built site after `npm run build`: `npm run check:bundle`, in CI after the build
// (ci.yml). It fails when:
// - the JavaScript a first visit loads (the entry and the files it imports) is over ENTRY_LIMIT,
//   gzipped, or
// - a fight's data is not in a file of its own: each fight's index.ts must be a dynamic entry of
//   the build, loaded only when one of its pages opens. A static import of a fight in the entry
//   merges it there, and its file is gone from the manifest.
// It reads the manifest Vite writes with `build.manifest` (dist/.vite/manifest.json).
// Plain Node.js with no packages, so it runs the same on every OS.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/** The most JavaScript a first visit may load, in bytes gzipped. The app's choice: a little over
    the size on 2026-12-12 (155 kB), so a large new dependency stops CI and asks for a decision. */
export const ENTRY_LIMIT = 160_000;

/** The files a first visit loads: the entry and every file it imports, not the ones it loads later. */
export function firstVisitFiles(manifest) {
  const entry = Object.keys(manifest).find((key) => manifest[key].isEntry);
  if (!entry) throw new Error("No entry in the manifest.");
  const seen = new Set();
  const visit = (key) => {
    if (seen.has(key)) return;
    seen.add(key);
    for (const next of manifest[key].imports ?? []) visit(next);
  };
  visit(entry);
  return [...seen].map((key) => manifest[key].file);
}

/**
 * What is wrong with the build, as one line each: none when it passes.
 * @param manifest Vite's manifest.
 * @param fightIds the id of each fight folder with an index.ts.
 * @param gzipSizeOf the gzipped size of a built file, in bytes.
 */
export function bundleProblems(manifest, fightIds, gzipSizeOf) {
  const problems = [];
  const first = firstVisitFiles(manifest);
  const size = first.reduce((sum, file) => sum + gzipSizeOf(file), 0);
  if (size > ENTRY_LIMIT) {
    problems.push(`A first visit loads ${kB(size)} of JavaScript, gzipped: over the limit of ${kB(ENTRY_LIMIT)}.`);
  }
  for (const id of fightIds) {
    const chunk = manifest[`src/data/fights/${id}/index.ts`];
    if (!chunk?.isDynamicEntry || first.includes(chunk.file)) {
      problems.push(`${id}'s data is not in a file of its own: something imports src/data/fights/${id}/ statically.`);
    }
  }
  return { size, problems };
}

const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

/** The fights: each folder of src/data/fights with an index.ts (a folder with only sources is not one). */
function fightIdsIn(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(`${dir}/${entry.name}/index.ts`))
    .map((entry) => entry.name);
}

function main() {
  const dist = fileURLToPath(new URL("../dist/", import.meta.url));
  const manifestPath = `${dist}.vite/manifest.json`;
  if (!existsSync(manifestPath)) throw new Error("No dist/.vite/manifest.json: run npm run build first.");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const fightIds = fightIdsIn(fileURLToPath(new URL("../src/data/fights", import.meta.url)));
  const { size, problems } = bundleProblems(manifest, fightIds, (file) => gzipSync(readFileSync(dist + file)).length);
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  console.log(`Bundle OK: a first visit loads ${kB(size)} of JavaScript gzipped (limit ${kB(ENTRY_LIMIT)}).`);
  console.log(`Each fight is in a file of its own: ${fightIds.join(", ")}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
