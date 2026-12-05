// The order Vitest runs the test files in: the longest first, from both projects together.
// Vitest's own order runs one project's files after the other's ("dom" before "node"), so the
// slowest files, which are in "node", would start last and keep the run waiting.
import { statSync } from "node:fs";
import { BaseSequencer, type TestSpecification } from "vitest/node";

export class LongestFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const cache = this.ctx.cache;
    /** How long a file took last time, in milliseconds; undefined for a file with no time yet. */
    const time = (f: TestSpecification): number | undefined => cache.getTestSpecificationResult(f)?.duration;
    const size = (f: TestSpecification): number => statSync(f.moduleId).size;
    // As in Vitest's own order: files with no time yet (a new file, or a run with no cache, as on
    // CI) go first, the largest first; then the others, the longest first.
    return [...files].sort((a, b) => {
      const ta = time(a),
        tb = time(b);
      if (ta === undefined || tb === undefined) return ta === tb ? size(b) - size(a) : ta === undefined ? -1 : 1;
      return tb - ta;
    });
  }
}
