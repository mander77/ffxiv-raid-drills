// The site's vocabulary: src/data/vocabulary.ts must say what docs/vocabulary.md says, and no
// player text may hold a word that the file's Checklist searches find.
import { readFileSync } from "node:fs";
import { assert, describe, test } from "vitest";
import { KINDS } from "../../src/components/MechanicIcon";
import { FIGHTS } from "../../src/data/fights";
import type { FightData } from "../../src/data/fights/types";
import { CHECKS, CONVERSIONS } from "../../src/data/vocabulary";
import { READY_SLOTS } from "../../src/lib/party";
import { withSeed } from "../../src/lib/random";
import { MANY_FIGHTS_TIMEOUT } from "../m11s";
import { slotsOf } from "../slots";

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
  for (const s of READY_SLOTS)
    for (const code of CODES)
      withSeed(code, () => {
        for (const m of fight.drills.filter((d) => slotsOf(fight, d.id).includes(s))) {
          add(m.id, m.title);
          for (const v of m.variants ?? [null]) {
            const sc = m.build(s, v);
            add(`${m.id} setup`, ...sc.setup);
            add(`${m.id} rule`, ...sc.rule);
            for (const st of sc.steps) add(`${m.id} step`, st.q, ...st.a);
          }
        }
        for (const c of [...fight.learnCards, ...fight.timelineCards].filter((x) => slotsOf(fight, x.id).includes(s))) {
          const q = c.build(s);
          add(c.id, q.prompt, ...q.options.map((o) => o.t), ...q.why, ...q.rule);
          const pic = fight.pictures[c.id]?.(s);
          if (pic?.note) add(`${c.id} picture`, pic.note);
          for (const o of [...(pic?.overlays ?? []), ...(pic?.before ?? []), ...(pic?.after ?? [])])
            if (o.t === "tag") add(`${c.id} tag`, o.text);
        }
        const f = fullFight.build(s, code, fullFight.random);
        add("fight", f.summary, ...f.segs.map((seg) => seg.title));
      });
  for (const row of fight.timeline) for (const s of slotsOf(fight, row.n)) add(`timeline ${row.t}`, row.n, ...row.job(s));
  for (const a of fight.abilities) add(`ability ${a.name}`, a.name, a.note);
  for (const k of Object.values(KINDS)) add(`kind ${k.name}`, k.name, k.meaning);
  for (const r of fullFight.rows) add("settings", r.label, ...r.options.map(([, text]) => text));
  return out;
}

describe.each(FIGHTS)("$id", (fight) => {
  test("no player text has a word that the Checklist searches find", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
    const lines = playerText(fight);
    // The test reads the text of every drill and every card.
    const read = new Set(lines.map(([where]) => where));
    for (const id of [...fight.drills, ...fight.learnCards, ...fight.timelineCards].map((x) => x.id))
      assert.isTrue(read.has(id), `the test reads the text of ${id}`);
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
    assert.deepEqual([...found], []);
  });
});
