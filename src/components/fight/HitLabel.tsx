import type { ShownHit } from "../../lib/fight";
import { CategoryIcons } from "../CategoryIcons";

export interface HitLabelProps {
  hit: ShownHit;
}

/** The name of a hit over the arena for a moment, after its category's icon (in the label's text colour, which shows on its fill). */
export function HitLabel({ hit }: HitLabelProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-[8%] left-1/2 flex max-w-[94%] -translate-x-1/2 animate-flash-label items-center gap-1.5 rounded-md bg-foreground px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-background"
    >
      <CategoryIcons cats={[hit.hit.cat]} plain />
      <span className="truncate">{hit.hit.name}</span>
    </div>
  );
}
