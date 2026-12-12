// cactbot's files: the fight's timeline (every fight time) and its triggers (what each callout
// says, for the draft of a new fight). The timeline's fight starts at 0, and each branch runs at
// its own offset; the import removes the offsets, so each time is seconds into the fight.
import { tenth } from "./format.mjs";

/** The timeline's lines, each at its time into the fight, without the branch offsets. Lines
    that only sync the timeline ("--sync--", "--Reset--") are left out. The same line in more
    than one branch (at the same time into the fight) is kept once. */
export function parseCactbot(text) {
  const labelOffset = new Map();
  const seen = new Map();
  let offset = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const m = /^(\d+(?:\.\d+)?)\s+(?:label\s+"([^"]+)"|"([^"]*)"(.*))$/.exec(line);
    if (!m) continue;
    const t = Number(m[1]);
    const [, , label, name, rest = ""] = m;
    if (label) {
      // A branch starts here. A jump to it set its offset; with no jump, the timeline runs on.
      if (labelOffset.has(label)) offset = labelOffset.get(label);
      continue;
    }
    // The rest of the line, without its comment, is where the ids and the jump are.
    const body = rest.replace(/\s#.*$/, "").replace(/^\s*#/, "");
    const jump = /\b(?:force)?jump\s+"([^"]+)"/.exec(body);
    if (jump) {
      const target = text.match(new RegExp(`^\\s*(\\d+(?:\\.\\d+)?)\\s+label\\s+"${jump[1]}"`, "m"));
      if (!target) throw new Error(`cactbot: no label "${jump[1]}"`);
      const to = tenth(Number(target[1]) - (t - offset));
      if (labelOffset.has(jump[1]) && labelOffset.get(jump[1]) !== to) {
        throw new Error(`cactbot: two jumps give "${jump[1]}" different offsets`);
      }
      labelOffset.set(jump[1], to);
    }
    if (name === "--sync--" || name === "--Reset--") continue;
    const ids = [...(/\bid:\s*(\[[^\]]*\]|"[^"]*")/.exec(rest)?.[1] ?? "").matchAll(/"([0-9A-F]+)"/g)].map((x) => x[1]);
    // How long the line lasts, as written: for a line of several hits, from its first to its last.
    // Read like the ids, also when the line's sync is commented out.
    const duration = /\bduration\s+(\d+(?:\.\d+)?)/.exec(rest)?.[1];
    const at = tenth(t - offset);
    const key = `${at}|${name}`;
    const known = seen.get(key);
    if (known) {
      for (const id of ids) if (!known.ids.includes(id)) known.ids.push(id);
    } else seen.set(key, { t: at, name, ids, ...(duration ? { duration: Number(duration) } : {}) });
  }
  return [...seen.values()].sort((a, b) => a.t - b.t || a.name.localeCompare(b.name));
}

/** The triggers in cactbot's triggers file, each with its id, its log line type, its netRegex
    as written, the ability ids it watches, the kinds of callout it makes, its English callouts
    (by output name) and the comments in it. */
export function parseTriggers(text) {
  const starts = [...text.matchAll(/^ {6}id: '((?:[^'\\]|\\.)+)',(?: *\/\/.*)?$/gm)];
  return starts.map((m, i) => {
    const block = text.slice(m.index, starts[i + 1]?.index ?? text.length);
    const netRegex = /^ {6}netRegex: (.*),$/m.exec(block)?.[1];
    const ids = netRegex ? [...(/\bid: (\[[^\]]*\]|'[^']*')/.exec(netRegex)?.[1] ?? "").matchAll(/'([0-9A-F]{4})'/g)].map((x) => x[1]) : [];
    const outputs = {};
    for (const o of block.matchAll(/^ {8}(\w+): \{\s*\n\s*en: '((?:[^'\\]|\\.)*)'/gm)) outputs[o[1]] = o[2];
    for (const o of block.matchAll(/^ {8}(\w+): (Outputs\.\w+),$/gm)) outputs[o[1]] = o[2];
    const kinds = [...new Set([...block.matchAll(/^ {6}(infoText|alertText|alarmText|tts|response):/gm)].map((k) => k[1]))];
    const notes = [...block.matchAll(/^\s*\/\/ ?(.*)$/gm)].map((c) => c[1].trim()).filter(Boolean);
    return {
      id: m[1].replace(/\\(.)/g, "$1"),
      type: /^ {6}type: '(\w+)',$/m.exec(block)?.[1] ?? null,
      ...(netRegex ? { netRegex } : {}),
      ids,
      kinds,
      outputs,
      ...(notes.length ? { notes } : {}),
    };
  });
}
