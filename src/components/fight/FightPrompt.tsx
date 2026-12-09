import { useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useFightFrame } from "../../hooks/useFightFrame";
import { type Prompt, promptOf } from "../../lib/fight";

/** The border and background of the prompt, per tone. Complete class names, so Tailwind finds them. */
const PROMPT_TONE: Record<Prompt["tone"], string> = {
  ask: "bg-card",
  urgent: "border-danger-foreground bg-danger text-danger-foreground",
  idle: "bg-card text-muted-foreground",
  correct: "border-success-foreground bg-success text-success-foreground",
  incorrect: "border-danger-foreground bg-danger text-danger-foreground",
  later: "border-later-foreground bg-later text-later-foreground",
};

interface PromptShown {
  tone: Prompt["tone"];
  text: string;
  counts: boolean;
  toClick: boolean;
}

/** The run's prompt: the question, its result, or the next mechanic. While a step is asked, its
    badge is the time left to click, the one clock the run shows, and says so under it. The seconds
    change on every frame. (The player shows the question and its correct move in the mechanic's
    step box.) */
export function FightPrompt() {
  // It is two lines tall even for one line of text, so a longer prompt does not push the arena
  // down past the bottom of the screen.
  const count = useRef<HTMLSpanElement>(null);
  const [prompt, setPrompt] = useState<PromptShown>({ tone: "idle", text: "", counts: false, toClick: false });
  useFightFrame((s) => {
    const p = promptOf(s);
    if (count.current && count.current.textContent !== p.count) count.current.textContent = p.count;
    const counts = p.count !== "";
    setPrompt((was) =>
      was.tone === p.tone && was.text === p.text && was.counts === counts && was.toClick === p.toClick
        ? was
        : { tone: p.tone, text: p.text, counts, toClick: p.toClick },
    );
  });
  return (
    <div className={cn("flex min-h-16 items-center gap-3 rounded-lg border px-3 py-2", PROMPT_TONE[prompt.tone])}>
      <div className={cn("flex flex-col items-center", !prompt.counts && "hidden")}>
        <Badge variant="secondary" className="min-w-14 font-mono tabular-nums">
          <span ref={count} />
        </Badge>
        {prompt.toClick && <span className="text-xs">to click</span>}
      </div>
      <p className="flex-1 text-sm font-medium" aria-live="polite">
        {prompt.text}
      </p>
    </div>
  );
}
