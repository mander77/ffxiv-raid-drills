// M11S's own parsers for `npm run import:sources` (scripts/import-sources.mjs): the extras its
// sources.json lists under "extras", each read from one more file. sources.json names this file
// ("extrasModule"). Plain Node.js, like the import script: the site does not read this file.
//
// Each extra: `reads` says which file its value in sources.json names ("bossmod": a file of the
// BossMod module folder; "cactbot": what to read in cactbot's triggers file), `parse` reads it,
// and `doc` and `constant` are the comment and the name of its constant in source.gen.ts.

/** The Arena Split in BossMod's Flatliner file, in yalms from the arena's center: each platform's
    center ("p + new WDir(16, 0)"), its half width and half length ("CurveApprox.Rect(new WDir(0,
    20), new WDir(10, 0))"), the x of each side portal line ("0x16 => -21") and how far north of
    the center it starts ("_sources.Add(new(100 + xpos, 75))": 25), and how far from its
    portal a tether counts as stretched ("StretchDistance = 48f", which BossMod calls an estimate),
    how far a tower knocks the players in it ("KnockbackFromCastTarget(module,
    AID.ExplosionTower, 23"), and how far Flatliner knocks the party away from the arena's center
    (its class Flatliner: "yield return new(Arena.Center, 15, _activation)"). */
export function parseSplit(flatliner) {
  const rect = /var plat = CurveApprox\.Rect\(new WDir\(0, (\d+(?:\.\d+)?)\), new WDir\((\d+(?:\.\d+)?), 0\)\)/.exec(flatliner);
  const offset = /plat\.Select\(p => p \+ new WDir\((\d+(?:\.\d+)?), 0\)\)/.exec(flatliner);
  const lines = /class MajesticMeteorain[\s\S]*?var xpos = index switch\s*\{([\s\S]*?)\};/.exec(flatliner);
  const lineFrom = /_sources\.Add\(new\(100 \+ xpos, (\d+(?:\.\d+)?)\)\)/.exec(flatliner);
  const stretch = /StretchDistance = (\d+(?:\.\d+)?)f;/.exec(flatliner);
  const knockback = /class ExplosionKnockback[^\n]*KnockbackFromCastTarget\(module, AID\.ExplosionTower, (\d+(?:\.\d+)?)/.exec(flatliner);
  const flat = /class Flatliner\(BossModule module\)[\s\S]*?yield return new\(Arena\.Center, (\d+(?:\.\d+)?), _activation\)/.exec(
    flatliner,
  );
  if (!rect || !offset || !lines || !lineFrom || !stretch || !knockback || !flat)
    throw new Error("bossmod: no Arena Split in the Flatliner file");
  const xs = [...lines[1].matchAll(/0x[0-9A-F]+ => (-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
  if (xs.length === 0) throw new Error("bossmod: no Majestic Meteorain lines in the Flatliner file");
  return {
    platformCenter: Number(offset[1]),
    platformHalfWidth: Number(rect[2]),
    platformHalfLength: Number(rect[1]),
    lines: xs,
    lineFrom: 100 - Number(lineFrom[1]),
    stretch: Number(stretch[1]),
    towerKnockback: Number(knockback[1]),
    flatlinerKnockback: Number(flat[1]),
  };
}

/** Triple Tyrannhilation's line of sight, in yalms: the radius of each comet (rock) that blocks the
    Shockwaves. BossMod marks it as a guess. */
export function parseLineOfSight(meteorain) {
  const radius = /class TripleTyrannhilation[\s\S]*?CometRadius = (\d+(?:\.\d+)?)f;/.exec(meteorain);
  if (!radius) throw new Error("bossmod: no Triple Tyrannhilation comet radius in the Meteorain file");
  return { cometRadius: Number(radius[1]) };
}

/** A cactbot call table for weapons that spawn one after another (M11S's
    ultimateTrophyWeaponsMap, named in sources.json): for each weapon, in spawn order, how long
    after its spawn the call comes ("delay") and how long the call counts down to its hit
    ("duration"), in seconds. The table's empty slots ("undefined", for the weapons of earlier
    sets) are left out. */
export function parseWeaponCalls(triggers, name) {
  if (!/^\w+$/.test(name)) throw new Error(`cactbot: "${name}" is not a name`);
  const table = new RegExp(`^const ${name}\\b[^=]*= \\[([\\s\\S]*?)^\\];`, "m").exec(triggers);
  if (!table) throw new Error(`cactbot: no ${name} in the triggers file`);
  const entries = table[1].split(/(?<=\}|undefined),/).filter((x) => x.trim());
  const calls = entries
    .filter((x) => x.trim() !== "undefined")
    .map((x) => {
      const m = /^\s*\{\s*delay: (\d+(?:\.\d+)?),\s*duration: (\d+(?:\.\d+)?),?\s*\}\s*$/.exec(x);
      if (!m) throw new Error(`cactbot: an entry of ${name} the import does not read: ${x.trim()}`);
      return { delay: Number(m[1]), duration: Number(m[2]) };
    });
  if (calls.length === 0) throw new Error(`cactbot: ${name} has no calls`);
  return calls;
}

/** The extras M11S's sources.json can list, by name. */
export const EXTRAS = {
  arenaSplit: {
    reads: "bossmod",
    parse: parseSplit,
    constant: "BOSSMOD_SPLIT",
    doc: [
      "/** BossMod's Arena Split, in yalms from the arena's center: the center of each platform (west",
      "    and east), its half width and half length, the x of each side portal line (Majestic",
      "    Meteorain) and how far north of the center each line starts, how far from its portal a",
      "    tether counts as stretched (BossMod's estimate), and",
      "    how far a tower knocks the players in it, and how far Flatliner knocks the party away from",
      "    the arena's center. */",
    ],
  },
  lineOfSight: {
    reads: "bossmod",
    parse: parseLineOfSight,
    constant: "BOSSMOD_LOS",
    doc: [
      "/** BossMod's Triple Tyrannhilation, in yalms: the radius of each comet that blocks the",
      '    Shockwaves (BossMod: "guessing"). */',
    ],
  },
  ultimateCalls: {
    reads: "cactbot",
    parse: parseWeaponCalls,
    constant: "CACTBOT_ULTIMATE_CALLS",
    doc: [
      "/** cactbot's call for each weapon of Ultimate Trophy Weapons (trigger \"R11S Ultimate Trophy",
      '    Weapons"), in spawn order: how long after the weapon spawns the call comes (delay), and',
      "    how long the call counts down to the weapon's hit (duration), in seconds. */",
    ],
  },
};
