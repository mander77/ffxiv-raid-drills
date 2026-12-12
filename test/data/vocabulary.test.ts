// The site's vocabulary: src/data/vocabulary.ts must say what docs/vocabulary.md says, and no
// player text may hold a word that the file's Checklist searches find: neither a fight's text
// nor the engine's own (src/lib, src/components, src/pages).
import { readdirSync, readFileSync } from "node:fs";
import { parseSync } from "vite";
import { assert, describe, test } from "vitest";
import { CHECKS, CONVERSIONS } from "../../src/data/vocabulary";
import { KINDS } from "../../src/lib/kinds";
import { READY_ROLES } from "../../src/lib/party";
import { withSeed } from "../../src/lib/random";
import type { FightData } from "../../src/types";
import { FIGHT_DATA, MANY_FIGHTS_TIMEOUT } from "../fights";
import { rolesOf } from "../roles";

const DOC = readFileSync(new URL("../../docs/vocabulary.md", import.meta.url), "utf8");
/** Codes for the random parts, so each pattern's text is read. */
const CODES = ["ABCD", "QWER", "ZXCV", "TYUI", "GHJK", "BNMP"];

/** The rows of the table in the section `title` of the doc, as cells. A "|" with a "\" before it
    is part of a cell. */
function tableRows(title: string): string[][] {
  const section = DOC.split(`## ${title}`)[1]?.split("\n## ")[0] ?? "";
  return section
    .split("\n")
    .filter((l) => l.startsWith("| ") && !/^\|[-| ]+\|$/.test(l))
    .slice(1)
    .map((l) =>
      l
        .slice(1, -1)
        .split(/(?<!\\)\|/)
        .map((c) => c.trim()),
    );
}

test("the conversion table in the code is the one in docs/vocabulary.md", () => {
  const doc = tableRows("Conversion table").map(([from, to, when]) => ({ from: from.split(", "), to, ...(when ? { when } : {}) }));
  assert.deepEqual(CONVERSIONS, doc);
});

test("the searches in the code are the Checklist's searches in docs/vocabulary.md", () => {
  const doc = tableRows("Checklist")
    .filter((row) => row[0].startsWith("`"))
    .map(([search, means]) => ({
      searches: [...search.matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(/\\\|/g, "|")),
      means,
    }));
  assert.deepEqual(
    CHECKS.map((c) => ({ searches: c.searches.map((r) => r.source), means: c.means })),
    doc,
  );
});

/** Every line of player text of a fight, each with where it is. */
function playerText(fight: FightData): [string, string][] {
  const out: [string, string][] = [];
  const add = (where: string, ...lines: string[]) => {
    for (const line of lines) out.push([where, line]);
  };
  const { fullFight } = fight;
  for (const role of READY_ROLES)
    for (const code of CODES)
      withSeed(code, () => {
        for (const m of fight.drills.filter((d) => rolesOf(fight, d.id).includes(role))) {
          add(m.id, m.title);
          for (const v of m.variants ?? [null]) {
            const sc = m.build(role, v);
            add(`${m.id} setup`, ...sc.setup);
            add(`${m.id} rule`, ...sc.rule);
            for (const st of sc.steps) add(`${m.id} step`, st.question, ...st.answer);
          }
        }
        for (const c of [...fight.learnCards, ...fight.timelineCards].filter((x) => rolesOf(fight, x.id).includes(role))) {
          const q = c.build(role);
          add(c.id, q.prompt, ...q.options.map((o) => o.text), ...q.why, ...q.rule);
          const pic = fight.pictures[c.id]?.(role);
          if (pic?.note) add(`${c.id} picture`, pic.note);
          for (const o of [...(pic?.overlays ?? []), ...(pic?.before ?? []), ...(pic?.after ?? [])])
            if (o.t === "tag") add(`${c.id} tag`, o.text);
        }
        const f = fullFight.build(role, code, fullFight.random);
        add("fight", f.summary, ...f.segs.map((seg) => seg.title));
      });
  for (const row of fight.timeline) for (const role of rolesOf(fight, row.name)) add(`timeline ${row.time}`, row.name, ...row.job(role));
  for (const a of fight.abilities) add(`ability ${a.name}`, a.name, a.note);
  for (const k of Object.values(KINDS)) add(`kind ${k.name}`, k.name, k.meaning);
  for (const r of fullFight.rows) add("settings", r.label, ...r.options.map(([, text]) => text));
  return out;
}

/** Each word the Checklist searches find in the lines, with where it is and what it means. */
function checklistHits(lines: [string, string][]): string[] {
  const found = new Set<string>();
  for (const [where, line] of lines)
    for (const check of CHECKS)
      for (const search of check.searches) {
        const m = new RegExp(search.source, "g");
        for (const hit of line.matchAll(m)) {
          const before = line.slice(0, hit.index).trimEnd().split(/\s+/).pop();
          if (check.notAfter && before === check.notAfter) continue;
          found.add(`${where}: "${hit[0]}" in "${line}" (${check.means})`);
        }
      }
  return [...found];
}

describe.each(FIGHT_DATA)("$id", (fight) => {
  test("no player text has a word that the Checklist searches find", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    const lines = playerText(fight);
    // The test reads the text of every drill and every card.
    const read = new Set(lines.map(([where]) => where));
    for (const id of [...fight.drills, ...fight.learnCards, ...fight.timelineCards].map((x) => x.id))
      assert.isTrue(read.has(id), `the test reads the text of ${id}`);
    assert.deepEqual(checklistHits(lines), []);
  });
});

/** The engine's folders, whose strings may be player text. shadcn/ui's files are left out. */
const ENGINE = ["lib", "components", "pages"].map((dir) => new URL(`../../src/${dir}/`, import.meta.url));

/** Every .ts and .tsx file under a folder, but shadcn/ui's. */
function sourceFiles(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const url = new URL(entry.isDirectory() ? `${entry.name}/` : entry.name, dir);
    if (entry.isDirectory()) return url.href.endsWith("/components/ui/") ? [] : sourceFiles(url);
    return /\.tsx?$/.test(entry.name) ? [url] : [];
  });
}

/** A JSX attribute or an object key whose value is never shown: a class, a React key, an id. */
const NOT_SHOWN = /^(className|key|id|data-.*|role|type|variant|size|side|align)$/;

/** True for a string of Tailwind classes, such as "px-2 text-center group-data-[when=past]:hidden":
    each word has a "-" or a ":". A line of player text always has a plain word. */
function isClassList(text: string): boolean {
  const words = text.trim().split(/\s+/);
  return words.length > 0 && words.every((w) => /^[!a-z0-9@[\]().,%/#&>=_:-]+$/.test(w) && /[-:]/.test(w));
}

/** Every string in a file's code that the player may see: string literals, template text and
    JSX text, but not comments, imports, class lists or the values of the keys in NOT_SHOWN. */
function engineText(file: URL): [string, string][] {
  const where = file.href.slice(file.href.indexOf("/src/") + 1);
  const out: [string, string][] = [];
  /** A key's name: an identifier's name, or a string key's value. */
  const nameOf = (key: unknown): string | undefined => {
    const k = key as { name?: unknown; value?: unknown } | undefined;
    if (typeof k?.name === "string") return k.name;
    return typeof k?.value === "string" ? k.value : undefined;
  };
  /** A string node's text, or undefined. */
  const textOf = (n: Record<string, unknown>): string | undefined => {
    if ((n.type === "Literal" || n.type === "JSXText") && typeof n.value === "string") return n.value;
    if (n.type === "TemplateElement") return (n.value as { cooked?: string }).cooked;
    return undefined;
  };
  const visit = (node: unknown, key?: string): void => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child);
      return;
    }
    if (typeof node !== "object" || node === null) return;
    const n = node as Record<string, unknown>;
    if (n.type === "ImportDeclaration" || (key && NOT_SHOWN.test(key))) return;
    if (n.type === "JSXAttribute" || n.type === "Property") {
      visit(n.value, nameOf(n.type === "Property" ? n.key : n.name));
      return;
    }
    const text = textOf(n)?.trim();
    if (text && !isClassList(text)) out.push([where, text]);
    for (const [k, v] of Object.entries(n)) if (k !== "type") visit(v);
  };
  visit(parseSync(file.pathname, readFileSync(file, "utf8")).program);
  return out;
}

test("no text in the engine's code has a word that the Checklist searches find", () => {
  const lines = ENGINE.flatMap(sourceFiles).flatMap(engineText);
  // The test reads the engine's text, such as the arena's "Look Ahead" label.
  assert.isTrue(lines.some(([, line]) => line === "Look Ahead"));
  assert.deepEqual(checklistHits(lines), []);
});

test("a class list is not read as player text, and a line of text is", () => {
  assert.isTrue(isClassList("line-clamp-2 px-0.5 text-center group-data-[when=past]:invisible"));
  assert.isFalse(isClassList("The whole party takes a hit."));
  assert.isFalse(isClassList("stand in the light-party stack"));
});
