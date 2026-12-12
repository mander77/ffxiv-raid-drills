// Shared shapes for drills, questions and app state.
// Arena units: the arena is 100 x 100, north is up, and y grows toward the south.
//
// TS note: this folder has types only. TypeScript erases all types when it compiles,
// so nothing here exists at run time. Other files bring these names in with
// `import type { ... }`, which tells the compiler that the import is for type checking only.

// TS note: `export type *` passes on every type a file exports, and nothing that runs.
export type * from "./abilities";
export type * from "./drills";
export type * from "./fight";
export type * from "./fightData";
export type * from "./overlays";
export type * from "./party";
export type * from "./quiz";
export type * from "./reference";
export type * from "./weapons";
export type * from "./zones";
