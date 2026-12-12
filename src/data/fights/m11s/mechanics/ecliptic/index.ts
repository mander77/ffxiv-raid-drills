// Ecliptic Stampede, for every job type (the puddles, the towers and tethers, the fireballs), and
// Heartbreak Kick.
// plan.ts says where everyone goes, zones.ts draws the correct areas, scenes.ts builds the scenes.

export {
  CORNER_STAND,
  ECL_CORNERS,
  ECL_PORTAL,
  ECL_SOAK_R,
  ECL_START,
  type EclBaiter,
  type EclCorner,
  type EclMeteors,
  type EclStart,
  type EclWall,
  eclBaiter,
  eclPlanFor,
  eclStarts,
  eclWallOf,
  KICK_SETS,
  randomCorner,
  type Wall,
} from "./plan";
export {
  eclFourWayDrill,
  eclFourWayScene,
  eclipticFreeScene,
  eclipticScene,
  eclStartDrill,
  eclTowersDrill,
  eclTwoWayDrill,
  eclTwoWayScene,
  kickDrill,
  meleeEclScene,
  meleeFourWayScene,
  meleeTwoWayScene,
  tankEclScene,
} from "./scenes";
