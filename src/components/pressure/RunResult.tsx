import { cn } from "@/lib/utils";
import type { Answered } from "../../lib/fight";

/** The colour of a result in the run: the theme's answer pairs turned round, the strong colour as
    the fill and the soft one as the text, so the label stands out on the pale arena. Complete
    class names, so Tailwind finds them. */
const RESULT_LOOK: Record<Answered["kind"], string> = {
  correct: "bg-success-foreground text-success",
  incorrect: "bg-danger-foreground text-danger",
  slow: "bg-warning-foreground text-warning",
};
const RESULT_TEXT: Record<Answered["kind"], string> = { correct: "✓ Correct", incorrect: "✗ Not there", slow: "✗ Too slow" };

export interface RunResultProps {
  kind: Answered["kind"];
}

/** The run: your result over the arena for a moment. */
export function RunResult({ kind }: RunResultProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bottom-[6%] left-1/2 -translate-x-1/2 animate-flash-label rounded-full px-3.5 py-1 font-semibold whitespace-nowrap shadow-sm",
        RESULT_LOOK[kind],
      )}
    >
      {RESULT_TEXT[kind]}
    </div>
  );
}
