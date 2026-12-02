// The boss's weapons: the jump sets of Assault Evolved and Ultimate Trophy Weapons, the tornadoes and
// their gusts, and the weapon he holds for Raw Steel Trophy.
// plan.ts says where everyone goes, zones.ts draws the correct areas, scenes.ts builds the scenes.

export {
  AXE_SPREAD_SPOTS,
  AXE_TANK_SPOTS,
  AXE_TANKS,
  atAngle,
  axeParty,
  CLOCK,
  faceApproach,
  type JumpSet,
  type JumpWeapon,
  type JumpWeaponType,
  orderFrom,
  SCYTHE_TANK_SPOTS,
  scytheParty,
  TORNADO_BAIT_OF,
  TORNADO_BAITS,
  tornadoOf,
} from "./plan";
export {
  assaultDrill,
  assaultScene,
  axeHits,
  buildAssault,
  buildAssault2,
  buildJumpSet,
  buildUltimate,
  GUST_CONES,
  gustsBut,
  HELD_TAG,
  heldWeapon,
  rawAxeDrill,
  rawScytheDrill,
  SCYTHE_CLEAVES,
  tankRawAxe,
  tankRawScythe,
  tornadoDrill,
  ultimateDrill,
  ultimateScene,
  WHERE,
} from "./scenes";
export { axeSpread, SCYTHE_STACK, tornadoBait } from "./zones";
