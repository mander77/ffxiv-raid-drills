// The icon of each kind of mechanic. Its name and meaning are in src/lib/kinds.ts; the icons
// themselves, and the rules they follow, are in icons.tsx.
import { cn } from "@/lib/utils";
import { KINDS } from "../lib/kinds";
import type { DrillKind } from "../types";

export interface MechanicIconProps {
  kind: DrillKind;
  /** A tower's number: how many players soak it (Drill.soak). Other kinds take theirs from KINDS. */
  soak?: number;
  /** The size and colour of the icon. */
  className?: string;
}

/** The icon of what you do in a mechanic (spread, stack...), with a stack's number in its middle.
    It is only a picture: the text next to it, or a label, says the same in words. */
export function MechanicIcon({ kind, soak, className }: MechanicIconProps) {
  const { icon: Icon, countLook, soaked } = KINDS[kind];
  const count = soaked ? soak?.toString() : KINDS[kind].count;
  if (!count) return <Icon aria-hidden="true" className={cn("size-4", className)} />;
  // A container, so the number takes its size from the icon's (cqw is a percent of its width), at
  // any size.
  return (
    <span aria-hidden="true" className={cn("@container relative inline-grid size-4 place-items-center", className)}>
      <Icon className="size-full" />
      <span
        className={cn(
          // The number of players, in the highlight colour, like a player's dot (icons.tsx, rule 2).
          "absolute font-sans font-bold text-count",
          // The size goes before leading-none: cn drops a line height that comes before a size.
          countLook ?? "text-[70cqw]",
          "leading-none",
        )}
      >
        {count}
      </span>
    </span>
  );
}
