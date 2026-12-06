// The boss's weapons: the jump sets of Assault Evolved and Ultimate Trophy Weapons, the tornadoes and
// their gusts, and the weapon he holds for Raw Steel Trophy.
// plan.ts says where everyone goes, zones.ts draws the correct areas, scenes.ts builds the scenes.

export { atAngle, faceApproach, type JumpSet, type JumpWeapon, type JumpWeaponType, orderFrom, TORNADO_BAITS } from "./plan";
export {
  assaultDrill,
  assaultScene,
  buildAssault,
  buildAssault2,
  buildJumpSet,
  buildUltimate,
  GUST_CONES,
  rawAxeDrill,
  rawScytheDrill,
  tornadoDrill,
  ultimateDrill,
  ultimateScene,
  WHERE,
} from "./scenes";
