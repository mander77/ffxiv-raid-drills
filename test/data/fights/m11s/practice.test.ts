// Practice's rules on M11S's own drills: the kinds of its mechanics, and
// the boss's facing arrow in Assault Evolved.
import { assert, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { arenaPieces } from "../../../../src/lib/arenaPieces";
import { YOU_HALF } from "../../../../src/lib/drawSizes";
import { coversFacing, facingAsked } from "../../../../src/lib/facing";
import { partyOf } from "../../../../src/lib/party";
import { buildPattern, drillFor, kindsOf, soakOf } from "../../../../src/lib/practice";
import { practiceDrill } from "../../../../src/lib/reference";
import type { JobType, Point, Role } from "../../../../src/types";
import { eachOf } from "../../../codes";
import { ASSAULT_CODES } from "../../../m11sCodes";
import { rolesOf } from "../../../roles";

test("a weapon mechanic is a party stack, proteans or a light party stack; most mechanics are one kind", () => {
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-assault"), "H1"), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-ultimate"), "H1"), ["stack", "protean", "lightPartyStack"]);
  assert.deepEqual(kindsOf(practiceDrill(M11S, "m-orbital"), "H1"), ["sequence"]);
});

/** The kinds each job type sees on each mechanic, as the owner chose them: a tank's own move where
    it differs (the axe's shared buster, its own scythe cone, the Meteorain tethers, a tank tower).
    Meteorain's sets keep both kinds for the others, so the icon gives nothing away (owner's
    choice). "-" is a mechanic the job type does not play. Mechanic text says what each one does. */
const KINDS_BY_JOB_TYPE: Record<string, Record<JobType, string>> = {
  "m-raw-axe": { Tank: "sharedTankBuster", Healer: "spread", Melee: "spread", Ranged: "spread" },
  "m-raw-scythe": { Tank: "tankBuster", Healer: "roleStack", Melee: "roleStack", Ranged: "roleStack" },
  "m-meteor-1": { Tank: "bait wildCharge", Healer: "bait wildCharge", Melee: "bait wildCharge", Ranged: "bait wildCharge" },
  "m-meteor-2": { Tank: "tankBuster", Healer: "bait wildCharge", Melee: "bait wildCharge", Ranged: "bait wildCharge" },
  "m-meteor-3": { Tank: "tankBuster", Healer: "bait wildCharge", Melee: "bait wildCharge", Ranged: "bait wildCharge" },
  "m-meteor-4": { Tank: "tankBuster", Healer: "wildCharge", Melee: "wildCharge", Ranged: "wildCharge" },
  "m-gwof-invuln": { Tank: "tankBuster", Healer: "-", Melee: "-", Ranged: "-" },
  "m-gwof": { Tank: "sharedTankBuster", Healer: "-", Melee: "-", Ranged: "-" },
  "m-ecl-start": { Tank: "-", Healer: "puddles", Melee: "-", Ranged: "puddles" },
  "m-ecl-towers": { Tank: "tankTower", Healer: "tower", Melee: "tower", Ranged: "tower" },
};

test("each job type sees its own kind on every mechanic", () => {
  for (const d of DRILLS) {
    for (const role of ["MT", "H1", "M1", "R1"] as const) {
      const { jobType } = partyOf(role);
      const seen = drillFor(d, role) ? kindsOf(d, role).join(" ") : "-";
      // A mechanic not in the table is the same kind for every job type that plays it.
      const want = KINDS_BY_JOB_TYPE[d.id]?.[jobType] ?? (drillFor(d, role) ? kindsOf(d, "H1").join(" ") : "-");
      assert.equal(seen, want, `${d.title}, ${jobType}`);
    }
  }
  // Every mechanic with a job type's own kind is in the table.
  for (const d of DRILLS.filter((x) => x.kindFor)) assert.property(KINDS_BY_JOB_TYPE, d.id);
});

test("a tank soaks the Ecliptic Stampede tank tower alone; the others soak two-player towers", () => {
  const towers = practiceDrill(M11S, "m-ecl-towers");
  assert.equal(soakOf(towers, "MT"), 1);
  assert.equal(soakOf(towers, "H1"), 2);
});

test("Assault Evolved: on every pattern, the marks over the boss's arrow fade while you look for the first weapon", () => {
  const m = DRILLS.find((x) => x.id === "m-assault");
  if (!m) throw new Error("no Assault Evolved drill");
  const ring = M11S.arena.hitbox;
  for (const role of rolesOf(M11S, m.id))
    eachOf(ASSAULT_CODES, (code) => {
      const { scene, quarterTurns } = buildPattern(m, role, code);
      const a = arenaPieces({ scene, quarterTurns, results: [], showLast: false, hint: false, sizes: M11S.arena });
      const boss = facingAsked(scene.steps[0], a.boss);
      if (!boss) throw new Error("the first weapon's step does not ask about his facing");
      const marks: [Role, Point, number?][] = [...a.others, ...(a.myStart ? [[role, a.myStart, YOU_HALF] as [Role, Point, number]] : [])];
      const hiding = marks.filter(([, at, half]) => coversFacing(at, boss, ring, half)).map(([who]) => who);
      // The tanks rest in front of him, where his arrow points: without the fade it is hidden.
      assert.includeMembers(hiding, ["MT", "OT"], `${role}: the tanks stand over the arrow`);
      assert.sameMembers([...a.faded], hiding, `${role}: every mark over the arrow fades, and no other`);
    });
});
