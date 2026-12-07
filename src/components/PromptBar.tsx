import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CorrectIcon, IncorrectIcon } from "./icons";

/** What the bar shows: the question to answer, or how the answer went. */
export type PromptTone = "ask" | "correct" | "incorrect";

export interface PromptBarProps {
  /** "ask" while the question is open; "correct" (green, a check mark) or "incorrect" (red, a
      cross) after the answer. */
  tone?: PromptTone;
  /** The step count, such as "2/4", while the question is open. */
  count?: string;
  /** The text: the question, or how the answer went. */
  children: ReactNode;
  /** The buttons on the right: Lock in, Show me, Next, Reset. */
  actions?: ReactNode;
  /** Below lg the buttons go on a row of their own under the text, and the text keeps room for
      three lines, the longest a Practice prompt runs on a 375 px phone: the bar's height never
      changes, so the arena under it stays still. */
  steady?: boolean;
  /** Names what the bar says after an answer. A bar that stays on screen glows again when it
      changes, as a new bar would. */
  glowKey?: string;
  className?: string;
}

/** The prompt bar, the same on every tab that asks something (Learn, Timeline, Pressure's quick
    round, Practice): the question, its count and the buttons that go on, in one place. After the
    answer it turns green or red and says how it went, where the eye already is, and glows once.
    On a narrow screen put it in a StickyBar, so it stays in view while the page scrolls.
    The text is a live region, so a screen reader reads each new question or result. Keep one bar
    on screen while the question changes: a region drawn new, with its text already in it, may not
    be read. Put no other live region inside it. */
export function PromptBar({ tone = "ask", count, children, actions, steady = false, glowKey, className }: PromptBarProps) {
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 rounded-lg border px-3 py-2",
        steady && "max-lg:flex-wrap",
        tone === "ask" && "bg-card",
        tone === "correct" && "border-success-foreground bg-success",
        tone === "incorrect" && "border-danger-foreground bg-danger",
        className,
      )}
    >
      {/* The glow, drawn new for each result, so it plays again while the bar stays. */}
      {tone !== "ask" && (
        <span
          key={glowKey}
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px rounded-lg motion-safe:animate-attention"
        />
      )}
      {tone === "correct" ? (
        <CorrectIcon aria-hidden="true" className="shrink-0 text-success-foreground" />
      ) : tone === "incorrect" ? (
        <IncorrectIcon aria-hidden="true" className="shrink-0 text-danger-foreground" />
      ) : (
        count && (
          <Badge variant="secondary" className="font-mono tabular-nums">
            {count}
          </Badge>
        )
      )}
      <div
        className={cn("min-w-0 flex-1 text-sm", steady && "max-lg:flex max-lg:min-h-15 max-lg:flex-col max-lg:justify-center")}
        // The bar's one live region. Only what changes is read (aria-atomic false): after an
        // answer the result, not the question again.
        role="status"
        aria-live="polite"
        aria-atomic="false"
      >
        {children}
      </div>
      {steady ? <div className="flex items-center gap-3 max-lg:w-full max-lg:justify-end">{actions}</div> : actions}
    </div>
  );
}
