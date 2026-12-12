import { useState } from "react";
import { useFightFrame } from "../../hooks/useFightFrame";
import { activeSeg } from "../../lib/fight";

/** The run: how far you are, in mechanics. */
export function RunProgress() {
  const [text, setText] = useState("");
  useFightFrame((s) => {
    const f = s.fight;
    const si = activeSeg(f, s.time);
    const i = si >= 0 ? si : f.segs.findIndex((x) => x.from > s.time);
    setText(`Mechanic ${i < 0 ? f.segs.length : i + 1} of ${f.segs.length}`);
  });
  return <span className="flex-1 text-sm text-muted-foreground">{text}</span>;
}
