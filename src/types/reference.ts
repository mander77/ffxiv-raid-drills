// The Cheat Sheet.

/** One mechanic of the reference. */
export interface ReferenceEntry {
  name: string;
  /** The Learn card whose answer picture it shows. Its time and phase are the entry's. */
  picture: string;
  /** The Learn cards whose rules it lists, in order (the picture's card among them). */
  cards: readonly string[];
  /** The Practice drills where you click your spot for it. */
  drills: readonly string[];
  /** The Timeline card whose answer is this mechanic ("... just happened. What comes next?"),
      when it has its own row in the timeline. */
  timeline?: string;
}
