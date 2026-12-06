// How each ability category looks: its icon and its colours, and its name in words.
import {
  AvoidableAoeIcon,
  EnrageIcon,
  type LucideIcon,
  MechanicCategoryIcon,
  PositioningIcon,
  RaidDamageIcon,
  TankDamageIcon,
  TargetedAoeIcon,
} from "../components/icons";
import { CATEGORIES } from "../data/categories";
import type { Category } from "../types";

// TS note: `Record<Category, LucideIcon>` is like a `Dictionary<Category, LucideIcon>` that the
// compiler checks is full: leave out a category and it is a compile error.
/** The icon of each ability category: its shape tells the categories apart (rule 14 in icons.tsx). */
export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  raid: RaidDamageIcon,
  tank: TankDamageIcon,
  spot: PositioningIcon,
  dodge: AvoidableAoeIcon,
  target: TargetedAoeIcon,
  mech: MechanicCategoryIcon,
  enrage: EnrageIcon,
};

/** The text colour of each category, for its icon. Complete class names, so Tailwind finds them. */
export const CATEGORY_TEXT: Record<Category, string> = {
  raid: "text-cat-raid-icon",
  tank: "text-cat-tank-icon",
  spot: "text-cat-spot-icon",
  dodge: "text-cat-dodge-icon",
  target: "text-cat-target-icon",
  mech: "text-cat-mech-icon",
  enrage: "text-cat-enrage-icon",
};

/** The fill of each category and the text colour on it, for a cast's square and its seconds. A row
    with no category gets grey. Complete class names, so Tailwind finds them. */
export const CATEGORY_FILL: Record<Category | "none", string> = {
  raid: "bg-cat-raid text-cat-raid-foreground",
  tank: "bg-cat-tank text-cat-tank-foreground",
  spot: "bg-cat-spot text-cat-spot-foreground",
  dodge: "bg-cat-dodge text-cat-dodge-foreground",
  target: "bg-cat-target text-cat-target-foreground",
  mech: "bg-cat-mech text-cat-mech-foreground",
  enrage: "bg-cat-enrage text-cat-enrage-foreground",
  none: "bg-cat-none text-cat-none-foreground",
};

/** The border colour of each category, for an outlined square. Complete class names, so Tailwind finds them. */
export const CATEGORY_BORDER: Record<Category | "none", string> = {
  raid: "border-cat-raid",
  tank: "border-cat-tank",
  spot: "border-cat-spot",
  dodge: "border-cat-dodge",
  target: "border-cat-target",
  mech: "border-cat-mech",
  enrage: "border-cat-enrage",
  none: "border-cat-none",
};

/** The category names of a row, joined: "Raid Damage, Mechanic". */
export const categoryNames = (cats: readonly Category[]): string => cats.map((c) => CATEGORIES[c]).join(", ") || "No category";
