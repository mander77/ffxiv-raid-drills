// The rules of the full fight's clock, as plain functions: when a step can be answered, when the
// run skips ahead, when a result shows, the 3-2-1 before a mechanic, and the look-ahead answer
// to look ahead to. The fight screen calls them on every frame; the tests call them too.

// TS note: `export *` passes on every name a file exports, so imports name the folder, not the file.
export * from "./casts";
export * from "./clock";
export * from "./party";
export * from "./prompt";
export * from "./times";
export * from "./view";
