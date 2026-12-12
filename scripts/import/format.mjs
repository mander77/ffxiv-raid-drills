// Small helpers the import shares: numbers as the sources write them, and values as TypeScript text.

/** One decimal, as the sources write their times. */
export const tenth = (n) => Math.round(n * 10) / 10;

/** A value as TypeScript text, on one line. */
export const ts = (v) =>
  typeof v === "string"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? `[${v.map(ts).join(", ")}]`
      : typeof v === "object"
        ? `{${Object.entries(v)
            .map(([k, x]) => `${k}:${ts(x)}`)
            .join(", ")}}`
        : String(v);
