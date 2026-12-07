import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Lines } from "../types";
import { CorrectAnswerIcon, IncorrectAnswerIcon } from "./icons";
import { LineList } from "./LineList";

export interface LastAnswerProps {
  /** True when the spot was correct. */
  correct: boolean;
  /** The step's correct move, one short line each. */
  answer: Lines;
  /** Why an incorrect spot was not correct, when the step can say: what hit you there. */
  why?: string;
}

/** The answer to the step before: correct or not, and the correct move as a short list. The
    question is not repeated: the prompt bar has just asked it. A note, not shadcn's alert: an alert
    is a live region, and the prompt bar already says how the answer went. */
export function LastAnswer({ correct, answer, why }: LastAnswerProps) {
  return (
    <Alert role="note" variant={correct ? "correct" : "incorrect"}>
      {correct ? <CorrectAnswerIcon aria-hidden="true" /> : <IncorrectAnswerIcon aria-hidden="true" />}
      <AlertTitle>{correct ? "Correct" : "Not there"}</AlertTitle>
      <AlertDescription>
        {!correct && why && <p className="font-semibold">{why}</p>}
        <LineList lines={answer} />
      </AlertDescription>
    </Alert>
  );
}
