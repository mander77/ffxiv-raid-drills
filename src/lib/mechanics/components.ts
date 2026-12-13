// Which builder builds each BossMod component. A fight's source.gen.ts lists each ability's
// BossMod components (`components`), so picking the builder for an ability is a lookup here.
//
// BossMod's variants that only say how the game signals a mechanic (a cast or a head icon) are
// one builder: CastTowers and GenericTowers are `towers`. A component that holds two mechanics
// (GenericStackSpread) lists both builders.

/** The builders of the library, by name. */
export type BuilderName =
  | "genericAOEs"
  | "standardAOEs"
  | "groupedAOEs"
  | "stack"
  | "spread"
  | "towers"
  | "protean"
  | "sharedTankbuster"
  | "wildCharge"
  | "lineStack"
  | "baitAway"
  | "voidzone"
  | "knockback"
  | "lineOfSightAOE"
  | "raidwideCast"
  | "raidwideInstant"
  | "raidwideCastDelay";

/** Each BossMod component the library has a builder for, with its builders. */
export const BUILDERS = {
  GenericAOEs: ["genericAOEs"],
  StandardAOEs: ["standardAOEs"],
  GroupedAOEs: ["groupedAOEs"],
  GenericStackSpread: ["stack", "spread"],
  UniformStackSpread: ["stack", "spread"],
  CastStackSpread: ["stack", "spread"],
  IconStackSpread: ["stack", "spread"],
  StackWithIcon: ["stack"],
  StackWithCastTargets: ["stack"],
  SpreadFromIcon: ["spread"],
  SpreadFromCastTargets: ["spread"],
  GenericTowers: ["towers"],
  CastTowers: ["towers"],
  GenericProtean: ["protean"],
  SimpleProtean: ["protean"],
  GenericSharedTankbuster: ["sharedTankbuster"],
  CastSharedTankbuster: ["sharedTankbuster"],
  IconSharedTankbuster: ["sharedTankbuster"],
  // A module's own line stack (a Fearsome Fireball) is built on GenericWildCharge: with nobody
  // first it is a Line Stack.
  GenericWildCharge: ["wildCharge", "lineStack"],
  SimpleLineStack: ["lineStack"],
  IconLineStack: ["lineStack"],
  MultiLineStack: ["lineStack"],
  GenericBaitAway: ["baitAway"],
  BaitAwayEveryone: ["baitAway"],
  BaitAwayTethers: ["baitAway"],
  BaitAwayIcon: ["baitAway"],
  BaitAwayCast: ["baitAway"],
  BaitAwayChargeCast: ["baitAway"],
  UntelegraphedBait: ["baitAway"],
  // An invertible voidzone, which you must enter at a set time, is another mechanic: not here.
  Voidzone: ["voidzone"],
  VoidzoneAtCastTarget: ["voidzone"],
  Knockback: ["knockback"],
  KnockbackFromCastTarget: ["knockback"],
  GenericLineOfSightAOE: ["lineOfSightAOE"],
  CastLineOfSightAOE: ["lineOfSightAOE"],
  RaidwideCast: ["raidwideCast"],
  RaidwideCastDelay: ["raidwideCastDelay"],
  RaidwideInstant: ["raidwideInstant"],
  RaidwideMultiHit: ["raidwideInstant"],
  RaidwideAfterNPCYell: ["raidwideInstant"],
} as const satisfies Record<string, readonly BuilderName[]>;

/** The builders for a BossMod component: none for a component the library does not build yet. */
export const buildersOf = (component: string): readonly BuilderName[] =>
  Object.hasOwn(BUILDERS, component) ? (BUILDERS as Record<string, readonly BuilderName[]>)[component] : [];
