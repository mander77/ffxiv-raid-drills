// The golden table: what every drill of every fight builds today, in files a person can read
// (__golden__/<fight>/<drill>.txt). For each pattern and each role that plays the drill, each
// step's text, zone, correct spot, reveal, hits and party. A moved spot, a changed zone edge or a
// changed line of text fails here, and the diff names the drill, the pattern, the roles and the step.
//
// A pattern is named by its rolls, not by its code (test/golden.ts): the test finds each of a
// file's patterns in whichever code builds it now. So a change to the order of a scene's
// random() calls changes nothing here, as long as every pattern is still built the same. The
// search has a limit: a drill with far more patterns than it tries codes does not find its own
// again, and says so in the table. Delete that drill's file and run with -u to write it anew.
//
// To accept a change: `npx vitest run test/data/fights/golden.test.ts -u`, then read the diff.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { FIGHT_DATA } from "../../fights";
import { golden } from "../../golden";

/** The time limit of one drill's table, in milliseconds. A table takes a second or two; one whose
    patterns moved to other codes searches many codes for them first (test/golden.ts). */
const SEARCH_TIMEOUT = 180_000;

describe.each(FIGHT_DATA)("$id: the golden table", (fight) => {
  test.each(fight.drills.map((d) => [d.id, d] as const))("%s", { timeout: SEARCH_TIMEOUT }, async (_id, drill) => {
    const path = join(import.meta.dirname, "__golden__", fight.id, `${drill.id}.txt`);
    const file = existsSync(path) ? readFileSync(path, "utf8") : null;
    await expect(golden(fight, drill, file)).toMatchFileSnapshot(path);
  });
});
