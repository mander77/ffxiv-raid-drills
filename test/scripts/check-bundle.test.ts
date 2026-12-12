// The check of the built site (scripts/check-bundle.mjs): the JavaScript of a first visit stays
// under its limit, and each fight's data stays in a file of its own.
import { assert, test } from "vitest";
// @ts-expect-error: a plain Node.js script with no type declarations.
import { bundleProblems, ENTRY_LIMIT, firstVisitFiles } from "../../scripts/check-bundle.mjs";

/** A manifest as Vite writes it today: the entry, a shared file, a page and a fight, each loaded later. */
const SPLIT = {
  "index.html": { file: "assets/index.js", isEntry: true, imports: ["_shared.js"] },
  "_shared.js": { file: "assets/shared.js" },
  "_later.js": { file: "assets/later.js", imports: ["index.html"] },
  "src/pages/LearnPage.tsx": { file: "assets/LearnPage.js", isDynamicEntry: true, imports: ["index.html", "_later.js"] },
  "src/data/fights/m11s/index.ts": { file: "assets/m11s.js", isDynamicEntry: true, imports: ["index.html"] },
};

/** Every file 10 kB gzipped. */
const small = () => 10_000;

test("a first visit loads the entry and what it imports, not what loads later", () => {
  assert.sameMembers(firstVisitFiles(SPLIT), ["assets/index.js", "assets/shared.js"]);
});

test("a build with each fight in its own file, under the limit, passes", () => {
  assert.deepEqual(bundleProblems(SPLIT, ["m11s"], small), { size: 20_000, problems: [] });
});

test("a first visit over the limit fails", () => {
  const { problems } = bundleProblems(SPLIT, ["m11s"], (file: string) => (file === "assets/index.js" ? ENTRY_LIMIT : 1));
  assert.lengthOf(problems, 1);
  assert.match(problems[0], /over the limit/);
});

test("a fight imported statically in the entry fails: its file is gone from the manifest", () => {
  const merged: Record<string, unknown> = { ...SPLIT };
  delete merged["src/data/fights/m11s/index.ts"];
  const { problems } = bundleProblems(merged, ["m11s"], small);
  assert.deepEqual(problems, ["m11s's data is not in a file of its own: something imports src/data/fights/m11s/ statically."]);
});

test("a fight whose file a first visit loads fails", () => {
  const eager = { ...SPLIT, "index.html": { ...SPLIT["index.html"], imports: ["_shared.js", "src/data/fights/m11s/index.ts"] } };
  assert.lengthOf(bundleProblems(eager, ["m11s"], small).problems, 1);
});

test("a manifest with no entry stops the check", () => {
  assert.throws(() => firstVisitFiles({ "_shared.js": { file: "assets/shared.js" } }), /No entry/);
});
