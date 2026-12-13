// BossMod's module folder for a fight: every attack's size and shape, the boss's hitbox and the
// arena, from the enums and module files, and the classes of its mechanic files (positions and
// safe spots, for the draft of a new fight).
import { ts } from "./format.mjs";

/** The shape in a BossMod comment: "range 8 circle", "range 5-60 donut", "range 40 width 10
    cross", "range 60 width 6 rect", "range 60 90-degree cone" or "single-target". A comment
    with no shape the import knows ("???", "range 9?-13 donut") keeps its text as "unknown". */
function parseShape(text) {
  let m = /range (\d+(?:\.\d+)?) circle/.exec(text);
  if (m) return { shape: "circle", range: Number(m[1]) };
  m = /range (\d+(?:\.\d+)?)-(\d+(?:\.\d+)?) donut/.exec(text);
  if (m) return { shape: "donut", inner: Number(m[1]), range: Number(m[2]) };
  m = /range (\d+(?:\.\d+)?) width (\d+(?:\.\d+)?) (rect|cross)/.exec(text);
  if (m) return { shape: m[3], range: Number(m[1]), width: Number(m[2]) };
  m = /range (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)-degree cone/.exec(text);
  if (m) return { shape: "cone", range: Number(m[1]), angle: Number(m[2]) };
  if (/single-target/.test(text)) return { shape: "single-target" };
  return { shape: "unknown", text: text.trim() };
}

/** The actors (with their hitbox radius) and the abilities (with their cast and shape) in
    BossMod's enums file. */
export function parseBossmod(enums, module) {
  const block = (name) => {
    const m = new RegExp(`enum ${name} : uint\\s*\\{([\\s\\S]*?)\\}`).exec(enums);
    if (!m) throw new Error(`bossmod: no enum ${name}`);
    return m[1].split(/\r?\n/);
  };
  const actors = {};
  for (const line of block("OID")) {
    const m = /^\s*(\w+) = 0x([0-9A-F]+), \/\/ R(\d+(?:\.\d+)?)/.exec(line);
    if (m) actors[m[1]] = { id: m[2], radius: Number(m[3]) };
  }
  const abilities = {};
  for (const line of block("AID")) {
    const m = /^\s*(\w+) = (\d+), \/\/ ([^,]+), ([^,]+), (.*)$/.exec(line);
    if (!m) continue;
    const [, name, id, from, castText, rest] = m;
    const cast = /^(\d+(?:\.\d+)?)(?:\+(\d+(?:\.\d+)?))?s cast$/.exec(castText);
    abilities[name] = {
      id: Number(id).toString(16).toUpperCase(),
      from,
      cast: cast ? Number(cast[1]) : 0,
      ...(cast?.[2] ? { delay: Number(cast[2]) } : {}),
      ...parseShape(rest),
    };
  }
  // The arena: a square, given by half its width ("new ArenaBoundsSquare(20)").
  const square = /BossModule\(init, new\(\d+, \d+\), new ArenaBoundsSquare\((\d+)\)\)/.exec(module);
  if (!square) throw new Error("bossmod: no square arena in the module");
  return { actors, abilities, arenaHalf: Number(square[1]) };
}

/** The voidzones in a BossMod file: each class that is a plain voidzone around an actor, by class
    name, with that actor and its radius in yalms ("class Maelstrom(BossModule module) :
    Components.Voidzone(module, 4, OID.Maelstrom);"). */
export function parseVoidzones(text) {
  const out = {};
  for (const m of text.matchAll(/class (\w+)\(BossModule module\) : Components\.Voidzone\(module, (\d+(?:\.\d+)?)f?, OID\.(\w+)\)/g))
    out[m[1]] = { actor: m[3], radius: Number(m[2]) };
  return out;
}

/** The text inside the brackets that open at `open` (the index of a "("), with brackets inside it. */
function inBrackets(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

/** One argument of a BossMod shape: a number ("60", "7.5f"), an angle ("22.5f.Degrees()", as
    { deg: 22.5 }), or its text when it is neither. */
function shapeArg(text) {
  const t = text.trim();
  if (/^-?\d+(?:\.\d+)?f?$/.test(t)) return Number(t.replace(/f$/, ""));
  const deg = /^(-?\d+(?:\.\d+)?)f?\.Degrees\(\)$/.exec(t);
  return deg ? { deg: Number(deg[1]) } : t;
}

/** The arguments in a shape's brackets, split at the commas outside inner brackets. */
function shapeArgs(inside) {
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < inside.length; i++) {
    if (inside[i] === "(") depth++;
    else if (inside[i] === ")") depth--;
    else if (inside[i] === "," && depth === 0) {
      out.push(inside.slice(from, i));
      from = i + 1;
    }
  }
  if (inside.trim()) out.push(inside.slice(from));
  return out.map(shapeArg);
}

/** A shape as short text: "Cone(60, 22.5deg)". */
const shapeText = (s) => `${s.kind}(${s.args.map((a) => (typeof a === "object" ? `${a.deg}deg` : a)).join(", ")})`;

/** The AoE shapes a piece of BossMod code makes, as BossMod writes them: "new AOEShapeCone(60,
    22.5f.Degrees())", and "AOEShapeCone Cone = new(60, ...)" for a named shape. `named` (by name)
    collects the named ones, so a class that only names one ("BigCone") makes it too. */
function shapesIn(text, named = new Map()) {
  const out = [];
  for (const m of text.matchAll(/new AOEShape(\w+)\(/g))
    out.push({ kind: m[1], args: shapeArgs(inBrackets(text, m.index + m[0].length - 1)) });
  for (const m of text.matchAll(/AOEShape(\w+) (\w+) = new\(/g)) {
    const shape = { kind: m[1], args: shapeArgs(inBrackets(text, m.index + m[0].length - 1)) };
    named.set(m[2], shape);
    out.push(shape);
  }
  for (const m of text.matchAll(/AOEShape (\w+) = new AOEShape(\w+)\(/g)) {
    named.set(m[1], { kind: m[2], args: shapeArgs(inBrackets(text, m.index + m[0].length - 1)) });
  }
  return out;
}

/** The classes in one BossMod mechanic file, each with what it is built on (its base class),
    the abilities it names (AID.x), the AoE shapes it makes (as BossMod writes them: "Cone(60,
    22.5deg)", where a cone's angle is half its width, and a rectangle's or a cross's width is
    half its width) and the positions and directions it names ("WPos(100, 90)"), in yalms. */
export function parseMechanics(text) {
  const starts = [...text.matchAll(/^(?:public |internal |sealed |abstract )*class (\w+)(?:\([^)]*\))?\s*:\s*([\w.]+(?:<[^>]*>)?)/gm)];
  const named = new Map();
  shapesIn(text, named);
  return starts.map((m, i) => {
    const block = text.slice(m.index, starts[i + 1]?.index ?? text.length);
    const all = (re) => [...new Set([...block.matchAll(re)].map((x) => x[1]))];
    const shapes = [...shapesIn(block), ...[...named].filter(([name]) => new RegExp(`\\b${name}\\b`).test(block)).map(([, s]) => s)];
    return {
      name: m[1],
      base: m[2],
      aids: all(/\bAID\.(\w+)/g),
      shapes: [...new Set(shapes.map(shapeText))],
      positions: all(/new (W(?:Pos|Dir)\(\s*-?[\d.]+f?,\s*-?[\d.]+f?\s*\))/g).map((x) => x.replace(/f(?=[,)])/g, "").replace(/\s+/g, " ")),
    };
  });
}

/** A BossMod shape as source.gen.ts writes a shape, in full widths: a cone's angle and a
    rectangle's or a cross's width are twice BossMod's half values. Null for a shape the site
    does not draw, or one with a size that is not a number. */
function fullShape(text) {
  const m = /^(\w+)\((.*)\)$/.exec(text);
  if (!m) return null;
  const args = m[2] ? m[2].split(", ").map((a) => (a.endsWith("deg") ? Number(a.slice(0, -3)) : Number(a))) : [];
  if (args.some((a) => !Number.isFinite(a))) return null;
  const [a, b, c] = args;
  if (m[1] === "Circle" && args.length === 1) return { shape: "circle", range: a };
  if (m[1] === "Donut" && args.length === 2) return { shape: "donut", inner: a, range: b };
  if (m[1] === "Cone" && args.length === 2) return { shape: "cone", range: a, angle: b * 2 };
  if (m[1] === "Rect" && args.length >= 2) return { shape: "rect", range: a, width: b * 2, ...(c ? { back: c } : {}) };
  if (m[1] === "Cross" && args.length === 2) return { shape: "cross", range: a, width: b * 2 };
  return null;
}

/** Fill in each ability whose enums comment gives no full shape ("range 60 ?-degree cone",
    "???") from the mechanic files: when the classes that name the ability make exactly one shape
    that fits what the comment does say (its kind and range), that shape is the ability's, and
    `sizeFrom` names the file and the class. The others stay "unknown". */
export function fillShapes(abilities, mechanics) {
  for (const [name, a] of Object.entries(abilities)) {
    if (a.shape !== "unknown") continue;
    const kind = /\b(circle|donut|cone|rect|cross)$/.exec(a.text)?.[1];
    const range = /^range (\d+(?:\.\d+)?)\b/.exec(a.text)?.[1];
    const found = new Map();
    for (const { file, classes } of mechanics)
      for (const c of classes)
        if (c.aids.includes(name))
          for (const text of c.shapes) {
            const shape = fullShape(text);
            if (shape && (!kind || shape.shape === kind) && (!range || shape.range === Number(range)))
              found.set(ts(shape), { shape, from: `${file} ${c.name}` });
          }
    if (found.size !== 1) continue;
    const [{ shape, from }] = found.values();
    const { text, ...rest } = a;
    delete rest.shape;
    abilities[name] = { ...rest, ...shape, sizeFrom: from };
  }
  return abilities;
}

/** Give each ability the BossMod components its module builds it with: for every class that
    names the ability (AID.x), the component class it is built on, as BossMod names it
    ("StandardAOEs", "CastTowers"), each once, in file order. A class built on another class of
    the module takes that class's component ("TrophyWeaponsAOE : WeaponsAOE" is "GenericAOEs").
    "BossComponent" is code of the module's own, on no shared component. An ability no class names
    gets no list. `classes` are the classes of the module file and of every mechanic file. */
export function addComponents(abilities, classes) {
  const byName = new Map(classes.map((c) => [c.name, c]));
  /** The base outside the module that a class is built on, at the end of its chain. */
  const component = (c) => {
    let base = c.base;
    for (let own = byName.get(base); own && own !== c; own = byName.get(base)) base = own.base;
    return base.replace(/^Components\./, "").replace(/<.*$/, "");
  };
  for (const [name, a] of Object.entries(abilities)) {
    // The module's own class (": BossModule") is not a component.
    const components = [...new Set(classes.filter((c) => c.aids.includes(name)).map(component))].filter((b) => b !== "BossModule");
    if (components.length) abilities[name] = { ...a, components };
  }
  return abilities;
}
