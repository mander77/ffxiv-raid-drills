// Imports a fight's times and attack sizes from its two sources, at pinned commits, into the
// fight's folder. The data files read every fight time and attack size from source.gen.ts.
//
//   npm run import:sources                 imports every fight that has a sources.json
//   npm run import:sources -- <id>         imports one fight
//   npm run import:sources -- --check      writes nothing; fails if a generated file is out of date
//
// Each fight lists its sources in src/data/fights/<id>/sources.json: the repositories, the
// pinned commits, the files, and the choices a person made about them. `npm run find:sources`
// (scripts/find-sources.mjs) writes a first list for a new fight, marked "checked": false. The
// import uses a list only once a person has checked it and set "checked": true.
//
// The sources, each read by its own file in scripts/import/:
// - cactbot.mjs: cactbot's timeline for the fight (every fight time, seconds into the fight) and
//   its triggers (what each callout says, and which mechanics have random parts, for the draft of
//   a new fight; the site does not read them).
// - bossmod.mjs: BossMod's module folder for the fight: every attack's size and shape, the boss's
//   hitbox and the arena, from the enums and module files, and the BossMod components that build
//   each ability (the shared mechanic library, src/lib/mechanics/, has a builder for each
//   component). Its mechanic files hold positions and safe spots (for the draft too).
// - states.mjs: BossMod's state list for the fight (<module>States.cs): the boss's states in
//   fight order, grouped by phase block, with their delays and the components they turn on and
//   off (for the draft; cactbot stays the source of every time, and
//   test/scripts/import-sources.test.ts checks the two against each other).
// - A fight's "extras": more values that only that fight needs, each read from one more file. The
//   fight's own parsers read them, in the file its sources.json names ("extrasModule", in the
//   fight's folder).
//
// generate.mjs writes the two generated files of each fight, in its folder: source.gen.ts (what
// the site reads) and sources.extra.gen.json (the triggers, the mechanic files and the state list,
// for the draft). Never edit them by hand: change sources.json and run the import again.
//
// Downloads come only from the two official GitHub repositories, at the pinned commits, into
// .cache/sources/ (git ignores it). To move a pin, change the commit in sources.json, run the
// import, and review the new generated files in their own commit.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { addComponents, fillShapes, parseBossmod, parseMechanics, parseVoidzones } from "./import/bossmod.mjs";
import { parseCactbot, parseTriggers } from "./import/cactbot.mjs";
import { generate, generateExtra } from "./import/generate.mjs";
import { parseStates } from "./import/states.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIGHTS = join(ROOT, "src", "data", "fights");
const CACHE = join(ROOT, ".cache", "sources");

/** The only repositories the import downloads from. */
export const REPOS = { cactbot: "OverlayPlugin/cactbot", bossmod: "awgil/ffxiv_bossmod" };

/** One file of a repository at a commit, from the cache or from GitHub. */
async function download(repo, commit, path) {
  if (!Object.values(REPOS).includes(repo)) throw new Error(`${repo} is not cactbot or BossMod`);
  const file = join(CACHE, `${repo.replace("/", "@")}@${commit}`, path);
  if (existsSync(file)) return readFileSync(file, "utf8");
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
  // Some files start with a byte order mark. It is not part of the text.
  const text = (await res.text()).replace(/^﻿/, "");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  return text;
}

/** The folder name of a BossMod module folder is also the name of its enums and module files. */
const moduleName = (folder) => basename(folder);

/** A fight's sources.json, checked: every field the import needs, only the two repositories. */
export function readSources(fight) {
  const file = join(FIGHTS, fight, "sources.json");
  if (!existsSync(file)) throw new Error(`no src/data/fights/${fight}/sources.json (npm run find:sources -- ${fight} writes one)`);
  const s = JSON.parse(readFileSync(file, "utf8"));
  if (s.checked !== true) throw new Error(`src/data/fights/${fight}/sources.json is not checked yet: check it, then set "checked": true`);
  const need = [s.cactbot?.commit, s.cactbot?.timeline, s.cactbot?.triggers, s.bossmod?.commit, s.bossmod?.module];
  if (need.some((x) => !x)) throw new Error(`src/data/fights/${fight}/sources.json misses a commit, a path or the module folder`);
  if (s.cactbot.repo !== REPOS.cactbot || s.bossmod.repo !== REPOS.bossmod)
    throw new Error(`${fight}: the repositories must be ${Object.values(REPOS).join(" and ")}`);
  if (s.extras && !/^[\w.-]+\.mjs$/.test(s.extrasModule ?? ""))
    throw new Error(`${fight}: sources.json lists extras, so it names the file of their parsers ("extrasModule", in the fight's folder)`);
  return s;
}

/** The parsers of a fight's extras, from the file its sources.json names, one for each extra it
    lists: none when it lists none. */
export async function extrasOf(fight, s) {
  if (!s.extras) return {};
  const { EXTRAS } = await import(pathToFileURL(join(FIGHTS, fight, s.extrasModule)).href);
  for (const name of Object.keys(s.extras))
    if (!EXTRAS?.[name]) throw new Error(`${fight}: no extra "${name}" in src/data/fights/${fight}/${s.extrasModule}`);
  return EXTRAS;
}

/** The fights that have a sources.json, by folder name. */
export const fightsWithSources = () =>
  readdirSync(FIGHTS, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(FIGHTS, d.name, "sources.json")))
    .map((d) => d.name)
    .sort();

/** Both generated files of one fight, as text, from its checked sources.json (or from `s`, for a
    test). */
export async function importFight(fight, s = readSources(fight)) {
  const get = (repo, path) => download(repo, s.cactbot.repo === repo ? s.cactbot.commit : s.bossmod.commit, path);
  const lines = parseCactbot(await get(s.cactbot.repo, s.cactbot.timeline));
  const triggersText = await get(s.cactbot.repo, s.cactbot.triggers);
  const triggers = parseTriggers(triggersText);
  const { folder, mechanics: files = [] } = s.bossmod.module;
  const name = moduleName(folder);
  const moduleText = await get(s.bossmod.repo, `${folder}/${name}.cs`);
  const bossmod = {
    name,
    folder,
    ...parseBossmod(await get(s.bossmod.repo, `${folder}/${name}Enums.cs`), moduleText),
    voidzones: parseVoidzones(moduleText),
  };
  const mechanics = [];
  for (const file of files) {
    const text = await get(s.bossmod.repo, `${folder}/${file}`);
    mechanics.push({ file, classes: parseMechanics(text) });
    Object.assign(bossmod.voidzones, parseVoidzones(text));
  }
  fillShapes(bossmod.abilities, mechanics);
  addComponents(bossmod.abilities, [...parseMechanics(moduleText), ...mechanics.flatMap((m) => m.classes)]);
  const statesPath = `${folder}/${name}States.cs`;
  const states = { path: statesPath, phases: parseStates(await get(s.bossmod.repo, statesPath)) };
  const parsers = await extrasOf(fight, s);
  const extras = [];
  for (const [extra, file] of Object.entries(s.extras ?? {})) {
    const { reads, parse, doc, constant } = parsers[extra];
    const value = reads === "cactbot" ? parse(triggersText, file) : parse(await get(s.bossmod.repo, `${folder}/${file}`));
    extras.push({ doc, constant, value });
  }
  return {
    [join(FIGHTS, fight, "source.gen.ts")]: generate(s, lines, bossmod, extras),
    [join(FIGHTS, fight, "sources.extra.gen.json")]: generateExtra(s, triggers, mechanics, states),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const check = args.includes("--check");
  const asked = args.filter((a) => !a.startsWith("--"));
  const fights = asked.length ? asked : fightsWithSources();
  let stale = false;
  for (const fight of fights) {
    for (const [file, text] of Object.entries(await importFight(fight))) {
      const shown = file.slice(ROOT.length + 1).replaceAll("\\", "/");
      if (check) {
        const now = existsSync(file) ? readFileSync(file, "utf8").replace(/\r\n/g, "\n") : "";
        if (now === text) console.log(`${shown} matches the pinned sources.`);
        else {
          console.error(`${shown} does not match the pinned sources. Run: npm run import:sources -- ${fight}`);
          stale = true;
        }
      } else {
        writeFileSync(file, text);
        console.log(`wrote ${shown}`);
      }
    }
  }
  if (stale) process.exit(1);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
