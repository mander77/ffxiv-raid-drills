// Each kind of mechanic, with its name, what you do in it and its icon. MechanicIcon draws it.

import {
  BaitIcon,
  ChainsIcon,
  DodgeSequenceIcon,
  KnockbackIcon,
  KnockbackTowerIcon,
  LineStackIcon,
  LookAheadIcon,
  type LucideIcon,
  PairTetherIcon,
  PartyStackIcon,
  ProteanIcon,
  PuddleDropIcon,
  SharedTankBusterIcon,
  SpreadIcon,
  StackIcon,
  TankBusterIcon,
  TankTowerIcon,
  TowerIcon,
  WildChargeIcon,
} from "../components/icons";
import type { DrillKind, JobType } from "../types";

/** A kind of mechanic: its name, what you do in it, and its icon. */
export interface KindInfo {
  name: string;
  /** What you do in it, in one short sentence. */
  meaning: string;
  icon: LucideIcon;
  /** The number in the middle of the icon, if it has one. */
  count?: string;
  /** The size and place of the number, as complete Tailwind classes, for an icon whose middle is
      not square. Without it, the number is 70 percent of the icon wide, in its middle. */
  countLook?: string;
  /** A tower: each mechanic gives its own number, how many players soak it (Drill.soak). */
  soaked?: boolean;
  /** A role tower: its name and meaning for the job type that soaks it (Drill.soakedBy). */
  soakedBy?: Partial<Record<JobType, Pick<KindInfo, "name" | "meaning">>>;
}

/** Each kind of mechanic. A stack also has the number of its players, in the middle of its icon: 2
    for pairs, 4 for light parties and platforms, R when the job types decide; a stack of the whole party has none. A
    shared tank buster has the number of tanks who share it, smaller, since the middle of its
    shield is narrower than the stack's. */
export const KINDS: Record<DrillKind, KindInfo> = {
  spread: { name: "Spread", meaning: "Spread out, away from the others.", icon: SpreadIcon },
  stack: { name: "Party Stack", meaning: "The party stacks on one spot.", icon: PartyStackIcon },
  pairStack: { name: "Pair Stack", meaning: "Stack in twos.", icon: StackIcon, count: "2" },
  lightPartyStack: {
    name: "Light Party Stack",
    meaning: "Stack with your light party of four.",
    icon: StackIcon,
    count: "4",
  },
  platformStack: {
    name: "Platform Stack",
    meaning: "Stack with the four players on your platform.",
    icon: StackIcon,
    count: "4",
  },
  roleStack: { name: "Role Stack", meaning: "Stack by job type: your job type decides who you stack with.", icon: StackIcon, count: "R" },
  lineStack: { name: "Line Stack", meaning: "Stand in the line from the boss to the marked player.", icon: LineStackIcon },
  bait: { name: "Bait", meaning: "You are the target: bring the hit to where it should go.", icon: BaitIcon },
  puddles: {
    name: "Puddle Drop Sequence",
    meaning: "Drop several puddles in order, walking on as each one lands.",
    icon: PuddleDropIcon,
  },
  protean: {
    name: "Proteans (Clock Spots)",
    meaning: "Take your clock spot around the boss, so your protean cone hits no one else.",
    icon: ProteanIcon,
  },
  sequence: { name: "Dodge Sequence", meaning: "Dodge a set order of attacks.", icon: DodgeSequenceIcon },
  tower: {
    name: "Towers",
    meaning: "Stand in a tower to soak it. The number says how many players soak it.",
    icon: TowerIcon,
    // Up a little, in the column, clear of the ring.
    countLook: "-translate-y-[6cqw] text-[50cqw]",
    soaked: true,
  },
  towerKnockback: {
    name: "Knockback Tower",
    meaning: "Soak a tower that knocks you back. The number says how many players soak it.",
    icon: KnockbackTowerIcon,
    // Smaller, in the middle of the arrow, clear of the ring.
    countLook: "-translate-y-[2cqw] text-[42cqw]",
    soaked: true,
  },
  // A tower only one job type soaks. Only the tanks have one today, so its icon is a shield.
  roleTower: {
    name: "Role Tower",
    meaning: "A tower only one job type soaks. The number says how many players soak it.",
    icon: TankTowerIcon,
    // In the shield's wide upper half, clear of its tip.
    countLook: "-translate-y-[8cqw] text-[42cqw]",
    soaked: true,
    soakedBy: { Tank: { name: "Tank Tower", meaning: "A tower only a tank soaks. The number says how many players soak it." } },
  },
  wildCharge: {
    name: "Wild Charge",
    meaning: "A Line Stack with a tank or a rock in front, to take the biggest hit.",
    icon: WildChargeIcon,
  },
  later: { name: "Look Ahead", meaning: "Spot it early. Act on it later.", icon: LookAheadIcon },
  knockback: { name: "Knockback", meaning: "Stand where the knockback throws you to your spot.", icon: KnockbackIcon },
  chains: {
    name: "Chains (Break Your Chains)",
    meaning: "Move away from the other end of your tether until it is long enough.",
    icon: ChainsIcon,
  },
  pairTether: {
    name: "Pair Tether",
    meaning: "Stay close to the player you are tethered to while you both move.",
    icon: PairTetherIcon,
  },
  tankBuster: { name: "Tank Buster", meaning: "A heavy hit on one tank.", icon: TankBusterIcon },
  sharedTankBuster: {
    name: "Shared Tank Buster",
    meaning: "A heavy hit that two tanks share.",
    icon: SharedTankBusterIcon,
    count: "2",
    countLook: "text-[50cqw]",
  },
};

/** A kind as the screen shows it: a role tower takes its name and meaning from the job type that
    soaks it ("Tank Tower"); every other kind is as KINDS has it. */
export function kindInfo(kind: DrillKind, soakedBy?: JobType): KindInfo {
  const info = KINDS[kind];
  return { ...info, ...(soakedBy ? info.soakedBy?.[soakedBy] : undefined) };
}
