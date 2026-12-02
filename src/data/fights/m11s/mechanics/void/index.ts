// Void Stardust: the puddles, then Comet (the spread) or Crushing Comet (the stack). And Orbital Omen.
// plan.ts says where everyone goes, zones.ts draws the correct areas, scenes.ts builds the scenes.

export { behind, FIRST_PUDDLE, otherHealer, randomStackHealer } from "./plan";
export {
  buildOrbital,
  FIRE_AND_FURY,
  FIXED_SPREAD_MARKS,
  orbitalDrill,
  spreadMarks,
  voidAgain,
  voidAgainDrill,
  voidDrill,
  voidIntoWeapons,
} from "./scenes";
export { cometSpread, nextPuddle } from "./zones";
